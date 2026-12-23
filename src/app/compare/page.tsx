import type {Metadata} from 'next';
import {getStoreProducts} from '@/lib/store-catalog';
import CompareClient from './CompareClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Compare Models',
  description: 'Compare specifications across the BESO L-shape table collection.',
};

export default async function ComparePage() {
  const products = await getStoreProducts();
  return <CompareClient products={products} />;
}
