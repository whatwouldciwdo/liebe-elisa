'use client';

import React, { useMemo } from 'react';
import { parseLRC, getActiveLyricIndex, LyricLine } from '@/lib/lyrics';
import { sound } from '@/lib/audio';

interface MiniLyricsOverlayProps {
  lyricsText?: string;
  currentTime: number;
  isPlaying: boolean;
  top: number;
  maxHeight: number;
  isMobile: boolean;
  isExpanded: boolean;
  justDocked?: boolean;
  cardRef?: React.RefObject<HTMLDivElement | null>;
  onExpand: () => void;
}

const MONO_FONT =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
const SERIF_FONT = "'Instrument Serif', Georgia, serif";

function ExpandIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="10 2 14 2 14 6" />
      <polyline points="6 14 2 14 2 10" />
      <line x1="14" y1="2" x2="9.5" y2="6.5" />
      <line x1="2" y1="14" x2="6.5" y2="9.5" />
    </svg>
  );
}

interface VisibleSlot {
  key: string;
  line: LyricLine;
  role: 'active' | 'prev' | 'next';
}

export default function MiniLyricsOverlay({
  lyricsText,
  currentTime,
  isPlaying,
  top,
  maxHeight,
  isMobile,
  isExpanded,
  justDocked = false,
  cardRef,
  onExpand,
}: MiniLyricsOverlayProps) {
  const { isSynced, lines } = useMemo(() => parseLRC(lyricsText || ''), [lyricsText]);

  const activeIdx = useMemo(() => {
    if (lines.length === 0) return -1;
    if (isSynced) return getActiveLyricIndex(lines, currentTime);
    if (!isPlaying && currentTime <= 0.1) return 0;
    return Math.min(lines.length - 1, Math.max(0, Math.floor(currentTime / 4)));
  }, [lines, isSynced, currentTime, isPlaying]);

  const visibleSlots = useMemo<VisibleSlot[]>(() => {
    if (lines.length === 0) return [];

    // Mobile: strictly 2 lines (active + next upcoming)
    if (isMobile) {
      if (lines.length === 1) {
        return [{ key: '0', line: lines[0], role: activeIdx === 0 ? 'active' : 'next' }];
      }
      if (activeIdx <= 0) {
        return [
          { key: '0', line: lines[0], role: activeIdx === 0 ? 'active' : 'next' },
          { key: '1', line: lines[1], role: 'next' },
        ];
      }
      if (activeIdx >= lines.length - 1) {
        const last = lines.length - 1;
        return [
          { key: String(last - 1), line: lines[last - 1], role: 'prev' },
          { key: String(last), line: lines[last], role: 'active' },
        ];
      }
      return [
        { key: String(activeIdx), line: lines[activeIdx], role: 'active' },
        { key: String(activeIdx + 1), line: lines[activeIdx + 1], role: 'next' },
      ];
    }

    // Desktop / Web: strictly 3 lines (prev, active center, next)
    if (lines.length <= 3) {
      return lines.map((line, i) => ({
        key: String(i),
        line,
        role: i === activeIdx ? 'active' : i < activeIdx ? 'prev' : 'next',
      }));
    }
    if (activeIdx <= 0) {
      return [
        { key: '0', line: lines[0], role: activeIdx === 0 ? 'active' : 'next' },
        { key: '1', line: lines[1], role: 'next' },
        { key: '2', line: lines[2], role: 'next' },
      ];
    }
    if (activeIdx >= lines.length - 1) {
      const last = lines.length - 1;
      return [
        { key: String(last - 2), line: lines[last - 2], role: 'prev' },
        { key: String(last - 1), line: lines[last - 1], role: 'prev' },
        { key: String(last), line: lines[last], role: 'active' },
      ];
    }
    return [
      { key: String(activeIdx - 1), line: lines[activeIdx - 1], role: 'prev' },
      { key: String(activeIdx), line: lines[activeIdx], role: 'active' },
      { key: String(activeIdx + 1), line: lines[activeIdx + 1], role: 'next' },
    ];
  }, [lines, activeIdx, isMobile]);

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    sound.playClick();
    onExpand();
  };

  const bandHeight = Math.max(52, Math.min(maxHeight, isMobile ? 96 : 138));
  const topOffset = Math.round(top + Math.max(0, (maxHeight - bandHeight) * 0.25));

  return (
    <div
      className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 flex items-center justify-center ${
        isMobile ? 'w-[min(88vw,360px)]' : 'w-[min(56vw,500px)] lg:w-[min(52vw,540px)]'
      }`}
      style={{
        top: `${topOffset}px`,
        height: `${bandHeight}px`,
      }}
    >
      <div
        ref={cardRef}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={handleOpen}
        role="region"
        aria-label="Synced mini lyrics"
        className={`group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-xl border bg-black/50 backdrop-blur-md transition-[opacity,border-color,background-color,box-shadow] duration-250 hover:border-[#FF7FEC]/60 hover:bg-black/65 cursor-pointer select-none ${
          isExpanded
            ? 'pointer-events-none opacity-0'
            : 'pointer-events-auto opacity-100'
        } ${
          justDocked
            ? 'border-[#FF7FEC]/85 shadow-[0_0_24px_rgba(255,127,236,0.28)]'
            : 'border-[#FF7FEC]/28 shadow-none'
        } ${isMobile ? 'min-h-[62px] px-9 py-2.5' : 'min-h-[96px] px-11 py-3'}`}
      >
        {/* Dedicated Expand Button (top-right inside mini lyrics box) */}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={handleOpen}
          aria-label="Perbesar lyrics"
          title="Perbesar lyrics"
          className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-lg border border-[#FF7FEC]/45 bg-black/75 text-[#FF7FEC] transition-all duration-150 hover:border-[#FF7FEC] hover:bg-[#FF7FEC] hover:text-black active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC]"
        >
          <ExpandIcon />
        </button>

        {/* Synced Lyrics Lines (3 lines Web, 2 lines Mobile) */}
        {visibleSlots.length > 0 ? (
          <div className="flex w-full flex-col items-center justify-center gap-0.5 text-center">
            {visibleSlots.map((slot) => {
              const isCurrent = slot.role === 'active';
              return (
                <p
                  key={slot.key}
                  className={`w-full truncate transition-all duration-300 ease-out ${
                    isCurrent
                      ? isMobile
                        ? 'text-[19px] leading-[1.28] text-[#FF7FEC]'
                        : 'text-[21px] leading-[1.28] text-[#FF7FEC]'
                      : isMobile
                        ? 'text-[14.5px] leading-[1.28] text-white/50'
                        : 'text-[15.5px] leading-[1.28] text-white/48'
                  }`}
                  style={{
                    fontFamily: SERIF_FONT,
                    textShadow: isCurrent ? '0 0 18px rgba(255, 127, 236, 0.35)' : undefined,
                  }}
                >
                  {slot.line.text}
                </p>
              );
            })}
          </div>
        ) : (
          <p
            className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/50"
            style={{ fontFamily: MONO_FONT }}
          >
            ♪ NO LYRICS FOR THIS TRACK
          </p>
        )}
      </div>
    </div>
  );
}
