import {envValue} from './config';

const SHOP = envValue('SHOPIFY_SHOP', 'beso-furniture-dev.myshopify.com');
const STATIC_TOKEN = envValue('SHOPIFY_ADMIN_TOKEN');
const CLIENT_ID = envValue('SHOPIFY_CLIENT_ID');
const CLIENT_SECRET = envValue('SHOPIFY_CLIENT_SECRET');
export const SHOPIFY_API_VERSION = envValue('SHOPIFY_API_VERSION', '2025-01');

let cachedToken: {token: string; expiresAt: number} | null = null;

export function shopifyAdminConfigured(): boolean {
  return Boolean(SHOP && (STATIC_TOKEN || (CLIENT_ID && CLIENT_SECRET)));
}

export async function getShopifyAdminToken(): Promise<string> {
  if (CLIENT_ID && CLIENT_SECRET) {
    if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.token;
    const res = await fetch(`https://${SHOP}/admin/oauth/access_token`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        grant_type: 'client_credentials',
      }),
    });
    const body = (await res.json().catch(() => ({}))) as any;
    if (!res.ok || !body.access_token) {
      if (STATIC_TOKEN) return STATIC_TOKEN;
      throw new Error(
        `Shopify client-credentials token failed (${res.status}): ${JSON.stringify(body).slice(0, 300)}`,
      );
    }
    const expiresIn = Number(body.expires_in || 86399);
    cachedToken = {
      token: String(body.access_token),
      expiresAt: Date.now() + Math.max(60, expiresIn - 300) * 1000,
    };
    return cachedToken.token;
  }
  if (STATIC_TOKEN) return STATIC_TOKEN;
  throw new Error('Shopify Admin API is not configured (SHOPIFY_ADMIN_TOKEN or SHOPIFY_CLIENT_ID/SECRET).');
}

export function shopifyShopDomain(): string {
  return SHOP;
}

function graphqlUrl(): string {
  return `https://${SHOP}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`;
}

function restUrl(path: string): string {
  return `https://${SHOP}/admin/api/${SHOPIFY_API_VERSION}${path}`;
}

export async function shopifyAdminGraphql<T>(
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  if (!shopifyAdminConfigured()) {
    throw new Error('Shopify Admin API is not configured (SHOPIFY_SHOP / SHOPIFY_ADMIN_TOKEN).');
  }
  const res = await fetch(graphqlUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': await getShopifyAdminToken(),
    },
    body: JSON.stringify({query, variables}),
  });
  const body = (await res.json().catch(() => ({}))) as any;
  if (!res.ok || body.errors) {
    throw new Error(
      `Shopify Admin GraphQL ${res.status}: ${JSON.stringify(body.errors ?? body)}`,
    );
  }
  return body.data as T;
}

export async function shopifyAdminRest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (!shopifyAdminConfigured()) {
    throw new Error('Shopify Admin API is not configured (SHOPIFY_SHOP / SHOPIFY_ADMIN_TOKEN).');
  }
  const res = await fetch(restUrl(path), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': await getShopifyAdminToken(),
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(`Shopify Admin REST ${res.status} ${path}: ${text.slice(0, 500)}`);
  }
  return body as T;
}

function numericId(value: string | number): string {
  const s = String(value);
  return s.includes('/') ? s.split('/').pop() || s : s;
}

function orderGid(orderId: string | number): string {
  const s = String(orderId);
  return s.startsWith('gid://') ? s : `gid://shopify/Order/${numericId(s)}`;
}

function fulfillmentGid(fulfillmentId: string | number): string {
  const s = String(fulfillmentId);
  return s.startsWith('gid://') ? s : `gid://shopify/Fulfillment/${numericId(s)}`;
}

export type ShopifyOrder = Record<string, any>;

/** Fetch the full REST order resource (requires read_orders). */
export async function getShopifyOrder(orderId: string | number): Promise<ShopifyOrder> {
  const id = numericId(orderId);
  const data = await shopifyAdminRest<{order: ShopifyOrder}>(`/orders/${id}.json?status=any`);
  return data.order;
}

export async function getOrderMetafield(
  orderId: string | number,
  key: string,
  namespace = 'beso',
): Promise<string | null> {
  const data = await shopifyAdminGraphql<{
    order: {metafield: {value: string} | null} | null;
  }>(
    /* GraphQL */ `
      query OrderMetafield($id: ID!, $namespace: String!, $key: String!) {
        order(id: $id) {
          metafield(namespace: $namespace, key: $key) {
            value
            type
          }
        }
      }
    `,
    {id: orderGid(orderId), namespace, key},
  );
  return data.order?.metafield?.value ?? null;
}

export async function setOrderMetafield(
  orderId: string | number,
  key: string,
  value: string,
  namespace = 'beso',
): Promise<void> {
  const data = await shopifyAdminGraphql<{
    metafieldsSet: {userErrors: Array<{field?: string[]; message: string}>};
  }>(
    /* GraphQL */ `
      mutation SetOrderMetafield($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
            namespace
            key
            value
          }
          userErrors {
            field
            message
          }
        }
      }
    `,
    {
      metafields: [
        {
          ownerId: orderGid(orderId),
          namespace,
          key,
          type: 'single_line_text_field',
          value,
        },
      ],
    },
  );
  const errors = data.metafieldsSet?.userErrors ?? [];
  if (errors.length) {
    throw new Error(`Shopify metafield error: ${errors.map((e) => e.message).join('; ')}`);
  }
}

export async function updateFulfillmentTracking(
  fulfillmentId: string | number,
  tracking: {company?: string; number?: string; url?: string},
  notifyCustomer = true,
): Promise<{id: string}> {
  const trackingInfoInput: Record<string, unknown> = {};
  if (tracking.company) trackingInfoInput.company = tracking.company;
  if (tracking.number) trackingInfoInput.number = tracking.number;
  if (tracking.url) trackingInfoInput.url = tracking.url;

  const data = await shopifyAdminGraphql<{
    fulfillmentTrackingInfoUpdate: {
      fulfillment: {id: string} | null;
      userErrors: Array<{field?: string[]; message: string}>;
    };
  }>(
    /* GraphQL */ `
      mutation FulfillmentTrackingUpdate(
        $fulfillmentId: ID!
        $trackingInfoInput: FulfillmentTrackingInput!
        $notifyCustomer: Boolean
      ) {
        fulfillmentTrackingInfoUpdate(
          fulfillmentId: $fulfillmentId
          trackingInfoInput: $trackingInfoInput
          notifyCustomer: $notifyCustomer
        ) {
          fulfillment {
            id
          }
          userErrors {
            field
            message
          }
        }
      }
    `,
    {
      fulfillmentId: fulfillmentGid(fulfillmentId),
      trackingInfoInput,
      notifyCustomer,
    },
  );
  const errors = data.fulfillmentTrackingInfoUpdate?.userErrors ?? [];
  if (errors.length) {
    throw new Error(
      `Shopify tracking update error: ${errors.map((e) => e.message).join('; ')}`,
    );
  }
  return data.fulfillmentTrackingInfoUpdate.fulfillment || {id: fulfillmentGid(fulfillmentId)};
}
