import {NextResponse} from 'next/server';
import {envValue, getIntegrationStatus} from '@/lib/integrations/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/integrations/status
 *
 * Non-secret diagnostic endpoint: tells us which providers have env vars set.
 */
export async function GET() {
  const base = envValue('SHOPIFY_WEBHOOK_BASE_URL', 'https://beso-store-v2.vercel.app').replace(/\/$/, '');
  return NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
    nodeEnv: process.env.NODE_ENV || 'unknown',
    webhookBaseUrl: base,
    webhooks: {
      ordersCreate: `${base}/api/webhooks/shopify/orders-create`,
      ordersCancelled: `${base}/api/webhooks/shopify/orders-cancelled`,
      fulfillmentsCreate: `${base}/api/webhooks/shopify/fulfillments-create`,
    },
    status: getIntegrationStatus(),
  });
}
