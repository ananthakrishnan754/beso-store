import {NextRequest, NextResponse} from 'next/server';
import {verifyShopifyWebhook} from '@/lib/integrations/shopify-webhooks';
import {
  getOrderMetafield,
  shopifyAdminConfigured,
} from '@/lib/integrations/shopify-admin';
import {zohoBooksConfigured, voidZohoInvoice} from '@/lib/integrations/zoho-books';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Shopify webhook: orders/cancelled
 *
 * If the order had a Zoho Books invoice recorded, mark that invoice as Void.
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
    return NextResponse.json({error: 'Zoho Books is not configured'}, {status: 503});
  }
  if (!shopifyAdminConfigured() || !order.id) {
    return NextResponse.json({ok: true, skipped: true, reason: 'Shopify Admin not configured'});
  }

  try {
    const invoiceId = await getOrderMetafield(order.id, 'zoho_invoice_id');
    if (!invoiceId) {
      return NextResponse.json({ok: true, skipped: true, reason: 'No Zoho invoice recorded'});
    }
    await voidZohoInvoice(invoiceId);
    return NextResponse.json({ok: true, voidedInvoiceId: invoiceId});
  } catch (error) {
    console.error('[orders/cancelled] void invoice failed:', error);
    return NextResponse.json(
      {error: (error as Error).message || 'Failed to void Zoho invoice'},
      {status: 500},
    );
  }
}
