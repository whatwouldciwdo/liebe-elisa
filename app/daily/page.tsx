'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import DiscLoader from '@/components/ui/DiscLoader';

// Load DailyCanvas client-side only (WebGL requires window and document)
const DailyCanvas = dynamic(() => import('@/components/canvas/DailyCanvas'), {
  ssr: false,
  loading: () => <DiscLoader lead="Opening the" accent="playlists." label="SELECT A LETTER" />,
});

export default function DailyPage() {
  const router = useRouter();

  return (
    <main className="fixed inset-0 w-full h-full h-[100dvh] overflow-hidden bg-black">
      <DailyCanvas onSelectPlaylist={(letter) => router.push(`/daily/${letter.toLowerCase()}`)} />
    </main>
  );
}
