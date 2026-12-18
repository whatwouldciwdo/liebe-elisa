import type { Metadata } from 'next';
import AboutPageClient from '@/components/about/AboutPageClient';

export const metadata: Metadata = {
  title: 'About | #031',
  description: 'About page, campaigns, story, and credits.',
};

export default function AboutPage() {
  return <AboutPageClient />;
}
