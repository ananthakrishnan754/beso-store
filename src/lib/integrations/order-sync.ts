import {ensureZohoContact, createZohoInvoice} from './zoho-books';
import type {ZohoAddress, ZohoContact, ZohoInvoice, ZohoInvoiceLineItem} from './zoho-books';

function toZohoAddress(address: Record<string, any> | undefined, name?: string): ZohoAddress | undefined {
  if (!address) return undefined;
  const out: ZohoAddress = {};
  if (name) out.attention = name;
  const line1 = address.address1 || address.address;
  const line2 = address.address2;
  if (line1) out.address = String(line1);
  if (line2) out.street2 = String(line2);
  if (address.city) out.city = String(address.city);
  if (address.province || address.state) out.state = String(address.province || address.state);
  if (address.zip || address.postal_code) out.zip = String(address.zip || address.postal_code);
  if (address.country) out.country = String(address.country);
  if (address.phone) out.phone = String(address.phone);
  return Object.keys(out).length > 0 ? out : undefined;
}

function fullName(address: Record<string, any> | undefined, customer: Record<string, any> | undefined): string {
  const shippingName = [address?.first_name, address?.last_name].filter(Boolean).join(' ').trim();
  if (shippingName) return shippingName;
  const customerName = [customer?.first_name, customer?.last_name].filter(Boolean).join(' ').trim();
  if (customerName) return customerName;
  return address?.name || customer?.name || '';
}

function isoDate(value: unknown): string {
  if (typeof value === 'string' && value) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

/**
 * Create (or reuse) the Zoho Books customer + GST sales invoice for a Shopify
 * `orders/create` webhook payload.
 */
export async function createZohoInvoiceForShopifyOrder(
  order: Record<string, any>,
): Promise<{contact: ZohoContact; invoice: ZohoInvoice}> {
  const customer = order.customer || {};
  const shipping = order.shipping_address || {};
  const billing = order.billing_address || shipping || {};
  const email = String(order.email || customer.email || '').trim();
  const phone = String(
    order.phone || customer.phone || shipping.phone || billing.phone || '',
  ).trim();
  const name = fullName(shipping, customer) || fullName(billing, customer) || email || 'BESO Customer';
  const companyName = String(shipping.company || billing.company || customer.company || '').trim();

  const contact = await ensureZohoContact({
    name,
    email: email || undefined,
    phone: phone || undefined,
    companyName: companyName || undefined,
    billingAddress: toZohoAddress(billing, name),
    shippingAddress: toZohoAddress(shipping, name),
  });

  const lineItems: ZohoInvoiceLineItem[] = [];
  const orderItems = Array.isArray(order.line_items) ? order.line_items : [];
  for (const item of orderItems) {
    const title = String(item.title || item.name || 'Item');
    const variant = String(item.variant_title || '').trim();
    const sku = String(item.sku || '').trim();
    const description = [variant, sku ? `SKU: ${sku}` : '']
      .filter(Boolean)
      .join(' · ');
    lineItems.push({
      name: title,
      description: description || undefined,
      rate: Number.parseFloat(String(item.price ?? '0')) || 0,
      quantity: Number(item.quantity || 1) || 1,
    });
  }

  const shippingTotal = Number.parseFloat(
    String(
      order.total_shipping_price_set?.shop_money?.amount ??
        order.total_shipping_price_set?.presentment_money?.amount ??
        0,
    ),
  ) || 0;
  if (shippingTotal > 0) {
    lineItems.push({
      name: 'Shipping & Handling',
      rate: shippingTotal,
      quantity: 1,
    });
  }

  const discount = Number.parseFloat(String(order.total_discounts ?? 0)) || 0;
  const referenceNumber = String(order.name || `#${order.order_number || order.id}`);
  const date = isoDate(order.created_at);

  const invoice = await createZohoInvoice({
    contactId: contact.contact_id,
    referenceNumber,
    date,
    dueDate: date,
    currencyCode: String(order.currency || 'INR'),
    lineItems,
    discount,
    notes: `Shopify order ${referenceNumber} · Payment: ${order.financial_status || 'unknown'}`,
  });

  return {contact, invoice};
}
