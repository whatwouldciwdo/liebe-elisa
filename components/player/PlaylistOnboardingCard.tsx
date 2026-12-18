'use client';

import React, { useEffect, useRef, useState } from 'react';
import { sound } from '@/lib/audio';

interface PlaylistOnboardingCardProps {
  isOpen: boolean;
  onComplete: () => void;
  centerY: number;
  maxHeight: number;
  isMobile: boolean;
}

const HIDE_TODAY_STORAGE_KEY = 'liebe_hide_onboarding_date';

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isOnboardingHiddenToday(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(HIDE_TODAY_STORAGE_KEY) === getTodayDateKey();
  } catch {
    return false;
  }
}

export function setOnboardingHiddenToday(hidden: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (hidden) {
      window.localStorage.setItem(HIDE_TODAY_STORAGE_KEY, getTodayDateKey());
    } else {
      window.localStorage.removeItem(HIDE_TODAY_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota/privacy restrictions
  }
}

// Solid pixel heart coordinates on a 13x11 grid
const SOLID_HEART_PIXELS: [number, number][] = (() => {
  const rows = [
    '  XXX   XXX  ',
    ' XXXXX XXXXX ',
    'XXXXXXXXXXXXX',
    'XXXXXXXXXXXXX',
    'XXXXXXXXXXXXX',
    ' XXXXXXXXXXX ',
    '  XXXXXXXXX  ',
    '   XXXXXXX   ',
    '    XXXXX    ',
    '     XXX     ',
    '      X      ',
  ];
  const pts: [number, number][] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === 'X') pts.push([x, y]);
    }
  });
  return pts;
})();

// Outer stepped pixel-heart dotted contour for Step 2 card
const DOTTED_HEART_OUTLINE: [number, number][] = [
  // Top-left lobe arch
  [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [9, 1],
  [3, 2], [10, 2],
  [2, 3], [11, 3],
  // Top-right lobe arch
  [15, 1], [16, 1], [17, 1], [18, 1], [19, 1], [20, 1],
  [14, 2], [21, 2],
  [13, 3], [22, 3],
  // Center dip between lobes
  [12, 4],
  // Left & right vertical walls
  [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], [1, 9], [1, 10],
  [23, 4], [23, 5], [23, 6], [23, 7], [23, 8], [23, 9], [23, 10],
  // Left & right inward stairs down to point
  [2, 11], [3, 11], [21, 11], [22, 11],
  [3, 12], [3, 13], [21, 12], [21, 13],
  [4, 14], [5, 14], [19, 14], [20, 14],
  [5, 15], [5, 16], [19, 15], [19, 16],
  [6, 17], [7, 17], [17, 17], [18, 17],
  [7, 18], [8, 18], [16, 18], [17, 18],
  [9, 19], [10, 19], [14, 19], [15, 19],
  [10, 20], [11, 20], [13, 20], [14, 20],
  [11, 21], [13, 21],
  [12, 22],
];

function PixelSpeakerIcon() {
  return (
    <svg
      width="42"
      height="34"
      viewBox="0 0 21 17"
      fill="#000000"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="block"
    >
      {/* Left speaker body box */}
      <rect x="0" y="5" width="1" height="7" />
      <rect x="1" y="5" width="4" height="1" />
      <rect x="1" y="11" width="4" height="1" />
      {/* Expanding horn outline */}
      <rect x="5" y="4" width="1" height="1" />
      <rect x="6" y="3" width="1" height="1" />
      <rect x="7" y="2" width="1" height="1" />
      <rect x="8" y="1" width="1" height="1" />
      <rect x="9" y="0" width="2" height="1" />
      <rect x="10" y="1" width="1" height="15" />
      <rect x="9" y="16" width="2" height="1" />
      <rect x="8" y="15" width="1" height="1" />
      <rect x="7" y="14" width="1" height="1" />
      <rect x="6" y="13" width="1" height="1" />
      <rect x="5" y="12" width="1" height="1" />
      {/* Inner vertical divider */}
      <rect x="4" y="6" width="1" height="5" />
      {/* Inner sound wave */}
      <rect x="13" y="4" width="1" height="1" />
      <rect x="14" y="5" width="1" height="1" />
      <rect x="15" y="6" width="1" height="5" />
      <rect x="14" y="11" width="1" height="1" />
      <rect x="13" y="12" width="1" height="1" />
      {/* Outer sound wave */}
      <rect x="16" y="2" width="1" height="1" />
      <rect x="17" y="3" width="1" height="1" />
      <rect x="18" y="4" width="1" height="2" />
      <rect x="19" y="6" width="1" height="5" />
      <rect x="18" y="11" width="1" height="2" />
      <rect x="17" y="13" width="1" height="1" />
      <rect x="16" y="14" width="1" height="1" />
    </svg>
  );
}

function PixelSparkleCluster({ mirror = false }: { mirror?: boolean }) {
  return (
    <svg
      width="68"
      height="20"
      viewBox="0 0 68 20"
      fill="#000000"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="block"
      style={mirror ? { transform: 'scaleX(-1)' } : undefined}
    >
      {/* Far small dot */}
      <rect x="2" y="11" width="2" height="2" />
      {/* Small pixel plus */}
      <rect x="27" y="7" width="2" height="6" />
      <rect x="25" y="9" width="6" height="2" />
      {/* 4-point pixel sparkle */}
      <rect x="43" y="2" width="2" height="5" />
      <rect x="43" y="11" width="2" height="5" />
      <rect x="37" y="8" width="5" height="2" />
      <rect x="46" y="8" width="5" height="2" />
      <rect x="41" y="6" width="2" height="2" />
      <rect x="45" y="6" width="2" height="2" />
      <rect x="41" y="10" width="2" height="2" />
      <rect x="45" y="10" width="2" height="2" />
      {/* Near small dot */}
      <rect x="57" y="11" width="2" height="2" />
    </svg>
  );
}

function PixelHeartHaloIcon() {
  return (
    <svg
      width="116"
      height="104"
      viewBox="0 0 25 23"
      fill="#000000"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="block"
    >
      {/* Outer dotted pixel heart contour */}
      {DOTTED_HEART_OUTLINE.map(([x, y], i) => (
        <rect key={`o-${i}`} x={x + 0.15} y={y + 0.15} width="0.58" height="0.58" />
      ))}
      {/* Solid centered pixel heart (offset x+6, y+6) */}
      {SOLID_HEART_PIXELS.map(([x, y], i) => (
        <rect key={`s-${i}`} x={x + 6} y={y + 6} width="1.02" height="1.02" />
      ))}
    </svg>
  );
}

export default function PlaylistOnboardingCard({
  isOpen,
  onComplete,
  centerY,
  maxHeight,
  isMobile,
}: PlaylistOnboardingCardProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [isExiting, setIsExiting] = useState(false);
  const [dontShowToday, setDontShowToday] = useState(false);
  const pointerStartX = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setIsExiting(false);
      setDontShowToday(isOnboardingHiddenToday());
    }
  }, [isOpen]);

  const finishOnboarding = () => {
    if (isExiting) return;
    setIsExiting(true);
    sound.playChime([523.25, 659.25, 783.99]);
    window.setTimeout(() => {
      onComplete();
    }, 220);
  };

  const handleAdvance = () => {
    if (isExiting) return;
    if (step === 1) {
      sound.playClick();
      setStep(2);
    } else {
      finishOnboarding();
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finishOnboarding();
      } else if (
        (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') &&
        document.activeElement?.tagName !== 'INPUT'
      ) {
        e.preventDefault();
        e.stopPropagation();
        handleAdvance();
      } else if (e.key === 'ArrowLeft' && step === 2) {
        e.preventDefault();
        e.stopPropagation();
        sound.playClick();
        setStep(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, step, isExiting]);

  if (!isOpen) return null;

  const baseSize = isMobile ? 316 : 348;
  const cardSize = Math.max(248, Math.min(baseSize, Math.floor(maxHeight)));
  const isCompact = cardSize < 290;

  return (
    <div
      className={`fixed inset-0 z-30 select-none transition-opacity duration-200 ${
        isExiting ? 'opacity-0' : 'opacity-100'
      }`}
      onClick={() => {
        if (didSwipeRef.current) {
          didSwipeRef.current = false;
          return;
        }
        handleAdvance();
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        didSwipeRef.current = false;
        pointerStartX.current = e.clientX;
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        if (pointerStartX.current !== null) {
          const dx = e.clientX - pointerStartX.current;
          pointerStartX.current = null;
          if (dx > 45 && step === 2) {
            didSwipeRef.current = true;
            sound.playClick();
            setStep(1);
          } else if (dx < -45) {
            didSwipeRef.current = true;
            handleAdvance();
          }
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Playlist guide step ${step} of 2`}
    >
      {/* Subtle dark vignette over player behind card (keeps header & controls gently visible) */}
      <div className="pointer-events-none absolute inset-0 bg-black/40" />

      {/* Neon Acid-Yellow Tilted Square Sticker Card */}
      <div
        className="absolute left-1/2 cursor-pointer"
        style={{
          top: `${Math.round(centerY)}px`,
          width: `min(84vw, ${cardSize}px)`,
          height: `min(84vw, ${cardSize}px)`,
          transform: isExiting
            ? 'translate(-50%, -50%) rotate(-5deg) scale(0.92)'
            : 'translate(-50%, -50%) rotate(-2.4deg) scale(1)',
          transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          className={`relative flex h-full w-full flex-col items-center justify-between overflow-hidden text-black shadow-[0_24px_65px_rgba(0,0,0,0.72)] ${
            isCompact ? 'px-4 py-3.5' : 'px-5 py-5'
          }`}
          style={{ backgroundColor: '#d7fa02' }}
        >
          {/* Authentic subtle analog paper/film speckles matching reference */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.14] mix-blend-multiply"
            style={{
              backgroundImage:
                'radial-gradient(rgba(0,0,0,0.85) 0.55px, transparent 0.55px), radial-gradient(rgba(0,0,0,0.55) 0.5px, transparent 0.5px)',
              backgroundSize: '7px 7px, 11px 11px',
              backgroundPosition: '0 0, 3px 5px',
            }}
          />

          {/* STEP CONTENT */}
          {step === 1 ? (
            <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-between pt-1 pb-2">
              {/* Top Row: Sparkles + Pixel Speaker + Sparkles */}
              <div className="flex w-full items-center justify-center gap-2">
                <PixelSparkleCluster />
                <PixelSpeakerIcon />
                <PixelSparkleCluster mirror />
              </div>

              {/* Middle: Stepped Dotted Border + Instrument Serif Copy */}
              <div className="relative my-auto flex w-full max-w-[292px] items-center justify-center py-4">
                {/* Stepped rounded dotted outline for Step 1 card */}
                <svg
                  viewBox="0 0 280 158"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  preserveAspectRatio="none"
                >
                  <path
                    d="
                      M 72 8
                      H 208
                      Q 218 8 218 18
                      V 44
                      Q 218 52 226 52
                      H 262
                      Q 272 52 272 62
                      V 96
                      Q 272 106 262 106
                      H 240
                      Q 232 106 232 114
                      V 140
                      Q 232 150 222 150
                      H 58
                      Q 48 150 48 140
                      V 114
                      Q 48 106 40 106
                      H 18
                      Q 8 106 8 96
                      V 62
                      Q 8 52 18 52
                      H 54
                      Q 62 52 62 44
                      V 18
                      Q 62 8 72 8
                      Z
                    "
                    stroke="#000000"
                    strokeWidth="2.1"
                    strokeDasharray="1.8 4.2"
                    strokeLinecap="round"
                  />
                </svg>

                <div
                  className="relative z-10 flex flex-col items-center text-center text-black"
                  style={{
                    fontFamily: "'Instrument Serif', Georgia, serif",
                    letterSpacing: '-0.02em',
                  }}
                >
                  <span
                    className="block font-normal"
                    style={{
                      fontSize: isCompact ? '31px' : isMobile ? '36px' : '41px',
                      lineHeight: 0.96,
                    }}
                  >
                    Listen to
                  </span>
                  <span
                    className="block italic font-normal"
                    style={{
                      fontSize: isCompact ? '32px' : isMobile ? '37px' : '42px',
                      lineHeight: 0.98,
                    }}
                  >
                    the songs I chose
                  </span>
                  <span
                    className="block font-normal"
                    style={{
                      fontSize: isCompact ? '31px' : isMobile ? '36px' : '41px',
                      lineHeight: 0.96,
                    }}
                  >
                    just for you
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center gap-3 pt-1 pb-2">
              {/* Top: Pixel Heart inside Stepped Dotted Heart Outline */}
              <div className="flex items-center justify-center">
                <PixelHeartHaloIcon />
              </div>

              {/* Middle: Mark your favourites. */}
              <div
                className="flex flex-col items-center text-center text-black"
                style={{
                  fontFamily: "'Instrument Serif', Georgia, serif",
                  letterSpacing: '-0.02em',
                }}
              >
                <span
                  className="block font-normal"
                  style={{
                    fontSize: isMobile ? '41px' : '47px',
                    lineHeight: 0.94,
                  }}
                >
                  Mark your
                </span>
                <span
                  className="block italic font-normal"
                  style={{
                    fontSize: isMobile ? '42px' : '48px',
                    lineHeight: 0.96,
                  }}
                >
                  favourites.
                </span>
              </div>
            </div>
          )}

          {/* Bottom 2-Step Progress Indicator + Don't Show Today Checklist */}
          <div
            className="relative z-10 flex flex-col items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
          >
            <span
              className="text-[11px] font-semibold italic uppercase tracking-[0.12em] text-black"
              style={{
                fontFamily:
                  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace',
              }}
            >
              STEP
            </span>
            <div className="flex items-center gap-2.5">
              {([1, 2] as const).map((n) => {
                const isActive = step === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      if (n === 2 && step === 2) {
                        finishOnboarding();
                      } else {
                        sound.playClick();
                        setStep(n);
                      }
                    }}
                    aria-label={`Step ${n} of 2`}
                    aria-current={isActive ? 'step' : undefined}
                    className={`flex h-[18px] w-[72px] items-center justify-center rounded-full border-[1.4px] border-black text-[11px] font-semibold transition-all duration-150 cursor-pointer ${
                      isActive
                        ? 'bg-black text-[#d7fa02]'
                        : 'bg-transparent text-transparent hover:bg-black/10'
                    }`}
                    style={{
                      fontFamily:
                        'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace',
                    }}
                  >
                    {isActive ? n : ''}
                  </button>
                );
              })}
            </div>

            <label className="mt-1 inline-flex items-center gap-2 px-2 py-0.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={dontShowToday}
                onChange={(e) => {
                  const checked = e.target.checked;
                  sound.playClick();
                  setDontShowToday(checked);
                  setOnboardingHiddenToday(checked);
                }}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex h-[14px] w-[14px] items-center justify-center rounded-[2px] border-[1.4px] border-black transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-black ${
                  dontShowToday ? 'bg-black text-[#d7fa02]' : 'bg-transparent text-transparent'
                }`}
              >
                <svg
                  viewBox="0 0 12 12"
                  className="h-2.5 w-2.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                >
                  <polyline points="2,6.5 4.8,9.2 10,3" />
                </svg>
              </span>
              <span
                className="text-[10px] font-semibold uppercase tracking-[0.12em] text-black"
                style={{
                  fontFamily:
                    'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace',
                }}
              >
                DON&apos;T SHOW TODAY
              </span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
