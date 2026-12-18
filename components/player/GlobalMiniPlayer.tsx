'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import * as globalAudio from '@/lib/globalAudio';
import { useGlobalAudio } from '@/lib/globalAudio';
import { sound } from '@/lib/audio';

const PIXEL_STACK = '"Merchant Copy", "Courier New", monospace';
const LIKES_KEY = 'liebe_liked_tracks';
const BOTTOM_GAP = 14;

function PlayIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 14" fill="currentColor" aria-hidden="true">
      <polygon points="1,0 12,7 1,14" />
    </svg>
  );
}

function PauseIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 14" fill="currentColor" aria-hidden="true">
      <rect x="1" y="1" width="3.5" height="12" />
      <rect x="7.5" y="1" width="3.5" height="12" />
    </svg>
  );
}

function PrevIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <rect x="0.5" y="0.5" width="2" height="11" />
      <polygon points="11.5,0.5 3,6 11.5,11.5" />
    </svg>
  );
}

function NextIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <polygon points="0.5,0.5 9,6 0.5,11.5" />
      <rect x="9.5" y="0.5" width="2" height="11" />
    </svg>
  );
}

function PixelHeart({ filled }: { filled: boolean }) {
  // 9x8 pixel heart
  const rows = ['.XX...XX.', 'XXXX.XXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'];
  return (
    <svg width="17" height="15" viewBox="0 0 9 8" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) =>
        row.split('').map((c, x) =>
          c === 'X' ? (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="1"
              height="1"
              fill={filled ? '#FF7FEC' : 'transparent'}
              stroke={filled ? 'none' : '#FF7FEC'}
              strokeWidth={filled ? 0 : 0.18}
            />
          ) : null
        )
      )}
    </svg>
  );
}

function readLikes(): string[] {
  try {
    const raw = localStorage.getItem(LIKES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function isFullPlayerRoute(pathname: string) {
  return /^\/daily\/[^/]+/.test(pathname);
}

export default function GlobalMiniPlayer() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const snap = useGlobalAudio();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [liked, setLiked] = useState(false);
  const [entered, setEntered] = useState(false);

  // Landing page ends the session: stop the music completely
  useEffect(() => {
    if (pathname === '/') globalAudio.stop();
  }, [pathname]);

  const np = snap.nowPlaying;
  const track = np ? np.tracks[np.index] : null;
  const visible =
    !!track &&
    snap.hasPlayed &&
    pathname !== '/' &&
    !isFullPlayerRoute(pathname) &&
    !pathname.startsWith('/dashboard');

  useEffect(() => {
    if (!visible) {
      setEntered(false);
      return;
    }
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, [visible]);

  useEffect(() => {
    if (track) setLiked(readLikes().includes(String(track.id)));
  }, [track]);

  // Tell canvases how much space to keep free at the bottom
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!visible || !el) {
      globalAudio.setMiniPlayerInset(0);
      return;
    }
    const update = () => globalAudio.setMiniPlayerInset(el.offsetHeight + BOTTOM_GAP + 10);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      ro.disconnect();
      globalAudio.setMiniPlayerInset(0);
    };
  }, [visible]);

  const toggleLike = useCallback(() => {
    if (!track) return;
    const id = String(track.id);
    const list = readLikes();
    const nextList = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
    try {
      localStorage.setItem(LIKES_KEY, JSON.stringify(nextList));
    } catch {
      /* storage unavailable */
    }
    setLiked(nextList.includes(id));
    if (nextList.includes(id)) sound.playChime([523.25, 659.25, 783.99]);
    else sound.playClick();
  }, [track]);

  if (!visible || !track || !np) return null;

  const openPlayer = () => {
    sound.playClick();
    router.push(np.returnPath || '/daily');
  };

  const iconBtn =
    'flex h-8 w-8 items-center justify-center text-white transition-colors duration-150 hover:text-[#FF7FEC] active:scale-90 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FF7FEC] rounded';

  return (
    <div
      ref={wrapRef}
      role="region"
      aria-label="Now playing"
      className={`fixed left-1/2 z-[70] w-[min(304px,calc(100vw-40px))] select-none transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none ${
        entered ? 'opacity-100' : 'opacity-0'
      }`}
      style={{
        bottom: `max(${BOTTOM_GAP}px, env(safe-area-inset-bottom))`,
        transform: `translateX(-50%) translateY(${entered ? 0 : 16}px)`,
        fontFamily: PIXEL_STACK,
      }}
    >
      {/* Now playing card */}
      <div className="flex items-center gap-3 rounded-[10px] border-[1.5px] border-[#FF7FEC] bg-black p-[5px] pr-3 shadow-[0_10px_30px_rgba(0,0,0,0.75)]">
        <button
          type="button"
          onClick={openPlayer}
          aria-label="Open full player"
          className="h-[52px] w-[52px] shrink-0 overflow-hidden rounded-[4px] bg-[#1a1420] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FF7FEC]"
        >
          {track.artworkUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={track.artworkUrl} alt="" className="h-full w-full object-cover" draggable={false} />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-[18px] text-[#FF7FEC]">♪</span>
          )}
        </button>

        <div className="min-w-0 flex-1 leading-[1.35]">
          <p className="truncate text-[13px] font-bold text-white">{track.name}</p>
          <p className="truncate text-[13px] font-bold text-white/90">{track.artist?.name}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            globalAudio.togglePlay();
          }}
          aria-label={snap.isPlaying ? 'Pause' : 'Play'}
          className={`${iconBtn} h-9 w-9 shrink-0`}
        >
          {snap.isPlaying ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
        </button>
      </div>

      {/* Bottom row: OPEN PLAYER, transport, like */}
      <div className="relative mt-1 flex items-center pl-2 pr-[58px]">
        <button
          type="button"
          onClick={openPlayer}
          className="flex h-8 items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.06em] text-white transition-colors duration-150 hover:text-[#FF7FEC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FF7FEC] rounded"
        >
          OPEN PLAYER <span aria-hidden="true">↗</span>
        </button>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              globalAudio.prev();
            }}
            aria-label="Previous track"
            className={iconBtn}
          >
            <PrevIcon />
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              globalAudio.togglePlay();
            }}
            aria-label={snap.isPlaying ? 'Pause' : 'Play'}
            className={iconBtn}
          >
            {snap.isPlaying ? <PauseIcon size={12} /> : <PlayIcon size={12} />}
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              globalAudio.next();
            }}
            aria-label="Next track"
            className={iconBtn}
          >
            <NextIcon />
          </button>
        </div>

        <button
          type="button"
          onClick={toggleLike}
          aria-pressed={liked}
          aria-label={liked ? 'Remove from my likes' : 'Add to my likes'}
          className="absolute right-2 -top-[13px] flex h-[34px] w-[38px] items-center justify-center rounded-[6px] border-[1.5px] border-[#FF7FEC] bg-black transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7FEC]"
        >
          <PixelHeart filled={liked} />
        </button>
      </div>
    </div>
  );
}
