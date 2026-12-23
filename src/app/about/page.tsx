import type { Metadata } from 'next';
import { AboutView } from '@/components/AboutView';

export const metadata: Metadata = {
  title: 'About BESO Furniture',
  description:
    'Learn about BESO Furniture and our showroom in Hyderabad.',
};

export default function AboutPage() {
  return <AboutView />;
}
