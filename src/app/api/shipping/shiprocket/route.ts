import {NextRequest, NextResponse} from 'next/server';
import {envValue} from '@/lib/integrations/config';
import {
  assignShiprocketAwb,
  buildShiprocketOrderPayload,
  createShiprocketOrder,
  generateShiprocketLabel,
  scheduleShiprocketPickup,
  shiprocketConfigured,
} from '@/lib/integrations/shiprocket';
import {
  getShopifyOrder,
  shopifyAdminConfigured,
  updateFulfillmentTracking,
} from '@/lib/integrations/shopify-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorized(req: NextRequest): boolean {
  const secret = envValue('INTEGRATIONS_ADMIN_SECRET');
  if (!secret) return false;
  const header = req.headers.get('x-integration-secret') || '';
  const auth = req.headers.get('authorization') || '';
  const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  return header === secret || bearer === secret;
}

/**
 * POST /api/shipping/shiprocket
 * Header: x-integration-secret: <INTEGRATIONS_ADMIN_SECRET> (or Bearer token)
 * Body: { orderId: number|string, fulfillmentId?: number|string, courierId?: number }
 *
 * Operator action: reads a Shopify order, creates a Shiprocket ad-hoc order,
 * assigns AWB/courier, generates the shipping label, schedules pickup, and
 * optionally writes tracking back to an existing Shopify fulfillment.
 */
export async function POST(req: NextRequest) {
  if (!envValue('INTEGRATIONS_ADMIN_SECRET')) {
    return NextResponse.json(
      {error: 'INTEGRATIONS_ADMIN_SECRET is not configured'},
      {status: 503},
    );
  }
  if (!isAuthorized(req)) {
    return NextResponse.json({error: 'Unauthorized'}, {status: 401});
  }
  if (!shiprocketConfigured()) {
    return NextResponse.json(
      {error: 'Shiprocket is not configured (SHIPROCKET_TOKEN or SHIPROCKET_EMAIL/SHIPROCKET_PASSWORD)'},
      {status: 503},
    );
  }
  if (!shopifyAdminConfigured()) {
    return NextResponse.json(
      {error: 'Shopify Admin API is not configured'},
      {status: 503},
    );
  }

  let body: Record<string, any>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({error: 'Invalid JSON body'}, {status: 400});
  }
  const orderId = body.orderId;
  if (!orderId) {
    return NextResponse.json({error: 'orderId is required'}, {status: 400});
  }

  try {
    const order = await getShopifyOrder(orderId);
    const payload = buildShiprocketOrderPayload(order);
    const created = await createShiprocketOrder(payload);
    const awb = await assignShiprocketAwb(
      created.shipmentId,
      body.courierId ? Number(body.courierId) : undefined,
    );
    const label = await generateShiprocketLabel(created.shipmentId);

    let pickup: unknown;
    try {
      pickup = await scheduleShiprocketPickup(created.shipmentId);
    } catch (error) {
      pickup = {scheduled: false, error: (error as Error).message};
    }

    const trackingUrl = `https://shiprocket.co/tracking/${encodeURIComponent(awb.awbCode)}`;

    let shopifyTracking: unknown;
    if (body.fulfillmentId) {
      try {
        shopifyTracking = await updateFulfillmentTracking(
          body.fulfillmentId,
          {company: awb.courierName, number: awb.awbCode, url: trackingUrl},
          true,
        );
      } catch (error) {
        shopifyTracking = {updated: false, error: (error as Error).message};
      }
    }

    return NextResponse.json({
      ok: true,
      orderId: created.orderId,
      shipmentId: created.shipmentId,
      awb: awb.awbCode,
      courier: awb.courierName,
      trackingUrl,
      labelUrl: label.labelUrl,
      pickup,
      shopifyTracking,
    });
  } catch (error) {
    console.error('[shiprocket] shipment failed:', error);
    return NextResponse.json(
      {error: (error as Error).message || 'Shiprocket shipment failed'},
      {status: 500},
    );
  }
}
