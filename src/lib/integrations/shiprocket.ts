import {envValue} from './config';

/**
 * Shiprocket v1 external API client + Shopify order mapping.
 *
 * Required env:
 *   SHIPROCKET_EMAIL + SHIPROCKET_PASSWORD   OR   SHIPROCKET_TOKEN
 * Optional:
 *   SHIPROCKET_API_URL               default: https://apiv2.shiprocket.in/v1/external
 *   SHIPROCKET_PICKUP_LOCATION       default: Primary
 *   SHIPROCKET_DEFAULT_LENGTH_CM     default: 120
 *   SHIPROCKET_DEFAULT_BREADTH_CM    default: 80
 *   SHIPROCKET_DEFAULT_HEIGHT_CM     default: 30
 *   SHIPROCKET_DEFAULT_WEIGHT_KG     default: 15
 *   SHIPROCKET_DEFAULT_HSN           optional HSN code for line items
 */

export function shiprocketConfigured(): boolean {
  return Boolean(
    envValue('SHIPROCKET_TOKEN') ||
      (envValue('SHIPROCKET_EMAIL') && envValue('SHIPROCKET_PASSWORD')),
  );
}

function apiBaseUrl(): string {
  return envValue(
    'SHIPROCKET_API_URL',
    'https://apiv2.shiprocket.in/v1/external',
  ).replace(/\/$/, '');
}

let cachedToken: {token: string; expiresAt: number} | null = null;

async function getShiprocketToken(forceRefresh = false): Promise<string> {
  const staticToken = envValue('SHIPROCKET_TOKEN');
  if (staticToken) return staticToken;

  if (!forceRefresh && cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.token;
  }

  const res = await fetch(`${apiBaseUrl()}/auth/login`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      email: envValue('SHIPROCKET_EMAIL'),
      password: envValue('SHIPROCKET_PASSWORD'),
    }),
  });
  const body = (await res.json().catch(() => ({}))) as any;
  if (!res.ok || !body.token) {
    throw new Error(
      `Shiprocket login failed (${res.status}): ${body.message || JSON.stringify(body).slice(0, 500)}`,
    );
  }
  cachedToken = {
    token: String(body.token),
    expiresAt: Date.now() + 23 * 60 * 60 * 1000,
  };
  return cachedToken.token;
}

async function shiprocketRequest<T>(
  path: string,
  init: RequestInit = {},
  retryOnAuthFailure = true,
): Promise<T> {
  if (!shiprocketConfigured()) {
    throw new Error(
      'Shiprocket is not configured (SHIPROCKET_TOKEN or SHIPROCKET_EMAIL/SHIPROCKET_PASSWORD).',
    );
  }
  const token = await getShiprocketToken();
  const res = await fetch(`${apiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (res.status === 401 && retryOnAuthFailure && !envValue('SHIPROCKET_TOKEN')) {
    cachedToken = null;
    await getShiprocketToken(true);
    return shiprocketRequest<T>(path, init, false);
  }

  const text = await res.text();
  const body = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(
      `Shiprocket API ${res.status} ${path}: ${text.slice(0, 600)}`,
    );
  }
  return body as T;
}

function money(value: unknown, fallback = 0): number {
  const n = Number.parseFloat(String(value ?? ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : fallback;
}

function addressLine(address: Record<string, any> | undefined): string {
  if (!address) return '';
  return [address.address1, address.address2]
    .filter(Boolean)
    .join(', ');
}

function splitName(fullName: string): {firstName: string; lastName: string} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {firstName: 'Customer', lastName: '.'};
  if (parts.length === 1) return {firstName: parts[0], lastName: '.'};
  return {firstName: parts[0], lastName: parts.slice(1).join(' ')};
}

function shiprocketDate(createdAt?: string): string {
  const date = createdAt ? new Date(createdAt) : new Date();
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return now.toISOString().slice(0, 19).replace('T', ' ');
  }
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

export type ShiprocketOrderPayload = Record<string, unknown>;

export function buildShiprocketOrderPayload(order: Record<string, any>): ShiprocketOrderPayload {
  const shipping = order.shipping_address || {};
  const billing = order.billing_address || shipping || {};
  const customer = order.customer || {};

  const shippingName = [shipping.first_name, shipping.last_name].filter(Boolean).join(' ') ||
    [customer.first_name, customer.last_name].filter(Boolean).join(' ') ||
    shipping.name || customer.name || 'Customer';
  const billingName = [billing.first_name, billing.last_name].filter(Boolean).join(' ') ||
    [customer.first_name, customer.last_name].filter(Boolean).join(' ') ||
    billing.name || customer.name || shippingName;
  const sName = splitName(String(shippingName));
  const bName = splitName(String(billingName));

  const lineItems: Array<Record<string, any>> = Array.isArray(order.line_items)
    ? order.line_items
    : [];
  const hsn = envValue('SHIPROCKET_DEFAULT_HSN');
  const items = lineItems.map((item: any) => {
    const entry: Record<string, unknown> = {
      name: item.title || item.name || 'Item',
      sku: item.sku || String(item.id || item.variant_id || 'SKU'),
      units: Number(item.quantity || 1),
      selling_price: money(item.price, 0),
      discount: 0,
      tax: 0,
    };
    if (hsn) entry.hsn = hsn;
    return entry;
  });

  const itemWeightGrams = lineItems.reduce(
    (sum: number, item: any) => sum + Number(item.grams || 0) * Number(item.quantity || 1),
    0,
  );
  const defaultWeight = Number.parseFloat(envValue('SHIPROCKET_DEFAULT_WEIGHT_KG', '15'));
  const weight = Number.isFinite(defaultWeight) && defaultWeight > 0
    ? defaultWeight
    : Math.max(0.5, itemWeightGrams / 1000);

  const shippingTotal = money(
    order.total_shipping_price_set?.shop_money?.amount ??
      order.total_shipping_price_set?.presentment_money?.amount,
    0,
  );
  const discountTotal = money(order.total_discounts, 0);
  const subTotal = money(order.total_price, 0);

  const sameAddress =
    !order.shipping_address ||
    (addressLine(shipping) === addressLine(billing) &&
      String(shipping.zip || '') === String(billing.zip || '') &&
      String(shipping.city || '') === String(billing.city || ''));

  const payload: ShiprocketOrderPayload = {
    order_id: order.name || String(order.id),
    order_date: shiprocketDate(order.created_at),
    pickup_location: envValue('SHIPROCKET_PICKUP_LOCATION', 'Primary'),
    channel_id: envValue('SHIPROCKET_CHANNEL_ID', ''),
    comment: order.note || '',
    billing_customer_name: bName.firstName,
    billing_last_name: bName.lastName,
    billing_address: addressLine(billing),
    billing_address_2: '',
    billing_city: billing.city || '',
    billing_pincode: billing.zip || '',
    billing_state: billing.province || '',
    billing_country: billing.country || 'India',
    billing_email: order.email || customer.email || billing.email || '',
    billing_phone: order.phone || customer.phone || billing.phone || '',
    shipping_is_billing: sameAddress,
    shipping_customer_name: sName.firstName,
    shipping_last_name: sName.lastName,
    shipping_address: addressLine(shipping),
    shipping_address_2: '',
    shipping_city: shipping.city || '',
    shipping_pincode: shipping.zip || '',
    shipping_state: shipping.province || '',
    shipping_country: shipping.country || 'India',
    shipping_email: order.email || customer.email || shipping.email || '',
    shipping_phone: order.phone || customer.phone || shipping.phone || '',
    order_items: items,
    payment_method: order.financial_status === 'paid' ? 'Prepaid' : 'COD',
    shipping_charges: shippingTotal,
    total_discount: discountTotal,
    sub_total: subTotal,
    length: Number.parseFloat(envValue('SHIPROCKET_DEFAULT_LENGTH_CM', '120')) || 120,
    breadth: Number.parseFloat(envValue('SHIPROCKET_DEFAULT_BREADTH_CM', '80')) || 80,
    height: Number.parseFloat(envValue('SHIPROCKET_DEFAULT_HEIGHT_CM', '30')) || 30,
    weight,
  };

  if (!payload.channel_id) delete payload.channel_id;
  return payload;
}

export type ShiprocketCreateOrderResult = {
  orderId: string;
  shipmentId: string;
  raw: unknown;
};

export async function createShiprocketOrder(
  payload: ShiprocketOrderPayload,
): Promise<ShiprocketCreateOrderResult> {
  const raw = await shiprocketRequest<any>('/orders/create/adhoc', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = raw?.data ?? raw;
  const orderId = data?.order_id;
  const shipmentId = data?.shipment_id;
  if (!orderId || !shipmentId) {
    throw new Error(`Shiprocket create order returned no IDs: ${JSON.stringify(raw).slice(0, 500)}`);
  }
  return {orderId: String(orderId), shipmentId: String(shipmentId), raw};
}

export type ShiprocketAwbResult = {
  awbCode: string;
  courierName?: string;
  raw: unknown;
};

export async function assignShiprocketAwb(
  shipmentId: string,
  courierId?: number,
): Promise<ShiprocketAwbResult> {
  const body: Record<string, unknown> = {shipment_id: shipmentId};
  if (courierId) body.courier_id = courierId;
  const raw = await shiprocketRequest<any>('/courier/assign/awb', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = raw?.response?.data ?? raw?.data ?? raw;
  const awbCode = data?.awb_code;
  if (!awbCode) {
    throw new Error(`Shiprocket assign AWB returned no AWB: ${JSON.stringify(raw).slice(0, 500)}`);
  }
  return {
    awbCode: String(awbCode),
    courierName: data?.courier_name ? String(data.courier_name) : undefined,
    raw,
  };
}

export async function generateShiprocketLabel(shipmentId: string): Promise<{labelUrl: string; raw: unknown}> {
  const raw = await shiprocketRequest<any>('/courier/generate/label', {
    method: 'POST',
    body: JSON.stringify({shipment_id: shipmentId}),
  });
  const labelUrl = raw?.label_url ?? raw?.response?.data?.label_url ?? raw?.data?.label_url;
  if (!labelUrl) {
    throw new Error(`Shiprocket label returned no URL: ${JSON.stringify(raw).slice(0, 500)}`);
  }
  return {labelUrl: String(labelUrl), raw};
}

export async function scheduleShiprocketPickup(shipmentId: string): Promise<unknown> {
  return shiprocketRequest('/courier/generate/pickup', {
    method: 'POST',
    body: JSON.stringify({shipment_id: shipmentId}),
  });
}

export async function trackShiprocketShipment(awb: string): Promise<unknown> {
  return shiprocketRequest(`/courier/track/awb/${encodeURIComponent(awb)}`);
}
