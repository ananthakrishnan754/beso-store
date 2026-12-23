import localProducts from '@/data/products.json';
import {getCatalogProducts} from '@/lib/catalog';
import {
  getShopifyAdminToken,
  shopifyAdminConfigured,
  shopifyShopDomain,
  SHOPIFY_API_VERSION,
} from '@/lib/integrations/shopify-admin';

const LOCAL = localProducts as any[];
const KNOWN_SUBCATEGORIES = new Set(LOCAL.map((p) => p.subcategory));

const QUERY = /* GraphQL */ `
  query StoreProducts($cursor: String) {
    products(first: 100, query: "status:active", after: $cursor) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          id
          handle
          title
          description
          descriptionHtml
          status
          tags
          productType
          vendor
          images(first: 10) {
            nodes {
              url
              altText
            }
          }
          variants(first: 10) {
            nodes {
              id
              title
              sku
              price
              compareAtPrice
              availableForSale
            }
          }
        }
      }
    }
  }
`;

async function fetchActiveShopifyProducts(): Promise<any[]> {
  if (!shopifyAdminConfigured()) return [];
  const token = await getShopifyAdminToken();
  const shop = shopifyShopDomain();
  const all: any[] = [];
  let cursor: string | null = null;

  do {
    const res = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': token,
      },
      body: JSON.stringify({query: QUERY, variables: {cursor}}),
    });
    const body: any = await res.json();
    if (!res.ok || body.errors) {
      throw new Error(`Shopify products query failed: ${JSON.stringify(body.errors ?? body).slice(0, 300)}`);
    }
    const products = body.data?.products;
    if (!products) throw new Error('Shopify products query returned no data');
    for (const edge of products.edges || []) {
      all.push(edge.node);
    }
    cursor = products.pageInfo?.hasNextPage ? products.pageInfo.endCursor : null;
  } while (cursor);

  return all;
}

function stripHtml(html: string): string {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function parseSpecsFromDescription(html: string): Record<string, string> {
  const specs: Record<string, string> = {};
  const liMatches = String(html || '').match(/<li[^>]*>([\s\S]*?)<\/li>/gi) || [];
  for (const li of liMatches) {
    const text = stripHtml(li).replace(/\s+/g, ' ').trim();
    const idx = text.indexOf(':');
    if (idx <= 0) continue;
    const key = text.slice(0, idx).replace(/:$/, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    const value = text.slice(idx + 1).trim();
    if (key && value) specs[key] = value;
  }
  return specs;
}

function normalizeImagePath(p?: string): string {
  if (!p) return '';
  if (p.startsWith('http://') || p.startsWith('https://') || p.startsWith('/')) return p;
  return `/${p}`;
}

function mapShopifyProduct(node: any): any {
  const local = LOCAL.find((p) => p.slug === node.handle);
  const tags: string[] = Array.isArray(node.tags)
    ? node.tags.map((t: string) => String(t).toLowerCase())
    : [];
  const variant = node.variants?.nodes?.[0];
  const shopifyImages: string[] = (node.images?.nodes || [])
    .map((img: any) => img?.url)
    .filter((u: any): u is string => Boolean(u));

  const localImages: string[] = Array.isArray(local?.images)
    ? local.images.map(normalizeImagePath).filter(Boolean)
    : local?.image
      ? [normalizeImagePath(local.image)]
      : [];

  const images = shopifyImages.length ? shopifyImages : localImages;
  const image = images[0] || normalizeImagePath(local?.image) || '/assets/images/products/executive-chair-01.jpg';

  const descriptionHtml = String(node.descriptionHtml || node.description || '');
  const plainDescription = stripHtml(descriptionHtml);
  const parsedSpecs = parseSpecsFromDescription(descriptionHtml);
  const specs =
    Object.keys(parsedSpecs).length > 0
      ? parsedSpecs
      : local?.specs && Object.keys(local.specs).length > 0
        ? local.specs
        : plainDescription
          ? {description: plainDescription.slice(0, 500)}
          : {};

  const subcategoryTag = tags.find((t) => KNOWN_SUBCATEGORIES.has(t));
  const subcategory =
    local?.subcategory ||
    subcategoryTag ||
    (KNOWN_SUBCATEGORIES.has(String(node.productType || '').toLowerCase())
      ? String(node.productType).toLowerCase()
      : 'executive-table');
  const category =
    local?.category ||
    (tags.includes('home') ? 'home' : tags.includes('office') ? 'office' : 'office');

  const numericId = Number(String(node.id || '').split('/').pop());
  const badge =
    local?.badge ??
    (tags.includes('hot') ? 'hot' : tags.includes('sale') ? 'sale' : null);

  const firstLine = plainDescription.split('\n').map((l) => l.trim()).find(Boolean) || '';

  return {
    id: local?.id ?? (Number.isFinite(numericId) ? numericId : 0),
    name: node.title || local?.name || 'Untitled product',
    slug: node.handle || local?.slug,
    category,
    subcategory,
    price: Number(variant?.price ?? local?.price ?? 0),
    originalPrice: variant?.compareAtPrice ? Number(variant.compareAtPrice) : local?.originalPrice ?? null,
    badge,
    image,
    images,
    tagline: local?.tagline || firstLine.slice(0, 160) || node.title || '',
    rating: local?.rating ?? 4.5,
    reviews: local?.reviews ?? 0,
    sku: variant?.sku || local?.sku || '',
    inStock:
      Array.isArray(node.variants?.nodes) && node.variants.nodes.length > 0
        ? node.variants.nodes.some((v: any) => v.availableForSale !== false)
        : Boolean(local?.inStock ?? true),
    specs,
    video: local?.video || '',
    descriptionHtml,
  };
}

/**
 * Active Shopify catalogue. Fetched live (no cache) so a product published in
 * Shopify Admin appears immediately. Falls back to the bundled PDF catalogue
 * if the Admin API is not configured/reachable.
 */
export async function getStoreProducts(): Promise<any[]> {
  if (!shopifyAdminConfigured()) return getCatalogProducts();
  try {
    const nodes = await fetchActiveShopifyProducts();
    const products = nodes.map(mapShopifyProduct);
    return products.length ? products : getCatalogProducts();
  } catch (error) {
    console.error('[store-catalog] Shopify fetch failed; using local fallback:', (error as Error).message);
    return getCatalogProducts();
  }
}

export async function getStoreProduct(slug: string): Promise<any | null> {
  const products = await getStoreProducts();
  return products.find((p) => p.slug === slug) || null;
}
