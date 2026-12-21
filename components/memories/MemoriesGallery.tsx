'use client';

import dynamic from 'next/dynamic';
import DiscLoader from '@/components/ui/DiscLoader';

const MemoriesCanvas = dynamic(() => import('@/components/canvas/MemoriesCanvas'), {
  ssr: false,
  loading: () => <DiscLoader lead="Gathering our" accent="memories." label="OPENING GALLERY" />,
});

export default function MemoriesGallery() {
  return <main className="fixed inset-0 h-[100dvh] overflow-hidden bg-black"><MemoriesCanvas /></main>;
}