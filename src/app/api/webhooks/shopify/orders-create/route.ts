import {NextRequest, NextResponse} from 'next/server';
import {verifyShopifyWebhook} from '@/lib/integrations/shopify-webhooks';
import {
  getOrderMetafield,
  setOrderMetafield,
  shopifyAdminConfigured,
} from '@/lib/integrations/shopify-admin';
import {zohoBooksConfigured} from '@/lib/integrations/zoho-books';
import {createZohoInvoiceForShopifyOrder} from '@/lib/integrations/order-sync';
import {sendOrderConfirmationEmail} from '@/lib/integrations/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Shopify webhook: orders/create
 *
 * Flow: Shopify order created → verify HMAC → create Zoho Books customer +
 * GST invoice → store invoice id on the Shopify order metafield → send order
 * confirmation email (Resend/SendGrid if configured).
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const hmac = req.headers.get('x-shopify-hmac-sha256');
  if (!verifyShopifyWebhook(rawBody, hmac)) {
    return NextResponse.json({error: 'Invalid Shopify webhook signature'}, {status: 401});
  }

  let order: Record<string, any>;
  try {
    order = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({error: 'Invalid JSON payload'}, {status: 400});
  }

  if (!zohoBooksConfigured()) {
    return NextResponse.json(
      {error: 'Zoho Books is not configured (set ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN, ZOHO_ORGANIZATION_ID).'},
      {status: 503},
    );
  }

  const orderId = order.id;
  if (shopifyAdminConfigured() && orderId) {
    try {
      const existingInvoiceId = await getOrderMetafield(orderId, 'zoho_invoice_id');
      if (existingInvoiceId) {
        return NextResponse.json({
          ok: true,
          skipped: true,
          reason: 'Zoho invoice already recorded for this order',
          invoiceId: existingInvoiceId,
        });
      }
    } catch (error) {
      console.warn('[orders/create] metafield check failed:', (error as Error).message);
    }
  }

  try {
    const {invoice} = await createZohoInvoiceForShopifyOrder(order);

    if (shopifyAdminConfigured() && orderId && invoice.invoice_id) {
      try {
        await setOrderMetafield(orderId, 'zoho_invoice_id', String(invoice.invoice_id));
      } catch (error) {
        console.warn('[orders/create] could not store zoho_invoice_id metafield:', (error as Error).message);
      }
    }

    let emailResult: unknown;
    try {
      emailResult = await sendOrderConfirmationEmail(order, {
        invoiceId: invoice.invoice_id ? String(invoice.invoice_id) : undefined,
        invoiceNumber: invoice.invoice_number ? String(invoice.invoice_number) : undefined,
      });
    } catch (error) {
      console.error('[orders/create] confirmation email failed:', (error as Error).message);
      emailResult = {skipped: false, error: (error as Error).message};
    }

    return NextResponse.json({
      ok: true,
      invoiceId: invoice.invoice_id,
      invoiceNumber: invoice.invoice_number,
      invoiceStatus: invoice.status,
      email: emailResult,
    });
  } catch (error) {
    console.error('[orders/create] Zoho invoice failed:', error);
    return NextResponse.json(
      {error: (error as Error).message || 'Failed to create Zoho invoice'},
      {status: 500},
    );
  }
}
