'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import LetterModal from '@/components/modals/LetterModal';
import VibeModal from '@/components/modals/VibeModal';
import VideoModal from '@/components/modals/VideoModal';
import InfoModal from '@/components/modals/InfoModal';
import DiscLoader from '@/components/ui/DiscLoader';

// Load RetroCanvas client-side only (WebGL requires window and document)
const RetroCanvas = dynamic(() => import('@/components/canvas/RetroCanvas'), {
  ssr: false,
  loading: () => <DiscLoader lead="Tuning the" accent="player." label="OPENING DECK" />,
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
