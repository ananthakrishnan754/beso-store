// Full-resolution WebP versions of the nine local desk catalogue images.
const optimizedDeskImages = new Set([
  '/assets/images/products/l-shape-table-d0132-beige.png',
  '/assets/images/products/l-shape-table-d0132-dark-grey-walnut.png',
  '/assets/images/products/l-shape-table-d1132.png',
  '/assets/images/products/l-shape-table-d1232.png',
  '/assets/images/products/l-shape-table-fa7-01d-32h.png',
  '/assets/images/products/l-shape-table-lja01-3220.png',
  '/assets/images/products/l-shape-table-mk-d0132.png',
  '/assets/images/products/l-shape-table-zj-02d32.png',
  '/assets/images/products/l-shape-table-zw-b32m.png',
]);

export function optimizedProductImage(src: string): string {
  return optimizedDeskImages.has(src) ? src.replace(/\.png$/, '.webp') : src;
}
