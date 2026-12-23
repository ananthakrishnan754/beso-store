#!/usr/bin/env node
/**
 * Register the BESO Shopify webhooks with the store's Admin API.
 *
 * Env:
 *   SHOPIFY_SHOP                 e.g. beso-furniture-dev.myshopify.com
 *   SHOPIFY_ADMIN_TOKEN          Admin API access token
 *   SHOPIFY_WEBHOOK_BASE_URL     default https://beso-store-v2.vercel.app
 *   SHOPIFY_API_VERSION          default 2025-01
 *
 * Usage:
 *   node scripts/register-shopify-webhooks.mjs
 *   node scripts/register-shopify-webhooks.mjs --dry-run
 */
const SHOP = (process.env.SHOPIFY_SHOP || '').trim();
const TOKEN = (process.env.SHOPIFY_ADMIN_TOKEN || '').trim();
const VERSION = (process.env.SHOPIFY_API_VERSION || '2025-01').trim();
const BASE = (process.env.SHOPIFY_WEBHOOK_BASE_URL || 'https://beso-store-v2.vercel.app')
  .trim()
  .replace(/\/$/, '');
const dryRun = process.argv.includes('--dry-run');

const TOPICS = [
  {topic: 'orders/create', path: '/api/webhooks/shopify/orders-create'},
  {topic: 'orders/cancelled', path: '/api/webhooks/shopify/orders-cancelled'},
  // Shopify's order-fulfilment topics (there is no fulfillments/create topic).
  {topic: 'orders/fulfilled', path: '/api/webhooks/shopify/fulfillments-create'},
  {topic: 'orders/partially_fulfilled', path: '/api/webhooks/shopify/fulfillments-create'},
];

if (!SHOP || !TOKEN) {
  console.error('Missing SHOPIFY_SHOP or SHOPIFY_ADMIN_TOKEN.');
  process.exit(1);
}

const API = `https://${SHOP}/admin/api/${VERSION}`;

async function rest(path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': TOKEN,
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(`Shopify ${res.status} ${path}: ${text.slice(0, 500)}`);
  }
  return body;
}

async function main() {
  const existing = await rest('/webhooks.json?limit=250');
  const byAddress = new Map((existing.webhooks || []).map((w) => [w.address, w]));

  for (const {topic, path} of TOPICS) {
    const address = `${BASE}${path}`;
    if (byAddress.has(address)) {
      console.log(`✓ exists  ${topic} → ${address}`);
      continue;
    }
    if (dryRun) {
      console.log(`[dry-run] create ${topic} → ${address}`);
      continue;
    }
    const res = await rest('/webhooks.json', {
      method: 'POST',
      body: JSON.stringify({webhook: {topic, address, format: 'json'}}),
    });
    console.log(`✓ created ${topic} → ${address} (id ${res.webhook?.id ?? '?'})`);
  }

  if (!process.env.SHOPIFY_WEBHOOK_SECRET) {
    console.warn(
      '\n⚠️  SHOPIFY_WEBHOOK_SECRET is not set in this shell. Set it in Vercel (app client secret) so webhook HMAC verification works.',
    );
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
