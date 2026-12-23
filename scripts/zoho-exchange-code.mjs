#!/usr/bin/env node
/**
 * Exchange a Zoho OAuth authorization code for a refresh token.
 *
 * Env:
 *   ZOHO_CLIENT_ID
 *   ZOHO_CLIENT_SECRET
 *   ZOHO_REGION          default in
 *   ZOHO_REDIRECT_URI    must match the redirect URI used for the consent URL
 *
 * Usage:
 *   ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... \
 *   node scripts/zoho-exchange-code.mjs <authorization-code>
 */
const code = (process.argv[2] || '').trim();
const clientId = (process.env.ZOHO_CLIENT_ID || '').trim();
const clientSecret = (process.env.ZOHO_CLIENT_SECRET || '').trim();
const region = (process.env.ZOHO_REGION || 'in').trim();
const redirectUri = (process.env.ZOHO_REDIRECT_URI || 'https://beso-store-v2.vercel.app/').trim();

if (!code || !clientId || !clientSecret) {
  console.error('Usage: ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... node scripts/zoho-exchange-code.mjs <authorization-code>');
  process.exit(1);
}

const body = new URLSearchParams({
  code,
  client_id: clientId,
  client_secret: clientSecret,
  redirect_uri: redirectUri,
  grant_type: 'authorization_code',
});

const res = await fetch(`https://accounts.zoho.${region}/oauth/v2/token`, {
  method: 'POST',
  headers: {'Content-Type': 'application/x-www-form-urlencoded'},
  body: body.toString(),
});
const json = await res.json().catch(() => ({}));

if (!res.ok || json.error || !json.refresh_token) {
  console.error('Zoho token exchange failed:', json.error || json.message || JSON.stringify(json));
  process.exit(1);
}

console.log('\nZoho OAuth succeeded. Store these in Vercel (do not commit):\n');
console.log(`ZOHO_REFRESH_TOKEN=${json.refresh_token}`);
console.log(`ZOHO_ACCESS_TOKEN=${json.access_token}`);
console.log(`\nAccess token expires in ${json.expires_in || 3600}s; the app refreshes it automatically.`);
