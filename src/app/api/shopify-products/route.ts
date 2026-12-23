import { NextResponse } from 'next/server';
import { NextRequest } from 'next/server';
import { getCatalogProducts } from '@/lib/catalog';
import {
  SHOPIFY_API_VERSION,
  getShopifyAdminToken,
  shopifyAdminConfigured,
  shopifyShopDomain,
} from '@/lib/integrations/shopify-admin';

const QUERY = /* GraphQL */ `
  query($cursor: String) {
    products(first: 100, query: "status:active", after: $cursor) {
      pageInfo { hasNextPage endCursor }
      edges {
        node {
          id
          handle
          title
          description
          status
          images(first: 1) { nodes { url altText } }
          variants(first: 1) { nodes { price compareAtPrice } }
          metafields(namespace: "beso", first: 5) { edges { node { key value } } }
        }
      }
    }
  }
`;

function toLocal(p: any) {
  const mf = ((p.metafields?.edges || []).reduce((a: Record<string, any>, e: any) => ((a[e.node.key] = JSON.parse(e.node.value || '{}')), a), {}));
  const v = p.variants?.nodes?.[0];
  return {
    id: 0,
    slug: p.handle,
    name: p.title,
    category: 'office',
    subcategory: mf.subcategory || 'office',
    price: Number(v?.price || 0),
    originalPrice: v?.compareAtPrice ? Number(v?.compareAtPrice) : undefined,
    badge: '',
    image: p.images?.nodes?.[0]?.url || '',
    tagline: p.description?.split('\n')[0] || '',
    rating: mf.rating || 4.5,
    reviews: mf.reviews || 0,
    inStock: p.status === 'ACTIVE',
  };
}

export async function GET(req: NextRequest) {
  // If no Admin credentials configured, fall back to bundled JSON (offline/dev).
  if (!shopifyAdminConfigured()) {
    return NextResponse.json(getCatalogProducts());
  }
  try {
    let all: any[] = [];
    let cursor: string | null = null;
    const token = await getShopifyAdminToken();
    const shop = shopifyShopDomain();
    do {
      const resp = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
        body: JSON.stringify({ query: QUERY, variables: { cursor } }),
      });
      const body: any = await resp.json();
      if (!resp.ok || body.errors) {
        throw new Error(`Shopify Admin ${resp.status}: ${JSON.stringify(body.errors ?? body).slice(0, 300)}`);
      }
      const data = body.data?.products;
      if (!data) throw new Error('Shopify products response missing data');
      all = all.concat(data.edges?.map((e: any) => toLocal(e.node)) || []);
      cursor = data.pageInfo?.hasNextPage ? data.pageInfo.endCursor : null;
    } while (cursor);
    return NextResponse.json(all);
  } catch (e: any) {
    // Network/API failure → graceful fallback to bundled PDF catalogue.
    console.error('[shopify-products] fallback:', e.message);
    return NextResponse.json(getCatalogProducts());
  }
}