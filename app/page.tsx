import type { Metadata } from 'next';
import AboutPageClient from '@/components/about/AboutPageClient';

export const metadata: Metadata = {
  title: 'Happy Birthday Elisa & Happy 1st Anniversary | #031',
  description:
    'A birthday gift and first anniversary celebration crafted by Zuppy for Elisa.',
};

export default function LandingPage() {
  return <AboutPageClient />;
}
