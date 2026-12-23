import {NextRequest, NextResponse} from 'next/server';
import {verifyShopifyWebhook} from '@/lib/integrations/shopify-webhooks';
import {
  getOrderMetafield,
  getShopifyOrder,
  setOrderMetafield,
  shopifyAdminConfigured,
} from '@/lib/integrations/shopify-admin';
import {sendShippedEmail} from '@/lib/integrations/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Shopify webhook handler for order fulfilment.
 *
 * Shopify does not expose a `fulfillments/create` webhook topic; the order
 * fulfilment topics are `orders/fulfilled` and `orders/partially_fulfilled`.
 * This endpoint accepts both order-level payloads (with `fulfillments[]`) and
 * a standalone fulfillment payload.
 *
 * Flow: extract tracking from the latest fulfillment → send the shipped email
 * → record the fulfillment id on the order metafield for idempotency.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const hmac = req.headers.get('x-shopify-hmac-sha256');
  if (!verifyShopifyWebhook(rawBody, hmac)) {
    return NextResponse.json({error: 'Invalid Shopify webhook signature'}, {status: 401});
  }

  let payload: Record<string, any>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({error: 'Invalid JSON payload'}, {status: 400});
  }

  const orderPayload = Array.isArray(payload.fulfillments) || payload.fulfillment_status
    ? payload
    : null;
  const fulfillments: any[] = Array.isArray(payload.fulfillments) ? payload.fulfillments : [];
  const fulfillment =
    payload.fulfillment && typeof payload.fulfillment === 'object'
      ? payload.fulfillment
      : fulfillments.length
        ? fulfillments[fulfillments.length - 1]
        : payload;

  const orderId = orderPayload?.id ?? fulfillment.order_id ?? payload.order_id;
  if (!orderId) {
    return NextResponse.json({ok: true, skipped: true, reason: 'No order id in payload'});
  }

  const trackingNumbers: string[] = Array.isArray(fulfillment.tracking_numbers)
    ? fulfillment.tracking_numbers.filter(Boolean).map(String)
    : fulfillment.tracking_number
      ? [String(fulfillment.tracking_number)]
      : [];
  const trackingUrls: string[] = Array.isArray(fulfillment.tracking_urls)
    ? fulfillment.tracking_urls.filter(Boolean).map(String)
    : fulfillment.tracking_url
      ? [String(fulfillment.tracking_url)]
      : [];
  const tracking = {
    number: trackingNumbers[0],
    company: fulfillment.tracking_company ? String(fulfillment.tracking_company) : undefined,
    url: trackingUrls[0],
  };

  const fulfillmentId = fulfillment.id ? String(fulfillment.id) : '';
  let previouslySent: string[] = [];
  if (shopifyAdminConfigured()) {
    try {
      const stored = await getOrderMetafield(orderId, 'shipped_email_sent');
      previouslySent = stored ? String(stored).split(',').map((s) => s.trim()).filter(Boolean) : [];
      if (fulfillmentId && previouslySent.includes(fulfillmentId)) {
        return NextResponse.json({
          ok: true,
          skipped: true,
          reason: 'Shipped email already sent for this fulfillment',
        });
      }
    } catch (error) {
      console.warn('[orders/fulfilled] metafield check failed:', (error as Error).message);
    }
  }

  let order: Record<string, any> = orderPayload || {id: orderId, name: `#${orderId}`};
  if (!orderPayload && shopifyAdminConfigured()) {
    try {
      order = await getShopifyOrder(orderId);
    } catch (error) {
      console.warn('[orders/fulfilled] could not fetch order:', (error as Error).message);
    }
  }

  try {
    const email = await sendShippedEmail(order, tracking);

    if (shopifyAdminConfigured() && fulfillmentId && !email.skipped) {
      try {
        const next = [...previouslySent, fulfillmentId];
        await setOrderMetafield(orderId, 'shipped_email_sent', next.join(','));
      } catch (error) {
        console.warn('[orders/fulfilled] could not store shipped_email_sent metafield:', (error as Error).message);
      }
    }

    return NextResponse.json({
      ok: true,
      orderId,
      fulfillmentId,
      tracking,
      email,
    });
  } catch (error) {
    console.error('[orders/fulfilled] shipped email failed:', error);
    return NextResponse.json(
      {error: (error as Error).message || 'Failed to send shipped email'},
      {status: 500},
    );
  }
}
