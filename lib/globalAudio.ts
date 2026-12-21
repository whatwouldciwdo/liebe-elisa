import { useSyncExternalStore } from 'react';
import type { TrackData } from './playlistPlayerRenderer';

/**
 * One shared <audio> element for the whole app. It lives at module scope, so it keeps
 * playing across client-side navigation (playlist -> /daily -> /player) and is only
 * stopped explicitly (e.g. when returning to the landing page).
 */

export interface NowPlaying {
  playlistId: string;
  tracks: TrackData[];
  index: number;
  /** Route to reopen the full player for this queue, e.g. /daily/031 */
  returnPath: string;
}

export interface GlobalAudioSnapshot {
  nowPlaying: NowPlaying | null;
  isPlaying: boolean;
  /** True once the user has actually started playback since the last stop(). */
  hasPlayed: boolean;
  currentTime: number;
  duration: number;
}

const EMPTY: GlobalAudioSnapshot = {
  nowPlaying: null,
  isPlaying: false,
  hasPlayed: false,
  currentTime: 0,
  duration: 0,
};

let audio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let snapshot: GlobalAudioSnapshot = EMPTY;
let endedOverride: (() => void) | null = null;
let prevOverride: (() => void) | null = null;
let nextOverride: (() => void) | null = null;
let mediaSessionBound = false;
let miniPlayerInset = 0;
const listeners = new Set<() => void>();

function toAbsoluteUrl(url: string): string {
  try {
    return new URL(url, window.location.origin).href;
  } catch {
    return url;
  }
}

function guessArtworkMime(url: string): string | undefined {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.gif')) return 'image/gif';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  return undefined;
}

function syncMediaMetadata(track: TrackData | null) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    if (!track) {
      navigator.mediaSession.metadata = null;
      return;
    }
    const artwork: MediaImage[] = [];
    if (track.artworkUrl) {
      const src = toAbsoluteUrl(track.artworkUrl);
      const type = guessArtworkMime(src);
      artwork.push(type ? { src, sizes: '512x512', type } : { src, sizes: '512x512' });
    }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.name || 'Untitled',
      artist: track.artist?.name || '#031',
      album: track.album || '#031 Playlist',
      artwork,
    });
  } catch {
    // Ignore on browsers with partial MediaMetadata support
  }
}

function syncMediaPlaybackState(state: MediaSessionPlaybackState) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = state;
  } catch {
    // Ignore
  }
}

function syncMediaPositionState() {
  if (
    typeof navigator === 'undefined' ||
    !('mediaSession' in navigator) ||
    typeof navigator.mediaSession.setPositionState !== 'function' ||
    !audio
  ) {
    return;
  }
  const dur = audio.duration;
  if (!Number.isFinite(dur) || dur <= 0) return;
  const pos = Math.min(dur, Math.max(0, audio.currentTime || 0));
  try {
    navigator.mediaSession.setPositionState({
      duration: dur,
      playbackRate: audio.playbackRate || 1,
      position: pos,
    });
  } catch {
    // Ignore invalid range errors during track switches
  }
}

function bindMediaSessionHandlers() {
  if (mediaSessionBound || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return;
  }
  mediaSessionBound = true;

  const setHandler = (
    action: MediaSessionAction,
    handler: MediaSessionActionHandler | null
  ) => {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      // Unsupported action in this browser
    }
  };

  setHandler('play', () => play());
  setHandler('pause', () => pause());
  setHandler('stop', () => stop());
  setHandler('previoustrack', () => {
    if (prevOverride) prevOverride();
    else prev();
  });
  setHandler('nexttrack', () => {
    if (nextOverride) nextOverride();
    else next();
  });
  setHandler('seekto', (details) => {
    if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) {
      if (details.fastSeek && audio && 'fastSeek' in audio) {
        audio.fastSeek(details.seekTime);
      } else {
        seek(details.seekTime);
      }
      syncMediaPositionState();
    }
  });
  setHandler('seekbackward', (details) => {
    if (!audio) return;
    seek(Math.max(0, audio.currentTime - (details.seekOffset || 10)));
  });
  setHandler('seekforward', (details) => {
    if (!audio) return;
    const target = audio.currentTime + (details.seekOffset || 10);
    const maxDur = Number.isFinite(audio.duration) ? audio.duration : target;
    seek(Math.min(maxDur, target));
  });
}

function emit(patch: Partial<GlobalAudioSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((l) => l());
}

function ensureAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (audio) return audio;

  const a = new Audio();
  a.preload = 'auto';
  bindMediaSessionHandlers();
  a.addEventListener('play', () => {
    emit({ isPlaying: true, hasPlayed: true });
    syncMediaMetadata(getCurrentTrack());
    syncMediaPlaybackState('playing');
    syncMediaPositionState();
  });
  a.addEventListener('pause', () => {
    emit({ isPlaying: false });
    if (snapshot.hasPlayed) {
      syncMediaPlaybackState('paused');
      syncMediaPositionState();
    }
  });
  a.addEventListener('timeupdate', () => emit({ currentTime: a.currentTime }));
  a.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(a.duration)) {
      emit({ duration: a.duration });
      if (snapshot.hasPlayed) syncMediaPositionState();
    }
  });
  a.addEventListener('durationchange', () => {
    if (Number.isFinite(a.duration)) {
      emit({ duration: a.duration });
      if (snapshot.hasPlayed) syncMediaPositionState();
    }
  });
  a.addEventListener('ended', () => {
    if (endedOverride) {
      endedOverride();
    } else {
      next();
    }
  });
  audio = a;
  return a;
}

export function getCurrentTrack(): TrackData | null {
  const np = snapshot.nowPlaying;
  return np ? np.tracks[np.index] || null : null;
}

/** Load a track into the shared audio element (optionally start it). */
export function loadTrack(np: NowPlaying, autoplay: boolean) {
  const a = ensureAudio();
  const track = np.tracks[np.index];
  if (!a || !track?.audioUrl) return;

  if (currentUrl !== track.audioUrl) {
    currentUrl = track.audioUrl;
    a.src = track.audioUrl;
    a.load();
    emit({ nowPlaying: np, currentTime: 0, duration: track.duration || 0 });
    if (autoplay || snapshot.hasPlayed) {
      syncMediaMetadata(track);
    }
  } else {
    emit({ nowPlaying: np });
    if (autoplay || snapshot.hasPlayed) {
      syncMediaMetadata(track);
    }
  }

  if (autoplay) {
    a.play().catch((e) => console.warn('Audio play blocked:', e));
  }
}

/** Update queue context (playlist / index) without touching playback. */
export function updateQueue(np: NowPlaying) {
  emit({ nowPlaying: np });
}

export function play() {
  const a = ensureAudio();
  if (a && currentUrl) a.play().catch((e) => console.warn('Audio play blocked:', e));
}

export function pause() {
  audio?.pause();
}

export function togglePlay() {
  const a = ensureAudio();
  if (!a || !currentUrl) return;
  if (a.paused) play();
  else a.pause();
}

export function seek(time: number) {
  if (!audio || !currentUrl) return;
  audio.currentTime = Math.max(0, time);
  emit({ currentTime: audio.currentTime });
  if (snapshot.hasPlayed) syncMediaPositionState();
}

function stepPlayable(np: NowPlaying, dir: 1 | -1): number {
  const n = np.tracks.length;
  for (let step = 1; step <= n; step++) {
    const idx = (((np.index + dir * step) % n) + n) % n;
    if (np.tracks[idx]?.audioUrl) return idx;
  }
  return -1;
}

export function next() {
  const np = snapshot.nowPlaying;
  if (!np || np.tracks.length === 0) return;
  const idx = stepPlayable(np, 1);
  if (idx < 0) return;
  loadTrack({ ...np, index: idx }, true);
}

export function prev() {
  const np = snapshot.nowPlaying;
  if (!np || np.tracks.length === 0) return;
  if (audio && audio.currentTime > 3) {
    seek(0);
    return;
  }
  const idx = stepPlayable(np, -1);
  if (idx < 0) return;
  loadTrack({ ...np, index: idx }, true);
}

export function stop() {
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  currentUrl = null;
  syncMediaMetadata(null);
  syncMediaPlaybackState('none');
  emit({ ...EMPTY });
}

/** The full playlist player takes over "ended" so its carousel can follow along. */
export function setEndedHandler(fn: (() => void) | null) {
  endedOverride = fn;
}

/** Let the full playlist player keep its CD carousel synced on OS lock-screen prev/next. */
export function setTrackNavHandlers(
  onPrev: (() => void) | null,
  onNext: (() => void) | null
) {
  prevOverride = onPrev;
  nextOverride = onNext;
}

/** Height (px) the mobile mini player occupies at the bottom, so canvases can lift their footers. */
export function setMiniPlayerInset(px: number) {
  miniPlayerInset = Math.max(0, px);
}

export function getMiniPlayerInset() {
  return miniPlayerInset;
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot() {
  return snapshot;
}

function getServerSnapshot() {
  return EMPTY;
}

export function useGlobalAudio(): GlobalAudioSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
