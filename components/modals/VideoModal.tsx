'use client';

import React, { useEffect } from 'react';
import { sound } from '@/lib/audio';

// Fill in your video embed URL when ready.
const VIDEO_EMBED_URL = '';

const MONO_STACK =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

interface VideoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function VideoModal({ isOpen, onClose }: VideoModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sound.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm select-none"
      onClick={() => {
        sound.playClick();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#FF7FEC] bg-[#0a090c] text-white shadow-[0_24px_70px_rgba(0,0,0,0.9)]"
      >
        {/* Top Bar */}
        <div
          className="flex items-center justify-between border-b border-[#FF7FEC]/40 bg-black px-4 py-2.5 sm:px-5"
          style={{ fontFamily: MONO_STACK }}
        >
          <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.14em]">
            <span className="text-[#FF7FEC]">#031</span>
            <span className="text-[#a69ba4]" aria-hidden="true">/</span>
            <span id="video-modal-title" className="text-white">
              SPECIAL VIDEO
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label="Close video modal"
            className="flex min-h-[36px] items-center rounded-lg border border-[#FF7FEC]/60 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#FF7FEC] transition-colors duration-150 hover:bg-[#FF7FEC] hover:text-black cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC]"
          >
            CLOSE
          </button>
        </div>

        {/* 16:9 Video Area */}
        <div className="relative flex aspect-video w-full items-center justify-center bg-black px-6 text-center">
          {VIDEO_EMBED_URL ? (
            <iframe
              className="h-full w-full"
              src={VIDEO_EMBED_URL}
              title="#031 Special Video"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#FF7FEC]/60 text-[#FF7FEC]">
                <svg
                  width="18"
                  height="20"
                  viewBox="0 0 18 20"
                  fill="currentColor"
                  aria-hidden="true"
                  className="ml-0.5"
                >
                  <polygon points="1,0 18,10 1,20" />
                </svg>
              </div>
              <h2
                className="text-3xl font-normal text-white sm:text-4xl"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
              >
                Video <span className="italic text-[#FF7FEC]">coming soon.</span>
              </h2>
              <p
                className="max-w-[300px] text-xs leading-relaxed text-[#a69ba4]"
                style={{ fontFamily: MONO_STACK }}
              >
                The video link has not been added yet.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
