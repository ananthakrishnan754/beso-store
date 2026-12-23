import {envValue} from './config';

/**
 * Minimal Zoho Books v3 client (server-side only).
 *
 * Required env:
 *   ZOHO_CLIENT_ID
 *   ZOHO_CLIENT_SECRET
 *   ZOHO_REFRESH_TOKEN
 *   ZOHO_ORGANIZATION_ID
 * Optional:
 *   ZOHO_REGION                 default: in
 *   ZOHO_ACCOUNTS_URL          default: https://accounts.zoho.<region>
 *   ZOHO_API_URL               default: https://www.zohoapis.<region>/books/api/v3
 *   ZOHO_GST_TAX_ID            Zoho Books tax_id for the GST rate used on invoices
 *   ZOHO_DEFAULT_HSN            default HSN/SAC code added to invoice line items
 */

export function zohoBooksConfigured(): boolean {
  return Boolean(
    envValue('ZOHO_CLIENT_ID') &&
      envValue('ZOHO_CLIENT_SECRET') &&
      envValue('ZOHO_REFRESH_TOKEN') &&
      envValue('ZOHO_ORGANIZATION_ID'),
  );
}

function region(): string {
  return envValue('ZOHO_REGION', 'in');
}

function accountsBaseUrl(): string {
  return envValue('ZOHO_ACCOUNTS_URL', `https://accounts.zoho.${region()}`).replace(/\/$/, '');
}

function apiBaseUrl(): string {
  return envValue(
    'ZOHO_API_URL',
    `https://www.zohoapis.${region()}/books/api/v3`,
  ).replace(/\/$/, '');
}

function organizationId(): string {
  return envValue('ZOHO_ORGANIZATION_ID');
}

let cachedAccessToken: {token: string; expiresAt: number} | null = null;

export async function getZohoAccessToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedAccessToken && cachedAccessToken.expiresAt > Date.now()) {
    return cachedAccessToken.token;
  }

  const params = new URLSearchParams({
    refresh_token: envValue('ZOHO_REFRESH_TOKEN'),
    client_id: envValue('ZOHO_CLIENT_ID'),
    client_secret: envValue('ZOHO_CLIENT_SECRET'),
    grant_type: 'refresh_token',
  });

  const res = await fetch(`${accountsBaseUrl()}/oauth/v2/token`, {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: params.toString(),
  });
  const body = (await res.json().catch(() => ({}))) as any;
  if (!res.ok || body.error || !body.access_token) {
    throw new Error(
      `Zoho OAuth refresh failed (${res.status}): ${body.error_description || body.error || JSON.stringify(body)}`,
    );
  }

  const expiresInSeconds = Number(body.expires_in || 3600);
  cachedAccessToken = {
    token: String(body.access_token),
    expiresAt: Date.now() + Math.max(60, expiresInSeconds - 90) * 1000,
  };
  return cachedAccessToken.token;
}

async function zohoRequest<T>(
  path: string,
  init: RequestInit = {},
  retryOnAuthFailure = true,
): Promise<T> {
  if (!zohoBooksConfigured()) {
    throw new Error('Zoho Books is not configured.');
  }

  const token = await getZohoAccessToken();
  const url = new URL(`${apiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`);
  const org = organizationId();
  if (org) url.searchParams.set('organization_id', org);

  const res = await fetch(url.toString(), {
    ...init,
    headers: {
      Authorization: `Zoho-oauthtoken ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (res.status === 401 && retryOnAuthFailure) {
    cachedAccessToken = null;
    await getZohoAccessToken(true);
    return zohoRequest<T>(path, init, false);
  }

  const text = await res.text();
  const body = text ? JSON.parse(text) : {};
  if (!res.ok || (typeof body.code === 'number' && body.code !== 0)) {
    throw new Error(
      `Zoho Books API ${res.status} ${path}: ${body.message || JSON.stringify(body).slice(0, 500)}`,
    );
  }
  return body as T;
}

export type ZohoAddress = {
  attention?: string;
  address?: string;
  street2?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  phone?: string;
};

export type ZohoContactInput = {
  name: string;
  email?: string;
  phone?: string;
  companyName?: string;
  billingAddress?: ZohoAddress;
  shippingAddress?: ZohoAddress;
};

export type ZohoContact = {
  contact_id: string;
  contact_name?: string;
  email?: string;
  [key: string]: unknown;
};

export async function findZohoContactByEmail(email: string): Promise<ZohoContact | null> {
  if (!email) return null;
  const data = await zohoRequest<{contacts?: ZohoContact[]}>(
    `/contacts?email=${encodeURIComponent(email)}`,
  );
  const contacts = data.contacts ?? [];
  const match = contacts.find(
    (c) => String(c.email || '').toLowerCase() === email.toLowerCase(),
  );
  return match ?? (contacts.length === 1 ? contacts[0] : null);
}

export async function createZohoContact(input: ZohoContactInput): Promise<ZohoContact> {
  const body: Record<string, unknown> = {
    contact_type: 'customer',
    contact_name: input.name,
  };
  if (input.companyName) body.company_name = input.companyName;
  if (input.email) body.email = input.email;
  if (input.phone) body.phone = input.phone;
  if (input.billingAddress && Object.keys(input.billingAddress).length > 0) {
    body.billing_address = input.billingAddress;
  }
  if (input.shippingAddress && Object.keys(input.shippingAddress).length > 0) {
    body.shipping_address = input.shippingAddress;
  }

  const data = await zohoRequest<{contact: ZohoContact}>('/contacts', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return data.contact;
}

export async function ensureZohoContact(input: ZohoContactInput): Promise<ZohoContact> {
  if (input.email) {
    const existing = await findZohoContactByEmail(input.email);
    if (existing) return existing;
  }
  return createZohoContact(input);
}

export type ZohoInvoiceLineItem = {
  name: string;
  description?: string;
  rate: number;
  quantity: number;
};

export type ZohoInvoiceInput = {
  contactId: string;
  referenceNumber: string;
  date: string;
  dueDate?: string;
  currencyCode?: string;
  lineItems: ZohoInvoiceLineItem[];
  discount?: number;
  notes?: string;
};

export type ZohoInvoice = {
  invoice_id: string;
  invoice_number?: string;
  status?: string;
  total?: number;
  balance?: number;
  [key: string]: unknown;
};

export async function createZohoInvoice(input: ZohoInvoiceInput): Promise<ZohoInvoice> {
  const taxId = envValue('ZOHO_GST_TAX_ID');
  const hsn = envValue('ZOHO_DEFAULT_HSN');

  const lineItems = input.lineItems.map((item) => {
    const line: Record<string, unknown> = {
      name: item.name,
      rate: item.rate,
      quantity: item.quantity,
    };
    if (item.description) line.description = item.description;
    if (taxId) line.tax_id = taxId;
    if (hsn) line.hsn_or_sac = hsn;
    return line;
  });

  const body: Record<string, unknown> = {
    customer_id: input.contactId,
    reference_number: input.referenceNumber,
    date: input.date,
    due_date: input.dueDate || input.date,
    currency_code: input.currencyCode || 'INR',
    line_items: lineItems,
  };
  if (input.notes) body.notes = input.notes;
  if (input.discount && input.discount > 0) {
    body.discount = input.discount;
    body.discount_type = 'entity_level';
    body.is_discount_before_tax = true;
  }
  if (!taxId) {
    console.warn(
      '[zoho-books] ZOHO_GST_TAX_ID is not set — invoice will be created without GST tax_id. Configure a GST tax in Zoho Books and set the env var.',
    );
  }

  const data = await zohoRequest<{invoice: ZohoInvoice}>('/invoices', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return data.invoice;
}

export async function voidZohoInvoice(invoiceId: string): Promise<void> {
  await zohoRequest(`/invoices/${encodeURIComponent(invoiceId)}/status/void`, {
    method: 'POST',
  });
}
