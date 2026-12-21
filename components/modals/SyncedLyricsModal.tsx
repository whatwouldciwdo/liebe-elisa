'use client';

import React, { useEffect, useLayoutEffect, useRef, useMemo, useState, useCallback } from 'react';
import Link from 'next/link';
import { parseLRC, getActiveLyricIndex } from '@/lib/lyrics';
import { sound } from '@/lib/audio';

type MorphPhase = 'idle' | 'measuring' | 'expanded' | 'minimizing' | 'docked';

interface SyncedLyricsModalProps {
  isOpen: boolean;
  onClose: () => void;
  trackTitle: string;
  artistName: string;
  artworkUrl?: string;
  lyricsText?: string;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onSeek: (seconds: number) => void;
  onTogglePlay: () => void;
  anchorRef?: React.RefObject<HTMLDivElement | null>;
  onDockReveal?: () => void;
}

const MONO_STACK =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function PixelPlayIcon() {
  return (
    <svg width="12" height="14" viewBox="0 0 12 14" fill="currentColor" aria-hidden="true">
      <polygon points="1,0 12,7 1,14" />
    </svg>
  );
}

function PixelPauseIcon() {
  return (
    <svg width="12" height="14" viewBox="0 0 12 14" fill="currentColor" aria-hidden="true">
      <rect x="1" y="1" width="3.5" height="12" />
      <rect x="7.5" y="1" width="3.5" height="12" />
    </svg>
  );
}

function PixelRewindIcon() {
  return (
    <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" aria-hidden="true">
      <polygon points="8,0 1,6 8,12" />
      <polygon points="15,0 8,6 15,12" />
    </svg>
  );
}

function PixelForwardIcon() {
  return (
    <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" aria-hidden="true">
      <polygon points="1,0 8,6 1,12" />
      <polygon points="8,0 15,6 8,12" />
    </svg>
  );
}

function MinimizeIcon() {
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
      <polyline points="6 10 2 10 2 14" />
      <polyline points="10 6 14 6 14 2" />
      <line x1="2" y1="10" x2="6.5" y2="5.5" />
      <line x1="14" y1="6" x2="9.5" y2="10.5" />
    </svg>
  );
}

function PixelNoteIcon() {
  return (
    <svg
      width="24"
      height="26"
      viewBox="0 0 12 13"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="4" y="1" width="7" height="2" />
      <rect x="4" y="3" width="1.5" height="7" />
      <rect x="9.5" y="3" width="1.5" height="6" />
      <rect x="1" y="9" width="4.5" height="3" />
      <rect x="6.5" y="8" width="4.5" height="3" />
    </svg>
  );
}

function SpinningCdDisc({
  artworkUrl,
  trackTitle,
  isPlaying,
  sizeClass,
  pxSize,
}: {
  artworkUrl?: string;
  trackTitle: string;
  isPlaying: boolean;
  sizeClass: string;
  pxSize: number;
}) {
  return (
    <div
      className={`relative shrink-0 rounded-full overflow-hidden border border-white/35 ${sizeClass} animate-cd-spin ${
        isPlaying ? '' : 'animate-cd-spin-paused'
      }`}
      style={{
        background:
          'conic-gradient(from 30deg, #5c5c66, #7a7a85, #5d7874, #846a82, #4d4d56, #74747e, #647c70, #5c5c66)',
      }}
    >
      {artworkUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={artworkUrl}
          alt={`${trackTitle || 'Track'} cover disc`}
          width={pxSize}
          height={pxSize}
          className="h-full w-full object-cover"
        />
      ) : null}

      {/* Glossy disc sheen */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 45%, rgba(255,127,236,0.08) 75%, rgba(255,255,255,0.14) 100%)',
        }}
      />

      {/* Realistic translucent acrylic CD center hub & spindle hole (reused from player canvas) */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="flex h-[30%] w-[30%] items-center justify-center rounded-full border border-white/50 bg-neutral-400/25">
          <div className="flex h-[68%] w-[68%] items-center justify-center rounded-full border border-white/25 bg-black/55">
            <div className="h-[52%] w-[52%] rounded-full border border-white/40 bg-[#0a090c]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SyncedLyricsModal({
  isOpen,
  onClose,
  trackTitle,
  artistName,
  artworkUrl,
  lyricsText,
  currentTime,
  duration,
  isPlaying,
  onSeek,
  onTogglePlay,
  anchorRef,
  onDockReveal,
}: SyncedLyricsModalProps) {
  const modalCardRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const scrollAnimRef = useRef<number | null>(null);
  const hasCenteredOnOpenRef = useRef(false);
  const onDockRevealRef = useRef(onDockReveal);
  onDockRevealRef.current = onDockReveal;

  const [shouldRender, setShouldRender] = useState(isOpen);
  const [morphPhase, setMorphPhase] = useState<MorphPhase>(isOpen ? 'measuring' : 'idle');
  const [dockTransform, setDockTransform] = useState<string>(
    'translate3d(0px, 140px, 0px) scale(0.65, 0.16)'
  );

  const { isSynced, lines } = useMemo(() => {
    return parseLRC(lyricsText || '');
  }, [lyricsText]);

  const activeIndex = useMemo(() => {
    if (!isSynced) return -1;
    return getActiveLyricIndex(lines, currentTime);
  }, [isSynced, lines, currentTime]);

  const computeAnchorTransform = useCallback((): string => {
    const anchorEl = anchorRef?.current;
    const modalEl = modalCardRef.current;
    if (!anchorEl || !modalEl) {
      return 'translate3d(0px, 140px, 0px) scale(0.65, 0.16)';
    }
    const a = anchorEl.getBoundingClientRect();
    const m = modalEl.getBoundingClientRect();
    if (a.width <= 0 || a.height <= 0 || m.width <= 0 || m.height <= 0) {
      return 'translate3d(0px, 140px, 0px) scale(0.65, 0.16)';
    }
    const dx = a.left + a.width / 2 - (m.left + m.width / 2);
    const dy = a.top + a.height / 2 - (m.top + m.height / 2);
    const sx = Math.max(0.18, Math.min(1, a.width / m.width));
    const sy = Math.max(0.07, Math.min(1, a.height / m.height));
    return `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
  }, [anchorRef]);

  // Step 1: Kick off expand or minimize cleanly (never touches audio!)
  useEffect(() => {
    if (isOpen) {
      hasCenteredOnOpenRef.current = false;
      setShouldRender(true);
      setMorphPhase('measuring');
      return;
    }

    if (!shouldRender) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onDockRevealRef.current?.();
      setMorphPhase('idle');
      setShouldRender(false);
      return;
    }

    // Measure live unscaled rect -> fly & shrink directly into the Mini Lyrics card!
    const targetTransform = computeAnchorTransform();
    setDockTransform(targetTransform);
    setMorphPhase('minimizing');

    // Reveal live Mini Lyrics right as the shrinking booklet lands on top of it
    const tReveal = window.setTimeout(() => {
      onDockRevealRef.current?.();
      setMorphPhase('docked');
    }, 470);

    const tDone = window.setTimeout(() => {
      setShouldRender(false);
      setMorphPhase('idle');
    }, 670);

    return () => {
      window.clearTimeout(tReveal);
      window.clearTimeout(tDone);
    };
  }, [isOpen, shouldRender, computeAnchorTransform]);

  // Step 2: Synchronously place newly mounted card inside Mini Lyrics box before paint, then expand smoothly
  useLayoutEffect(() => {
    if (!shouldRender || morphPhase !== 'measuring') return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setMorphPhase('expanded');
      return;
    }

    const modalEl = modalCardRef.current;
    if (!modalEl) {
      setMorphPhase('expanded');
      return;
    }

    const startTransform = computeAnchorTransform();
    setDockTransform(startTransform);
    modalEl.style.transition = 'none';
    modalEl.style.transform = startTransform;
    // Flush layout before browser paints Frame 1 inside the Mini Lyrics rectangle
    void modalEl.offsetHeight;

    const raf1 = requestAnimationFrame(() => {
      setMorphPhase('expanded');
    });

    return () => {
      cancelAnimationFrame(raf1);
    };
  }, [shouldRender, morphPhase, computeAnchorTransform]);

  // Move keyboard focus into the dialog when opened
  useEffect(() => {
    if (isOpen && morphPhase === 'expanded') {
      const t = window.setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(t);
    }
  }, [isOpen, morphPhase]);

  // Smooth rAF ease-out glide to keep the active lyric centered (zero jarring reflow jumps)
  useEffect(() => {
    const cancelScroll = () => {
      if (scrollAnimRef.current !== null) {
        cancelAnimationFrame(scrollAnimRef.current);
        scrollAnimRef.current = null;
      }
    };

    if (!shouldRender || !isOpen || activeIndex < 0 || !activeLineRef.current || !scrollRef.current) {
      return cancelScroll;
    }

    const container = scrollRef.current;
    const targetEl = activeLineRef.current;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFirstSync = !hasCenteredOnOpenRef.current;
    hasCenteredOnOpenRef.current = true;

    // offsetTop / offsetHeight stay accurate even while the modal is mid-FLIP scale
    let offsetY = 0;
    let node: HTMLElement | null = targetEl;
    while (node && node !== container) {
      offsetY += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    const rawTargetTop = offsetY - container.clientHeight / 2 + targetEl.offsetHeight / 2;
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    const targetScrollTop = Math.max(0, Math.min(maxScroll, rawTargetTop));

    if (prefersReduced || isFirstSync) {
      cancelScroll();
      container.scrollTop = targetScrollTop;
      return;
    }

    const startScrollTop = container.scrollTop;
    const delta = targetScrollTop - startScrollTop;
    if (Math.abs(delta) < 1) return;

    cancelScroll();
    const durationMs = 680;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth ease-out-quart glide (Apple Music style)
      const eased = 1 - Math.pow(1 - t, 4);
      container.scrollTop = startScrollTop + delta * eased;
      if (t < 1) {
        scrollAnimRef.current = requestAnimationFrame(step);
      } else {
        scrollAnimRef.current = null;
      }
    };

    scrollAnimRef.current = requestAnimationFrame(step);

    // Cancel auto-glide immediately if the user manually scrolls or drags
    const onUserScroll = () => cancelScroll();
    container.addEventListener('wheel', onUserScroll, { passive: true });
    container.addEventListener('touchstart', onUserScroll, { passive: true });
    container.addEventListener('pointerdown', onUserScroll, { passive: true });

    return () => {
      cancelScroll();
      container.removeEventListener('wheel', onUserScroll);
      container.removeEventListener('touchstart', onUserScroll);
      container.removeEventListener('pointerdown', onUserScroll);
    };
  }, [activeIndex, isOpen, shouldRender]);

  // Keyboard navigation while dialog is open (captures before player canvas)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        sound.playClick();
        onClose();
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'A') return;

      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        e.stopPropagation();
        sound.playClick();
        onTogglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        sound.playClick();
        onSeek(Math.max(0, currentTime - 5));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        sound.playClick();
        onSeek(duration > 0 ? Math.min(duration, currentTime + 5) : currentTime + 5);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose, onTogglePlay, onSeek, currentTime, duration]);

  if (!shouldRender) return null;

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const clampedTime = safeDuration > 0 ? Math.min(safeDuration, Math.max(0, currentTime)) : 0;
  const progressPercent = safeDuration > 0 ? (clampedTime / safeDuration) * 100 : 0;

  const renderTransportControls = (compact: boolean) => (
    <div className={compact ? 'space-y-3' : 'space-y-3.5'}>
      {/* Accessible Native Range Scrubber */}
      <div className="space-y-1.5">
        <div className="relative flex h-6 items-center">
          <div className="pointer-events-none h-[6px] w-full rounded-full border border-[#FF7FEC]/60 bg-black overflow-hidden">
            <div
              className="h-full rounded-full bg-[#FF7FEC]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={safeDuration > 0 ? safeDuration : 1}
            step={0.25}
            value={clampedTime}
            disabled={safeDuration <= 0}
            aria-label="Seek track position"
            onChange={(e) => {
              const nextSec = parseFloat(e.target.value);
              if (Number.isFinite(nextSec) && safeDuration > 0) {
                onSeek(nextSec);
              }
            }}
            className={`lyrics-range absolute inset-0 h-full w-full ${
              safeDuration > 0 ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
            }`}
          />
        </div>
        <div
          className="flex items-center justify-between text-[11px] tabular-nums text-[#a69ba4]"
          style={{ fontFamily: MONO_STACK }}
        >
          <span>{formatSeconds(clampedTime)}</span>
          <span>{formatSeconds(safeDuration)}</span>
        </div>
      </div>

      {/* Rounded Retro Player Transport Controls */}
      <div className="flex items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onSeek(Math.max(0, clampedTime - 5));
          }}
          disabled={safeDuration <= 0}
          aria-label="Rewind 5 seconds"
          title="Rewind 5s"
          className="flex h-11 min-w-[54px] items-center justify-center gap-1 rounded-xl border border-[#FF7FEC] bg-black px-3 text-[#FF7FEC] transition-colors duration-150 hover:bg-[#FF7FEC] hover:text-black active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC]"
          style={{ fontFamily: MONO_STACK }}
        >
          <PixelRewindIcon />
          <span className="text-[11px] font-semibold">5s</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onTogglePlay();
          }}
          aria-label={isPlaying ? 'Pause track' : 'Play track'}
          className="flex h-11 flex-1 max-w-[148px] items-center justify-center gap-2 rounded-full border border-[#FF7FEC] bg-[#FF7FEC] px-4 text-xs font-semibold uppercase tracking-[0.12em] text-black transition-colors duration-150 hover:bg-white hover:border-white active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC]"
          style={{ fontFamily: MONO_STACK }}
        >
          {isPlaying ? <PixelPauseIcon /> : <PixelPlayIcon />}
          <span>{isPlaying ? 'PAUSE' : 'PLAY'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onSeek(safeDuration > 0 ? Math.min(safeDuration, clampedTime + 5) : clampedTime + 5);
          }}
          disabled={safeDuration <= 0}
          aria-label="Forward 5 seconds"
          title="Forward 5s"
          className="flex h-11 min-w-[54px] items-center justify-center gap-1 rounded-xl border border-[#FF7FEC] bg-black px-3 text-[#FF7FEC] transition-colors duration-150 hover:bg-[#FF7FEC] hover:text-black active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC]"
          style={{ fontFamily: MONO_STACK }}
        >
          <span className="text-[11px] font-semibold">5s</span>
          <PixelForwardIcon />
        </button>
      </div>
    </div>
  );

  const isBackdropVisible = morphPhase === 'expanded';
  const isContentVisible = morphPhase === 'expanded';
  const isDockedFade = morphPhase === 'docked';
  const cardTransform =
    morphPhase === 'expanded'
      ? 'translate3d(0px, 0px, 0px) scale(1, 1)'
      : morphPhase === 'minimizing' || morphPhase === 'docked'
        ? dockTransform
        : 'none';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 select-none transition-all duration-500 ease-out motion-reduce:transition-none ${
        isBackdropVisible
          ? 'bg-black/80 backdrop-blur-sm pointer-events-auto'
          : 'bg-black/0 backdrop-blur-none pointer-events-none'
      }`}
      onClick={() => {
        sound.playClick();
        onClose();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lyrics-modal-title"
    >
      {/* CD Liner-Note Booklet Container (FLIP-morphs directly from & back into Mini Lyrics!) */}
      <div
        ref={modalCardRef}
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-[92dvh] sm:h-[86dvh] sm:max-h-[700px] w-full max-w-[840px] flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#FF7FEC] bg-[#0a090c] text-white shadow-[0_24px_70px_rgba(0,0,0,0.9)] will-change-transform motion-reduce:transition-none"
        style={{
          transformOrigin: 'center center',
          transform: cardTransform,
          opacity: isDockedFade ? 0 : 1,
          transition:
            morphPhase === 'measuring'
              ? 'none'
              : morphPhase === 'expanded'
                ? 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease-out'
                : 'transform 580ms cubic-bezier(0.28, 0.04, 0.16, 1), opacity 190ms ease-out',
        }}
      >
        <div
          className={`flex min-h-0 flex-1 flex-col transition-opacity motion-reduce:transition-none ${
            isContentVisible
              ? 'opacity-100 duration-300 delay-200'
              : 'opacity-0 duration-180 delay-0'
          }`}
        >
        <span id="lyrics-modal-title" className="sr-only">
          {trackTitle ? `${trackTitle} lyrics booklet` : 'Lyrics booklet'}
        </span>
        {/* Top Booklet Catalog Bar */}
        <div
          className="flex shrink-0 items-center justify-between border-b border-[#FF7FEC]/45 bg-black px-4 py-2 sm:px-5"
          style={{ fontFamily: MONO_STACK }}
        >
          <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.14em]">
            <span className="text-[#FF7FEC]">#031</span>
            <span className="text-[#a69ba4]" aria-hidden="true">/</span>
            <span className="text-white">LYRICS BOOKLET</span>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label="Minimize lyrics booklet"
            title="Minimize lyrics"
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#FF7FEC]/60 px-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FF7FEC] transition-colors duration-150 hover:bg-[#FF7FEC] hover:text-black cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC]"
          >
            <MinimizeIcon />
            <span>MINIMIZE</span>
          </button>
        </div>

        {/* Mobile & Narrow Tablet Track Header (Collapses away on md+ where Left Sleeve takes over) */}
        <div className="flex shrink-0 items-center gap-3.5 border-b border-[#FF7FEC]/35 bg-[#0e0c11] px-4 py-3 md:hidden">
          <SpinningCdDisc
            artworkUrl={artworkUrl}
            trackTitle={trackTitle}
            isPlaying={isPlaying}
            sizeClass="h-[52px] w-[52px]"
            pxSize={52}
          />
          <div className="min-w-0 flex-1">
            <h2
              className="truncate text-[24px] leading-[1.08] font-normal text-white"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {trackTitle || 'Untitled Track'}
            </h2>
            <p
              className="mt-0.5 truncate text-xs font-medium text-[#FF7FEC]"
              style={{ fontFamily: MONO_STACK }}
            >
              {artistName || 'Unknown Artist'}
            </p>
          </div>
        </div>

        {/* Main Responsive Spread: 1 Column on Mobile/Tablet, 2-Zone CD Booklet on Desktop (md+) */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Desktop Left CD Sleeve Column */}
          <aside className="hidden md:flex md:w-[280px] shrink-0 flex-col justify-between border-r border-[#FF7FEC]/35 bg-[#0e0c11] p-6">
            <div className="flex flex-col items-center text-center">
              <div className="mt-2">
                <SpinningCdDisc
                  artworkUrl={artworkUrl}
                  trackTitle={trackTitle}
                  isPlaying={isPlaying}
                  sizeClass="h-[156px] w-[156px]"
                  pxSize={156}
                />
              </div>

              <h2
                className="mt-5 w-full break-words text-[32px] leading-[1.04] font-normal text-white"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
              >
                {trackTitle || 'Untitled Track'}
              </h2>
              <p
                className="mt-1.5 w-full truncate text-[13px] font-medium text-[#FF7FEC]"
                style={{ fontFamily: MONO_STACK }}
              >
                {artistName || 'Unknown Artist'}
              </p>

              {lines.length > 0 && (
                <p
                  className="mt-3 text-[11px] uppercase tracking-[0.12em] text-[#a69ba4]"
                  style={{ fontFamily: MONO_STACK }}
                >
                  {isSynced ? 'Tap any line to jump' : `${lines.length} lyric lines`}
                </p>
              )}
            </div>

            <div className="pt-5 border-t border-[#FF7FEC]/25">
              {renderTransportControls(false)}
            </div>
          </aside>

          {/* Right / Main Editorial Lyric Sheet */}
          <div className="relative flex min-h-0 flex-1 flex-col bg-[#0a090c]">
            {/* Subtle top & bottom fade edges for editorial scroll depth */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-8 bg-gradient-to-b from-[#0a090c] to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-10 bg-gradient-to-t from-[#0a090c] to-transparent" />

            <div
              ref={scrollRef}
              className="relative flex-1 overflow-y-auto px-5 py-7 sm:px-7 md:px-9 md:py-10"
            >
              {lines.length === 0 ? (
                /* Empty State reusing the stepped dotted outline motif from PlaylistOnboardingCard */
                <div className="flex h-full min-h-[280px] flex-col items-center justify-center py-6 text-center">
                  <div className="relative flex w-full max-w-[330px] flex-col items-center px-6 py-8">
                    <svg
                      viewBox="0 0 320 200"
                      fill="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="
                          M 56 8
                          H 264
                          Q 274 8 274 18
                          V 40
                          Q 274 48 282 48
                          H 302
                          Q 312 48 312 58
                          V 142
                          Q 312 152 302 152
                          H 282
                          Q 274 152 274 160
                          V 182
                          Q 274 192 264 192
                          H 56
                          Q 46 192 46 182
                          V 160
                          Q 46 152 38 152
                          H 18
                          Q 8 152 8 142
                          V 58
                          Q 8 48 18 48
                          H 38
                          Q 46 48 46 40
                          V 18
                          Q 46 8 56 8
                          Z
                        "
                        stroke="#FF7FEC"
                        strokeOpacity="0.6"
                        strokeWidth="1.8"
                        strokeDasharray="2 4.5"
                        strokeLinecap="round"
                      />
                    </svg>

                    <div className="relative z-10 text-[#FF7FEC]">
                      <PixelNoteIcon />
                    </div>
                    <h3
                      className="relative z-10 mt-3 text-[34px] leading-[1.02] font-normal text-white"
                      style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                    >
                      No lyrics <span className="italic text-[#FF7FEC]">yet.</span>
                    </h3>
                    <p
                      className="relative z-10 mt-2.5 max-w-[240px] text-xs leading-relaxed text-[#b8aeb6]"
                      style={{ fontFamily: MONO_STACK }}
                    >
                      Lyrics have not been added for this track yet.
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                    <Link
                      href="/dashboard"
                      onClick={() => {
                        sound.playClick();
                        onClose();
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#FF7FEC] bg-[#FF7FEC] px-4 text-xs font-semibold uppercase tracking-[0.1em] text-black transition-colors duration-150 hover:bg-white hover:border-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC]"
                      style={{ fontFamily: MONO_STACK }}
                    >
                      Add Lyrics in Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        onClose();
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#FF7FEC]/70 bg-black px-4 text-xs font-semibold uppercase tracking-[0.1em] text-[#FF7FEC] transition-colors duration-150 hover:bg-[#FF7FEC] hover:text-black cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC]"
                      style={{ fontFamily: MONO_STACK }}
                    >
                      Back to Player
                    </button>
                  </div>
                </div>
              ) : isSynced ? (
                <div className="space-y-2.5 pb-32 pt-16 sm:pb-36 sm:pt-20">
                  {lines.map((line, idx) => {
                    const isActive = idx === activeIndex;
                    const isPast = activeIndex !== -1 && idx < activeIndex;
                    const isNear = activeIndex !== -1 && Math.abs(idx - activeIndex) === 1;
                    return (
                      <button
                        key={`${idx}-${line.time}`}
                        ref={isActive ? activeLineRef : null}
                        type="button"
                        onClick={() => {
                          if (line.time >= 0) {
                            sound.playClick();
                            onSeek(line.time);
                          }
                        }}
                        aria-current={isActive ? 'true' : undefined}
                        className={`lyric-row flex w-full items-baseline gap-3.5 rounded-lg py-2.5 pl-3.5 pr-8 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC] ${
                          isActive ? 'is-active' : ''
                        }`}
                      >
                        <span
                          className="lyric-time w-10 shrink-0 text-[11px] tabular-nums"
                          style={{ fontFamily: MONO_STACK }}
                        >
                          {formatSeconds(line.time)}
                        </span>
                        <span
                          className={`lyric-text break-words text-[clamp(1.36rem,2.2vw,1.62rem)] leading-[1.28] ${
                            isPast ? 'is-past' : ''
                          } ${isNear ? 'is-near' : ''}`}
                          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                        >
                          {line.text || '♪ ♪ ♪'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3.5 pb-12 pt-3">
                  {lines.map((line, idx) => (
                    <p
                      key={idx}
                      className="break-words text-[clamp(1.3rem,2.2vw,1.62rem)] leading-[1.3] text-[#e6dce5]"
                      style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                    >
                      {line.text}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile & Narrow Tablet Bottom Transport Bar */}
        <div
          className="shrink-0 border-t border-[#FF7FEC]/50 bg-black px-4 pt-3.5 md:hidden"
          style={{ paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
        >
          {renderTransportControls(true)}
        </div>
        </div>
      </div>
    </div>
  );
}
