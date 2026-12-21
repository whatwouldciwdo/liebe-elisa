'use client';

import React, { useState, useEffect, useMemo, use } from 'react';
import dynamic from 'next/dynamic';
import { notFound, useRouter } from 'next/navigation';
import dailyPlaylistsData from '@/public/data/dailyPlaylists.json';
import { PlaylistData, TrackData, DAILY_LETTER_MAP } from '@/lib/playlistPlayerRenderer';
import { fetchSongs } from '@/lib/supabase';
import HowToDefyModal from '@/components/modals/HowToDefyModal';
import MyLikesDrawer from '@/components/modals/MyLikesDrawer';
import LetterSelectorModal from '@/components/modals/LetterSelectorModal';
import InfoModal from '@/components/modals/InfoModal';
import DiscLoader from '@/components/ui/DiscLoader';

// Load PlaylistPlayerCanvas client-side only (WebGL requires window/document)
const PlaylistPlayerCanvas = dynamic(
  () => import('@/components/canvas/PlaylistPlayerCanvas'),
  {
    ssr: false,
    loading: () => <DiscLoader lead="Spinning the" accent="disc." label="LOADING PLAYLIST" />,
  }
);

interface DailyPlaylistPageProps {
  params: Promise<{ letter: string }>;
}

export default function DailyPlaylistPage({ params }: DailyPlaylistPageProps) {
  const router = useRouter();
  const { letter } = use(params);
  const normalizedKey = decodeURIComponent(letter).toUpperCase();

  // Find playlist matching key
  const allPlaylists = dailyPlaylistsData as Record<string, any>;
  
  // Resolve key and aliases (e.g. '031', '31', '23' -> '123')
  let targetKey = normalizedKey;
  if (targetKey === '031' || targetKey === '31' || targetKey === '23') {
    targetKey = '123';
  } else if (!allPlaylists[targetKey]) {
    const num = parseInt(targetKey, 10);
    if (!isNaN(num)) {
      const match = Object.entries(DAILY_LETTER_MAP).find(([, day]) => day === num);
      if (match) {
        targetKey = match[0];
      }
    }
  }

  const rawPlaylist = allPlaylists[targetKey] || allPlaylists['123'] || allPlaylists['T'];

  if (!rawPlaylist) {
    notFound();
  }

  // Remember the active playlist letter so returning to /daily auto-scrolls back to it
  useEffect(() => {
    try {
      const displayLetter = targetKey === '123' ? '031' : targetKey;
      sessionStorage.setItem('liebe_last_daily_letter', displayLetter);
    } catch {
      // Ignore storage restrictions
    }
  }, [targetKey]);

  // Supabase dynamic songs state
  const [supabaseTracks, setSupabaseTracks] = useState<TrackData[]>([]);
  const [globalSupabaseTracks, setGlobalSupabaseTracks] = useState<TrackData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadTracks() {
      setIsLoading(true);
      try {
        const resAll = await fetchSongs('ALL');
        if (!isMounted) return;

        if (resAll.data && Array.isArray(resAll.data)) {
          const allMapped: TrackData[] = resAll.data.map((s) => ({
            id: s.id,
            name: s.title,
            artist: { id: s.id, name: s.artist },
            album: s.album || '',
            year: s.year || '',
            duration: s.duration || 0,
            artworkUrl: s.artwork_url || '',
            audioUrl: s.audio_url,
            lyrics: s.lyrics || '',
            links: s.links ? Object.entries(s.links).map(([k, v]) => ({ id: k, url: v })) : [],
          }));
          setGlobalSupabaseTracks(allMapped);

          // Filter tracks for this specific letter
          const letterTracks = allMapped.filter(
            (t, idx) => resAll.data[idx]?.playlist_key?.toUpperCase() === targetKey
          );
          setSupabaseTracks(letterTracks);
        }
      } catch (err) {
        console.warn('Error loading Supabase tracks:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadTracks();
    return () => {
      isMounted = false;
    };
  }, [targetKey]);

  // Combine Supabase tracks with any existing local tracks
  const combinedTracks = useMemo(() => {
    if (supabaseTracks.length > 0) {
      return supabaseTracks;
    }
    return rawPlaylist.tracks || [];
  }, [supabaseTracks, rawPlaylist.tracks]);

  const playlist: PlaylistData = useMemo(() => ({
    id: rawPlaylist.id || `liebe031-${targetKey.toLowerCase()}`,
    name: rawPlaylist.name || targetKey,
    type: rawPlaylist.type || 'AZ',
    tracks: combinedTracks,
  }), [rawPlaylist, targetKey, combinedTracks]);

  // Build global tracks map across all playlists so tracks from any letter are preserved
  const allGlobalTracksMap = useMemo(() => {
    const map = new Map<string, TrackData>();
    // First include all Supabase tracks
    globalSupabaseTracks.forEach((t) => {
      if (t && t.id) {
        map.set(String(t.id), t);
      }
    });
    // Then include any static tracks
    Object.values(allPlaylists).forEach((p: any) => {
      if (Array.isArray(p?.tracks)) {
        p.tracks.forEach((t: TrackData) => {
          if (t && t.id && !map.has(String(t.id))) {
            map.set(String(t.id), t);
          }
        });
      }
    });
    return map;
  }, [globalSupabaseTracks, allPlaylists]);

  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isHowToDefyOpen, setIsHowToDefyOpen] = useState(false);
  const [isMyLikesOpen, setIsMyLikesOpen] = useState(false);
  const [isLetterDropdownOpen, setIsLetterDropdownOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);

  // Ordered list of liked track IDs (newest liked added below previous ones)
  const [likedTrackIds, setLikedTrackIds] = useState<string[]>([]);

  // Load liked tracks from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('liebe_liked_tracks');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setLikedTrackIds(parsed.map(String));
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const handleToggleLike = (trackId: string | number) => {
    const idStr = String(trackId);
    setLikedTrackIds((prev) => {
      let next: string[];
      if (prev.includes(idStr)) {
        next = prev.filter((id) => id !== idStr);
      } else {
        // Appends sequentially BELOW previous ones
        next = [...prev, idStr];
      }
      try {
        localStorage.setItem('liebe_liked_tracks', JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
  };

  const likedTracksSet = useMemo(() => new Set(likedTrackIds), [likedTrackIds]);

  return (
    <main className="fixed inset-0 w-full h-full h-[100dvh] overflow-hidden bg-black">
      {/* 
        3D CD DISC PLAYER & FILM GRAIN CANVAS
        Features:
        - Horizontal circular CD discs carousel with artwork
        - Spinning center disc with concentric rings & spindle hole
        - Top Neon Pink Bar, #031 logo sprite, MUSIC PLAYER header
        - Track Title, Artist Name & 6 Streaming platform icons above discs
        - [ ♥ ] [ ▶ ] [ ►► ] control boxes
        - Bottom bar: [ PLAYLIST ▼ | ↻ ] & MY LIKES drawer
      */}
      <PlaylistPlayerCanvas
        playlist={playlist}
        initialTrackIndex={currentTrackIndex}
        likedTracks={likedTracksSet}
        onToggleLike={handleToggleLike}
        onOpenHowToDefy={() => setIsHowToDefyOpen(true)}
        onOpenLetterDropdown={() => router.push('/daily')}
        onOpenMyLikes={() => setIsMyLikesOpen(true)}
        onOpenAbout={() => setIsAboutOpen(true)}
        onTrackChange={(idx) => setCurrentTrackIndex(idx)}
      />

      {/* How To Defy Modal */}
      <HowToDefyModal
        isOpen={isHowToDefyOpen}
        onClose={() => setIsHowToDefyOpen(false)}
      />

      {/* My Likes Card & Modal */}
      <MyLikesDrawer
        isOpen={isMyLikesOpen}
        onOpen={() => setIsMyLikesOpen(true)}
        onClose={() => setIsMyLikesOpen(false)}
        likedTrackIds={likedTrackIds}
        likedTracksSet={likedTracksSet}
        allTracks={playlist.tracks}
        globalTracksMap={allGlobalTracksMap}
        currentTrackIndex={currentTrackIndex}
        onSelectTrack={(idx) => setCurrentTrackIndex(idx)}
        onToggleLike={handleToggleLike}
      />

      {/* Letter Dropdown / Quick Switcher */}
      <LetterSelectorModal
        isOpen={isLetterDropdownOpen}
        onClose={() => setIsLetterDropdownOpen(false)}
        currentLetter={playlist.name}
      />

      {/* About Modal */}
      <InfoModal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
        type="about"
      />

      {/* CRT Scanline Overlay across entire page */}
      <div className="pointer-events-none fixed inset-0 z-[60] crt-lines opacity-30" />
    </main>
  );
}
