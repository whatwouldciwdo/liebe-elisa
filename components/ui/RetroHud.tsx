'use client';

import React from 'react';
import { Video, Volume2, VolumeX } from 'lucide-react';
import { sound } from '@/lib/audio';

interface RetroHudProps {
  onOpenAbout: () => void;
  onOpenVideo: () => void;
  onOpenWho: () => void;
  onOpenPrivacy: () => void;
  onOpenStatus: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export default function RetroHud({
  onOpenAbout,
  onOpenVideo,
  onOpenWho,
  onOpenPrivacy,
  onOpenStatus,
  isMuted,
  onToggleMute,
}: RetroHudProps) {
  return (
    <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-4 md:p-6 z-20 font-mono select-none">
      {/* 1. TOP NEON PINK BAR */}
      <div className="absolute top-0 left-0 right-0 h-[4px] bg-gradient-to-r from-[#ff2a8d] via-[#ff77cc] to-[#ff2a8d] shadow-[0_0_15px_#ff2a8d]" />

      {/* 2. TOP HEADER NAVIGATION */}
      <header className="flex items-center justify-between w-full pt-2">
        {/* Logo: #031 with 90s glitch chromatic effect */}
        <div
          onClick={() => {
            sound.playGlitch();
          }}
          className="pointer-events-auto cursor-pointer group flex items-center gap-2"
        >
          <div className="relative font-black text-2xl md:text-3xl tracking-tighter uppercase text-[#ff4bb6] drop-shadow-[0_0_10px_#ff2a8d]">
            <span className="relative z-10">#031</span>
            {/* Cyan glitch shadow layer */}
            <span className="absolute -top-[1px] -left-[2px] text-[#00f5d4] opacity-80 blur-[0.5px] group-hover:-translate-x-1 group-hover:translate-y-0.5 transition-transform">
              #031
            </span>
          </div>
        </div>

        {/* Right Nav: WHO MADE THIS? & Sound Toggle */}
        <div className="pointer-events-auto flex items-center gap-4">
          <button
            onClick={() => {
              sound.playClick();
              onToggleMute();
            }}
            title={isMuted ? 'Unmute Sound FX' : 'Mute Sound FX'}
            className="p-2 rounded bg-black/40 border border-gray-800 hover:border-[#00f5d4] text-gray-400 hover:text-[#00f5d4] transition-all"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#00f5d4]" />}
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onOpenAbout();
            }}
            className="text-xs md:text-sm font-bold uppercase tracking-widest text-[#ffbe0b] hover:text-[#ff2a8d] drop-shadow-[0_0_8px_rgba(255,190,11,0.6)] transition-colors"
          >
            WHO MADE THIS?
          </button>
        </div>
      </header>

      {/* 3. BOTTOM FOOTER CONTROLS */}
      <footer className="flex flex-col items-center gap-4 w-full pb-2">
        {/* WATCH #031 VIDEO Pill Button */}
        <button
          onClick={() => {
            sound.playClick();
            onOpenVideo();
          }}
          className="group pointer-events-auto inline-flex items-center gap-2.5 rounded-full border-[1.5px] border-[#FF7FEC] bg-black px-7 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors duration-150 hover:bg-[#FF7FEC] hover:text-black cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC]"
        >
          <svg
            width="10"
            height="11"
            viewBox="0 0 10 11"
            fill="currentColor"
            aria-hidden="true"
            className="text-[#FF7FEC] transition-colors group-hover:text-black"
          >
            <polygon points="0,0 10,5.5 0,11" />
          </svg>
          <span>WATCH #031 VIDEO</span>
        </button>

        {/* Bottom Links */}
        <div className="pointer-events-auto flex items-center gap-4 md:gap-8 text-[11px] text-gray-500 uppercase tracking-widest">
          <button
            onClick={() => {
              sound.playClick();
              onOpenWho();
            }}
            className="hover:text-white hover:underline underline-offset-4 transition-colors"
          >
            WHO MADE THIS?
          </button>
          <span>●</span>
          <button
            onClick={() => {
              sound.playClick();
              onOpenPrivacy();
            }}
            className="hover:text-white hover:underline underline-offset-4 transition-colors"
          >
            PRIVACY
          </button>
          <span>●</span>
          <button
            onClick={() => {
              sound.playClick();
              onOpenStatus();
            }}
            className="hover:text-[#00f5d4] hover:underline underline-offset-4 transition-colors"
          >
            STATUS
          </button>
        </div>
      </footer>
    </div>
  );
}
