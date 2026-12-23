#!/usr/bin/env node
/**
 * Print the Zoho Books OAuth consent URL for a Server-based Application.
 *
 * Env:
 *   ZOHO_CLIENT_ID
 *   ZOHO_REGION          default in
 *   ZOHO_REDIRECT_URI    default https://beso-store-v2.vercel.app/
 *
 * Register the same ZOHO_REDIRECT_URI in the Zoho API Console, open the URL,
 * approve access, then copy the `code` query parameter from the redirect URL
 * and pass it to scripts/zoho-exchange-code.mjs.
 */
const clientId = (process.env.ZOHO_CLIENT_ID || '').trim();
const region = (process.env.ZOHO_REGION || 'in').trim();
const redirectUri = (process.env.ZOHO_REDIRECT_URI || 'https://beso-store-v2.vercel.app/').trim();

if (!clientId) {
  console.error('Missing ZOHO_CLIENT_ID.');
  process.exit(1);
}

const scopes = [
  'ZohoBooks.invoices.CREATE',
  'ZohoBooks.invoices.READ',
  'ZohoBooks.contacts.CREATE',
  'ZohoBooks.contacts.READ',
  'ZohoBooks.settings.READ',
].join(',');

const url = new URL(`https://accounts.zoho.${region}/oauth/v2/auth`);
url.searchParams.set('scope', scopes);
url.searchParams.set('client_id', clientId);
url.searchParams.set('response_type', 'code');
url.searchParams.set('access_type', 'offline');
url.searchParams.set('prompt', 'consent');
url.searchParams.set('redirect_uri', redirectUri);

console.log('Open this URL in a browser and approve access:\n');
console.log(url.toString());
console.log('\nAfter redirect, copy the `code` query parameter from the URL.');
