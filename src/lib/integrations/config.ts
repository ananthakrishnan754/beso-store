/**
 * Shared environment/config helpers for the BESO backend integration layer.
 *
 * Nothing here sends secrets to the client. `/api/integrations/status` only
 * exposes booleans so we can see which providers are configured.
 */

export function envValue(name: string, fallback = ''): string {
  return (process.env[name] ?? fallback).trim();
}

export function hasEnv(...names: string[]): boolean {
  return names.every((name) => Boolean(envValue(name)));
}

export function missingEnv(...names: string[]): string[] {
  return names.filter((name) => !envValue(name));
}

export type ProviderStatus = {
  configured: boolean;
  missing: string[];
};

function providerStatus(required: string[], alternatives: string[][] = []): ProviderStatus {
  if (required.length > 0 && required.every((name) => Boolean(envValue(name)))) {
    return {configured: true, missing: []};
  }
  for (const group of alternatives) {
    if (group.every((name) => Boolean(envValue(name)))) {
      return {configured: true, missing: []};
    }
  }
  const missing = required.filter((name) => !envValue(name));
  return {configured: false, missing};
}

export function getIntegrationStatus() {
  return {
    shopifyAdmin: providerStatus(['SHOPIFY_SHOP', 'SHOPIFY_ADMIN_TOKEN']),
    shopifyStorefront: providerStatus(['SHOPIFY_STOREFRONT_URL', 'SHOPIFY_STOREFRONT_TOKEN']),
    shopifyWebhookSecret: providerStatus(['SHOPIFY_WEBHOOK_SECRET']),
    zohoBooks: providerStatus([
      'ZOHO_CLIENT_ID',
      'ZOHO_CLIENT_SECRET',
      'ZOHO_REFRESH_TOKEN',
      'ZOHO_ORGANIZATION_ID',
    ]),
    shiprocket: providerStatus(
      ['SHIPROCKET_EMAIL', 'SHIPROCKET_PASSWORD'],
      [['SHIPROCKET_TOKEN']],
    ),
    email: providerStatus([], [['RESEND_API_KEY'], ['SENDGRID_API_KEY']]),
    razorpay: providerStatus(['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET']),
    klaviyo: providerStatus([], [['KLAVIYO_PRIVATE_KEY'], ['KLAVIYO_PUBLIC_KEY']]),
    judgeMe: providerStatus([], [['JUDGE_ME_API_TOKEN'], ['JUDGE_ME_SHOP_DOMAIN']]),
    tidio: providerStatus(['TIDIO_PUBLIC_KEY']),
    analytics: providerStatus(['NEXT_PUBLIC_GA4_ID']),
    metaPixel: providerStatus(['NEXT_PUBLIC_META_PIXEL_ID']),
    adminApi: providerStatus(['INTEGRATIONS_ADMIN_SECRET']),
  };
}
