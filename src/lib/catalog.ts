import products from '@/data/products.json';

/** The 9 L-shape table variants from the client's `beso_products.pdf`. */
export const PDF_PRODUCT_SLUGS = [
  'l-shape-table-mk-d0132',
  'l-shape-table-lja01-3220',
  'l-shape-table-d1132',
  'l-shape-table-zj-02d32',
  'l-shape-table-zw-b32m',
  'l-shape-table-fa7-01d-32h',
  'l-shape-table-d0132-dark-grey-walnut',
  'l-shape-table-d0132-beige',
  'l-shape-table-d1232',
] as const;

/** Three main L-shape tables featured on the home page sections. */
export const MAIN_PRODUCT_IDS = [80, 84, 86] as const;

export function isCatalogProduct(product: any): boolean {
  return Boolean(product && (product.catalog === 'pdf' || PDF_PRODUCT_SLUGS.includes(product.slug)));
}

export function getCatalogProducts(): any[] {
  return (products as any[]).filter(isCatalogProduct);
}

export function getMainProducts(): any[] {
  const all = products as any[];
  return MAIN_PRODUCT_IDS.map((id) => all.find((p) => p.id === id)).filter(Boolean);
}
