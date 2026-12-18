'use client';

import React from 'react';
import Link from 'next/link';
import { X, Globe, Terminal, Shield, Award } from 'lucide-react';
import { sound } from '@/lib/audio';

interface InfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'about' | 'who' | 'privacy' | 'status';
}

export default function InfoModal({ isOpen, onClose, type }: InfoModalProps) {
  if (!isOpen) return null;

  const contentMap = {
    about: {
      title: 'ABOUT #031',
      icon: Globe,
      color: '#ff2a8d',
      body: (
        <div className="space-y-4 text-sm leading-relaxed text-gray-300">
          <p className="text-white font-semibold">
            #031 is a personal digital keepsake made to celebrate Elisa&apos;s birthday and our first anniversary together.
          </p>
          <p>
            From the songs that remind me of you to the memories we want to keep forever, every corner here is handcrafted with love.
          </p>
          <p className="text-[#00f5d4] border-l-2 border-[#00f5d4] pl-3 italic">
            &ldquo;Songs, memories, and our first year together.&rdquo;
          </p>
        </div>
      ),
    },
    who: {
      title: 'WHO MADE THIS?',
      icon: Award,
      color: '#00f5d4',
      body: (
        <div className="space-y-4 text-sm leading-relaxed text-gray-300">
          <p>
            #031 was built from scratch by <strong className="text-white">Zuppy</strong> with love for <strong className="text-white">Elisa</strong>.
          </p>
          <p>
            Built using modern WebGL Shaders, Next.js, and procedural sound design to bring together our favorite tracks and memories in a tactile retro CD experience.
          </p>
        </div>
      ),
    },
    privacy: {
      title: 'PRIVACY POLICY',
      icon: Shield,
      color: '#ffbe0b',
      body: (
        <div className="space-y-4 text-sm leading-relaxed text-gray-300">
          <p>
            #031 is a private space made just for us. It does <strong>NOT</strong> track your personal data, build advertising profiles, or share anything with third parties.
          </p>
          <p>
            Every playlist, note, and memory stays purely personal and private.
          </p>
        </div>
      ),
    },
    status: {
      title: 'SYSTEM STATUS',
      icon: Terminal,
      color: '#00f5d4',
      body: (
        <div className="space-y-3 text-sm text-gray-300 font-mono">
          <div className="flex items-center justify-between border-b border-gray-800 pb-2">
            <span>WEBGL CRT PIPELINE:</span>
            <span className="text-[#00f5d4] font-bold">OPERATIONAL [60 FPS]</span>
          </div>
          <div className="flex items-center justify-between border-b border-gray-800 pb-2">
            <span>DISCO AUDIO STREAM:</span>
            <span className="text-[#00f5d4] font-bold">ONLINE</span>
          </div>
          <div className="flex items-center justify-between border-b border-gray-800 pb-2">
            <span>CATALOG ARTIST DATABASE:</span>
            <span className="text-[#ff2a8d] font-bold">2,480+ TRACKS</span>
          </div>
          <div className="flex items-center justify-between">
            <span>COMMUNITY FEED:</span>
            <span className="text-[#00f5d4] font-bold">UNFILTERED</span>
          </div>
        </div>
      ),
    },
  };

  const current = contentMap[type] || contentMap.about;
  const Icon = current.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div
        className="relative w-full max-w-lg bg-[#0e061a] border-2 rounded-lg p-6 font-mono text-white shadow-2xl"
        style={{ borderColor: current.color, boxShadow: `0 0 35px ${current.color}33` }}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-800 mb-4">
          <div className="flex items-center gap-2" style={{ color: current.color }}>
            <Icon className="w-5 h-5" />
            <h2 className="text-lg font-bold tracking-widest uppercase">{current.title}</h2>
          </div>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="p-1 hover:text-white transition-all hover:rotate-90"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        {current.body}

        {/* Footer Button */}
        <div className="mt-6 flex items-center justify-between">
          <Link
            href="/dashboard"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="px-3 py-1.5 rounded bg-black/60 hover:bg-[#ff2a8d] hover:text-black text-xs uppercase tracking-widest border border-[#ff2a8d] text-[#ff2a8d] transition-all"
          >
            Track Manager ↗
          </Link>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="px-5 py-2 rounded bg-[#1f1035] hover:bg-[#321a55] text-xs uppercase tracking-widest border border-gray-700 transition-all"
          >
            Close Window
          </button>
        </div>
      </div>
    </div>
  );
}
