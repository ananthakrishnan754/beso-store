import {envValue} from './config';

export type EmailResult =
  | {skipped: true; reason: string}
  | {skipped: false; provider: 'resend' | 'sendgrid'; id?: string};

export function emailConfigured(): boolean {
  return Boolean(envValue('RESEND_API_KEY') || envValue('SENDGRID_API_KEY'));
}

function fromAddress(): string {
  return envValue('ORDER_FROM_EMAIL', 'BESO Store <orders@thebesostore.com>');
}

function replyToAddress(): string {
  return envValue('ORDER_REPLY_TO_EMAIL', 'hello@thebesostore.com');
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseEmailAddress(from: string): {email: string; name?: string} {
  const match = from.match(/<([^>]+)>/);
  if (match) {
    return {email: match[1].trim(), name: from.replace(match[0], '').trim() || undefined};
  }
  return {email: from.trim()};
}

function formatMoney(amount: unknown, currency = 'INR'): string {
  const value = Number(amount || 0);
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${currency} ${value}`;
  }
}

async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailResult> {
  const resendKey = envValue('RESEND_API_KEY');
  const sendgridKey = envValue('SENDGRID_API_KEY');
  const from = fromAddress();
  const replyTo = replyToAddress();

  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        ...(replyTo ? {reply_to: replyTo} : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as any;
    if (!res.ok) {
      throw new Error(`Resend email failed (${res.status}): ${body.message || JSON.stringify(body).slice(0, 400)}`);
    }
    return {skipped: false, provider: 'resend', id: body.id ? String(body.id) : undefined};
  }

  if (sendgridKey) {
    const parsedFrom = parseEmailAddress(from);
    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sendgridKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{to: [{email: params.to}]}],
        from: parsedFrom,
        reply_to: replyTo ? {email: replyTo} : undefined,
        subject: params.subject,
        content: [{type: 'text/html', value: params.html}],
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`SendGrid email failed (${res.status}): ${text.slice(0, 400)}`);
    }
    return {skipped: false, provider: 'sendgrid'};
  }

  return {skipped: true, reason: 'No email provider configured (RESEND_API_KEY / SENDGRID_API_KEY).'};
}

export async function sendOrderConfirmationEmail(
  order: Record<string, any>,
  invoice?: {invoiceId?: string; invoiceNumber?: string},
): Promise<EmailResult> {
  const to = String(order.email || order.customer?.email || '').trim();
  if (!to) return {skipped: true, reason: 'Order has no customer email.'};

  const orderName = order.name || `#${order.order_number || order.id}`;
  const currency = order.currency || 'INR';
  const items = Array.isArray(order.line_items) ? order.line_items : [];
  const rows = items
    .map((item: any) => {
      const name = escapeHtml(item.title || item.name || 'Item');
      const qty = Number(item.quantity || 1);
      const total = Number(item.price || 0) * qty;
      return `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #eee;">${name}</td>
        <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:center;">${qty}</td>
        <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;">${escapeHtml(formatMoney(total, currency))}</td>
      </tr>`;
    })
    .join('');

  const invoiceLine = invoice?.invoiceNumber
    ? `<p style="margin:8px 0;color:#555;">GST invoice: <strong>${escapeHtml(invoice.invoiceNumber)}</strong></p>`
    : '';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#222;line-height:1.5;">
      <h2 style="margin:0 0 8px;">Thank you for your order</h2>
      <p style="margin:0 0 16px;">Thank you for shopping with BESO. Your order <strong>${escapeHtml(orderName)}</strong> has been received.</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;">
        <thead>
          <tr>
            <th style="text-align:left;padding-bottom:8px;border-bottom:2px solid #222;">Item</th>
            <th style="text-align:center;padding-bottom:8px;border-bottom:2px solid #222;">Qty</th>
            <th style="text-align:right;padding-bottom:8px;border-bottom:2px solid #222;">Total</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="margin:8px 0;font-size:16px;"><strong>Order total: ${escapeHtml(formatMoney(order.total_price, currency))}</strong></p>
      ${invoiceLine}
      <p style="margin:16px 0 0;color:#555;">We will share tracking details as soon as your order is dispatched.</p>
      <p style="margin:16px 0 0;">Questions? Reply to this email or WhatsApp us at +91 80999 52624.</p>
      <p style="margin:24px 0 0;color:#777;font-size:12px;">BESO Furniture · Hyderabad, Telangana, India</p>
    </div>
  `;

  return sendEmail({
    to,
    subject: `Order ${orderName} confirmed — BESO`,
    html,
  });
}

export async function sendShippedEmail(
  order: Record<string, any>,
  tracking: {number?: string; company?: string; url?: string},
): Promise<EmailResult> {
  const to = String(order.email || order.customer?.email || '').trim();
  if (!to) return {skipped: true, reason: 'Order has no customer email.'};

  const orderName = order.name || `#${order.order_number || order.id}`;
  const number = tracking.number || '';
  const company = tracking.company || 'Courier';
  const url = tracking.url || (number ? `https://shiprocket.co/tracking/${encodeURIComponent(number)}` : '');

  const trackingBlock = number
    ? `<p style="margin:8px 0;">Tracking number: <strong>${escapeHtml(number)}</strong> (${escapeHtml(company)})</p>
       ${url ? `<p style="margin:16px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 20px;background:#96581B;color:#fff;text-decoration:none;border-radius:6px;">Track your shipment</a></p>` : ''}`
    : '<p style="margin:8px 0;">Your shipment is on its way. Tracking details will be updated shortly.</p>';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#222;line-height:1.5;">
      <h2 style="margin:0 0 8px;">Your order has shipped</h2>
      <p style="margin:0 0 16px;">Good news — order <strong>${escapeHtml(orderName)}</strong> is on its way.</p>
      ${trackingBlock}
      <p style="margin:16px 0 0;">Questions? Reply to this email or WhatsApp us at +91 80999 52624.</p>
      <p style="margin:24px 0 0;color:#777;font-size:12px;">BESO Furniture · Hyderabad, Telangana, India</p>
    </div>
  `;

  return sendEmail({
    to,
    subject: `Your BESO order ${orderName} has shipped`,
    html,
  });
}
