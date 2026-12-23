import crypto from 'node:crypto';
import {envValue} from './config';

export function shopifyWebhookSecretConfigured(): boolean {
  return Boolean(envValue('SHOPIFY_WEBHOOK_SECRET'));
}

/**
 * Verify Shopify's X-Shopify-Hmac-Sha256 header against the raw request body.
 * The secret is the app's client secret (Shopify calls it the webhook signing
 * secret in the app's API credentials).
 *
 * For local development only, set SHOPIFY_WEBHOOK_INSECURE=true to bypass
 * signature checks when testing with curl/Postman.
 */
export function verifyShopifyWebhook(
  rawBody: string,
  hmacHeader: string | null,
): boolean {
  const secret = envValue('SHOPIFY_WEBHOOK_SECRET');
  if (!secret) {
    return envValue('SHOPIFY_WEBHOOK_INSECURE') === 'true';
  }
  if (!hmacHeader) return false;

  const digest = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('base64');

  const expected = Buffer.from(digest, 'utf8');
  const received = Buffer.from(hmacHeader, 'utf8');
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}
