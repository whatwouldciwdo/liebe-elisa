'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import LetterModal from '@/components/modals/LetterModal';
import VibeModal from '@/components/modals/VibeModal';
import VideoModal from '@/components/modals/VideoModal';
import InfoModal from '@/components/modals/InfoModal';

// Load RetroCanvas client-side only (WebGL requires window and document)
const RetroCanvas = dynamic(() => import('@/components/canvas/RetroCanvas'), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-black text-[#ff4bb6] font-mono select-none">
      <div className="relative text-xl md:text-2xl font-bold tracking-widest animate-pulse">
        (( LOADING PAGE ))
      </div>
      <div className="mt-3 text-xs text-[#00f5d4] tracking-wider">
        INITIALIZING CRT WEBGL ENGINE...
      </div>
    </div>
  ),
});

export default function PlayerHubPage() {
  const [isLetterOpen, setIsLetterOpen] = useState(false);
  const [isVibeOpen, setIsVibeOpen] = useState(false);
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const [infoType, setInfoType] = useState<'about' | 'who' | 'privacy' | 'status' | null>(null);

  return (
    <main className="fixed inset-0 w-full h-full h-[100dvh] overflow-hidden bg-black">
      <RetroCanvas
        onOpenLetter={() => setIsLetterOpen(true)}
        onOpenVibe={() => setIsVibeOpen(true)}
        onOpenAbout={() => setInfoType('about')}
        onOpenVideo={() => setIsVideoOpen(true)}
        onOpenWho={() => setInfoType('who')}
        onOpenPrivacy={() => setInfoType('privacy')}
        onOpenStatus={() => setInfoType('status')}
      />

      {/* MODALS */}
      <LetterModal isOpen={isLetterOpen} onClose={() => setIsLetterOpen(false)} />
      <VibeModal isOpen={isVibeOpen} onClose={() => setIsVibeOpen(false)} />
      <VideoModal isOpen={isVideoOpen} onClose={() => setIsVideoOpen(false)} />
      <InfoModal
        isOpen={infoType !== null}
        onClose={() => setInfoType(null)}
        type={infoType || 'about'}
      />
    </main>
  );
}
