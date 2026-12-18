'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { useRouter } from 'next/navigation';
import {
  PlaylistPlayerRenderer,
  PlaylistData,
  STREAMING_SERVICES,
  computePlayerLayout,
} from '@/lib/playlistPlayerRenderer';
import { sound } from '@/lib/audio';
import SyncedLyricsModal from '@/components/modals/SyncedLyricsModal';
import TrackInfoOverlay from '@/components/player/TrackInfoOverlay';
import MiniLyricsOverlay from '@/components/player/MiniLyricsOverlay';
import PlaylistOnboardingCard, { isOnboardingHiddenToday } from '@/components/player/PlaylistOnboardingCard';

// Fine analog 35mm film grain shader for the playlist player backdrop
// Zero horizontal jitter, zero chromatic aberration blur, zero harsh CRT scanlines
const PlayerFilmGrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);

      // Triangular (Gaussian-like) monochrome film grain in [-1, 1]
      vec2 px = gl_FragCoord.xy;
      float staticGrain = (hash12(px) + hash12(px + vec2(37.2, 17.9))) - 1.0;
      float frameSeed = floor(uTime * 10.0) * 19.37;
      float liveGrain = (hash12(px + frameSeed) + hash12(px + frameSeed + vec2(53.1, 29.7))) - 1.0;
      float grain = mix(staticGrain, liveGrain, 0.25);

      // Modulate grain with luminance so pitch-black corners stay clean while ambient glow & CDs have tactile grain
      float lum = dot(color.rgb, vec3(0.299, 0.587, 0.114));
      float grainAmp = mix(0.007, 0.041, smoothstep(0.0, 0.085, lum));

      color.rgb = clamp(color.rgb + vec3(grain * grainAmp), 0.0, 1.0);
      gl_FragColor = color;
    }
  `,
};

interface PlaylistPlayerCanvasProps {
  playlist: PlaylistData;
  initialTrackIndex?: number;
  likedTracks: Set<string>;
  onToggleLike: (trackId: string) => void;
  onOpenHowToDefy: () => void;
  onOpenLetterDropdown: () => void;
  onOpenMyLikes: () => void;
  onOpenAbout: () => void;
  onTrackChange?: (index: number) => void;
}

export default function PlaylistPlayerCanvas({
  playlist,
  initialTrackIndex = 0,
  likedTracks,
  onToggleLike,
  onOpenHowToDefy,
  onOpenLetterDropdown,
  onOpenMyLikes,
  onOpenAbout,
  onTrackChange,
}: PlaylistPlayerCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const router = useRouter();

  const [activeTrackIndex, setActiveTrackIndex] = useState(initialTrackIndex);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLyricsModalOpen, setIsLyricsModalOpen] = useState(false);
  const [isMiniLyricsHidden, setIsMiniLyricsHidden] = useState(false);
  const [justDockedLyrics, setJustDockedLyrics] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const miniLyricsCardRef = useRef<HTMLDivElement>(null);
  const dockGlowTimerRef = useRef<number | null>(null);

  const likedTracksRef = useRef(likedTracks);
  likedTracksRef.current = likedTracks;

  const initialTrackIndexRef = useRef(initialTrackIndex);
  initialTrackIndexRef.current = initialTrackIndex;

  const onToggleLikeRef = useRef(onToggleLike);
  onToggleLikeRef.current = onToggleLike;

  const onOpenHowToDefyRef = useRef(onOpenHowToDefy);
  onOpenHowToDefyRef.current = onOpenHowToDefy;

  const onOpenLetterDropdownRef = useRef(onOpenLetterDropdown);
  onOpenLetterDropdownRef.current = onOpenLetterDropdown;

  const onOpenMyLikesRef = useRef(onOpenMyLikes);
  onOpenMyLikesRef.current = onOpenMyLikes;

  const onOpenAboutRef = useRef(onOpenAbout);
  onOpenAboutRef.current = onOpenAbout;

  const onTrackChangeRef = useRef(onTrackChange);
  onTrackChangeRef.current = onTrackChange;

  const rendererInstanceRef = useRef<PlaylistPlayerRenderer | null>(null);

  const currentTrack = playlist.tracks[activeTrackIndex] || playlist.tracks[0];

  const overlayLayout = useMemo(() => {
    if (!viewport.width || !viewport.height) return null;
    return computePlayerLayout(viewport.width, viewport.height);
  }, [viewport.width, viewport.height]);

  const onboardingMetrics = useMemo(() => {
    if (!overlayLayout) return null;
    const topLimit = overlayLayout.backY + 24;
    const bottomLimit = overlayLayout.controlsY - 22;
    const maxHeight = Math.max(248, bottomLimit - topLimit);
    const effectiveSize = Math.max(
      248,
      Math.min(overlayLayout.isMobile ? 316 : 348, Math.floor(maxHeight))
    );
    const centerY = Math.round(
      Math.max(topLimit + effectiveSize / 2, bottomLimit - effectiveSize / 2)
    );
    return { centerY, maxHeight };
  }, [overlayLayout]);

  // Show 2-step onboarding card when entering a playlist unless hidden for today
  useEffect(() => {
    setShowOnboarding(!isOnboardingHiddenToday());
  }, [playlist.id]);

  // Sync liked tracks
  useEffect(() => {
    if (rendererInstanceRef.current) {
      rendererInstanceRef.current.likedTracks = new Set(likedTracks);
    }
  }, [likedTracks]);

  // Jump to track if initialTrackIndex prop changes
  useEffect(() => {
    if (rendererInstanceRef.current && initialTrackIndex !== undefined) {
      if (rendererInstanceRef.current.currentTrackIndex !== initialTrackIndex) {
        rendererInstanceRef.current.jumpToTrack(initialTrackIndex);
        setActiveTrackIndex(initialTrackIndex);
      }
    }
  }, [initialTrackIndex]);

  // Play / Pause audio handler
  const togglePlayAudio = useCallback(() => {
    const audio = audioRef.current;
    const track = playlist.tracks[activeTrackIndex];

    if (audio && track?.audioUrl) {
      if (audio.paused) {
        audio.play().catch((e) => console.warn('Audio play error:', e));
      } else {
        audio.pause();
      }
    } else {
      // Fallback: visual-only disc spinning
      if (rendererInstanceRef.current) {
        rendererInstanceRef.current.togglePlay();
        setIsAudioPlaying(rendererInstanceRef.current.isPlaying);
      }
    }
  }, [playlist.tracks, activeTrackIndex]);

  const togglePlayRef = useRef(togglePlayAudio);
  togglePlayRef.current = togglePlayAudio;

  const isAudioPlayingRef = useRef(isAudioPlaying);
  isAudioPlayingRef.current = isAudioPlaying;

  const loadedAudioUrlRef = useRef<string | null>(null);

  // Load new audio source ONLY when track/audioUrl actually changes (never resets on play/pause or lyrics expand!)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const nextUrl = currentTrack?.audioUrl || null;
    if (nextUrl) {
      if (loadedAudioUrlRef.current !== nextUrl) {
        loadedAudioUrlRef.current = nextUrl;
        audio.src = nextUrl;
        audio.load();
        if (isAudioPlayingRef.current) {
          audio.play().catch((e) => console.warn('Audio auto-play blocked:', e));
        }
      }
    } else {
      loadedAudioUrlRef.current = null;
      audio.removeAttribute('src');
      setCurrentTime(0);
      setDuration(currentTrack?.duration || 0);
    }
  }, [activeTrackIndex, currentTrack?.audioUrl, currentTrack?.duration]);

  const handleExpandLyrics = useCallback(() => {
    if (dockGlowTimerRef.current) {
      window.clearTimeout(dockGlowTimerRef.current);
      dockGlowTimerRef.current = null;
    }
    setJustDockedLyrics(false);
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
    setIsMiniLyricsHidden(true);
    setIsLyricsModalOpen(true);
  }, []);

  const handleDockReveal = useCallback(() => {
    setIsMiniLyricsHidden(false);
    setJustDockedLyrics(true);
    if (dockGlowTimerRef.current) window.clearTimeout(dockGlowTimerRef.current);
    dockGlowTimerRef.current = window.setTimeout(() => {
      setJustDockedLyrics(false);
      dockGlowTimerRef.current = null;
    }, 520);
  }, []);

  const handleDockReveal = useCallback(() => {
    setIsMiniLyricsHidden(false);
    setJustDockedLyrics(true);
    if (dockGlowTimerRef.current) window.clearTimeout(dockGlowTimerRef.current);
    dockGlowTimerRef.current = window.setTimeout(() => {
      setJustDockedLyrics(false);
      dockGlowTimerRef.current = null;
    }, 520);
  }, []);

  // Handle seeking from lyrics modal or scrubber
  const handleSeek = (time: number) => {
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = time;
      setCurrentTime(time);
    }
  };

  // Three.js & 2D Canvas setup
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const getViewportSize = () => {
      const rect = container.getBoundingClientRect();
      const cW = Math.round(rect.width || container.clientWidth);
      const cH = Math.round(rect.height || container.clientHeight);
      const winW = typeof window !== 'undefined' ? window.innerWidth : 390;
      const winH = typeof window !== 'undefined' ? window.innerHeight : 844;
      return {
        width: Math.max(1, cW || winW),
        height: Math.max(1, cH || winH),
      };
    };

    const initialSize = getViewportSize();
    let width = initialSize.width;
    let height = initialSize.height;
    setViewport({ width, height });
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 1. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

    // 2. 2D Player Canvas & Texture
    const playerRenderer = new PlaylistPlayerRenderer();
    rendererInstanceRef.current = playerRenderer;
    playerRenderer.likedTracks = new Set(likedTracksRef.current);
    playerRenderer.resize(width, height, dpr);
    playerRenderer.setPlaylist(playlist, initialTrackIndexRef.current);

    playerRenderer.onPlaySound = (type) => {
      if (type === 'hover') sound.playHover();
      else if (type === 'click') sound.playClick();
      else if (type === 'chime') sound.playChime([523.25, 659.25, 783.99]);
    };

    const makePlayerTex = () => {
      const tex = new THREE.CanvasTexture(playerRenderer.canvas);
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.colorSpace = THREE.LinearSRGBColorSpace;
      return tex;
    };
    let playerTexture = makePlayerTex();

    const mainScene = new THREE.Scene();
    mainScene.background = new THREE.Color(0x000000);

    const mainCamera = new THREE.OrthographicCamera(
      -width / 2,
      width / 2,
      height / 2,
      -height / 2,
      0,
      10
    );
    mainCamera.position.z = 5;

    const quadMat = new THREE.MeshBasicMaterial({
      map: playerTexture,
      transparent: true,
    });
    const mainQuad = new THREE.Mesh(new THREE.PlaneGeometry(width, height), quadMat);
    mainScene.add(mainQuad);

    // 3. Analog Film Grain Post-Processing Shader
    const initRtW = Math.max(1, Math.floor(width * dpr));
    const initRtH = Math.max(1, Math.floor(height * dpr));
    const renderTarget = new THREE.WebGLRenderTarget(initRtW, initRtH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });

    const postScene = new THREE.Scene();
    const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const grainMaterial = new THREE.ShaderMaterial({
      vertexShader: PlayerFilmGrainShader.vertexShader,
      fragmentShader: PlayerFilmGrainShader.fragmentShader,
      uniforms: THREE.UniformsUtils.clone(PlayerFilmGrainShader.uniforms),
    });
    grainMaterial.uniforms.tDiffuse.value = renderTarget.texture;
    grainMaterial.uniforms.uResolution.value.set(initRtW, initRtH);

    const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), grainMaterial);
    postScene.add(postQuad);

    // 3b. Crisp 1:1 Pixel-Mapped HUD Scene (Renders header, buttons & bottom bar with zero blur)
    const makeHudTex = () => {
      const tex = new THREE.CanvasTexture(playerRenderer.hudCanvas);
      tex.generateMipmaps = false;
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
      tex.colorSpace = THREE.LinearSRGBColorSpace;
      return tex;
    };
    let hudTexture = makeHudTex();

    const hudScene = new THREE.Scene();
    const hudQuadMat = new THREE.MeshBasicMaterial({
      map: hudTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const hudQuad = new THREE.Mesh(new THREE.PlaneGeometry(width, height), hudQuadMat);
    hudScene.add(hudQuad);

    // 4. Pointer and Drag Interactions
    let isPointerDown = false;
    let startX = 0;
    let didDrag = false;
    let lastHoverHit: string | null = null;
    let lastTrackIndex = initialTrackIndexRef.current;

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      startX = e.clientX;
      didDrag = false;
      playerRenderer.startDrag(e.clientX);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      if (isPointerDown) {
        if (Math.abs(e.clientX - startX) > 6) {
          didDrag = true;
        }
        playerRenderer.dragMove(e.clientX, width);
      }

      const hit = playerRenderer.checkHit(mouseX, mouseY);
      if (hit !== lastHoverHit) {
        if (hit && !isPointerDown) sound.playHover();
        lastHoverHit = hit;
      }

      playerRenderer.hoveredElement = hit;
      canvas.style.cursor = hit || isPointerDown ? 'pointer' : 'default';
    };

    const onPointerUp = () => {
      if (isPointerDown) {
        playerRenderer.endDrag(width);
        isPointerDown = false;
      }
    };

    const onClick = (e: MouseEvent) => {
      if (didDrag) return;

      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const hit = playerRenderer.checkHit(mouseX, mouseY);
      if (hit) {
        sound.playClick();

        if (hit === 'logo') {
          router.push('/player');
        } else if (hit === 'backBtn') {
          router.push('/daily');
        } else if (hit === 'aboutBtn') {
          onOpenAboutRef.current?.();
        } else if (hit === 'repeatBox') {
          playerRenderer.isRepeat = !playerRenderer.isRepeat;
          sound.playClick();
        } else if (hit === 'heartBox') {
          const track = playlist.tracks[playerRenderer.currentTrackIndex];
          if (track) {
            onToggleLikeRef.current?.(String(track.id));
            sound.playChime([523.25, 659.25, 783.99]);
          }
        } else if (hit === 'playBox') {
          togglePlayRef.current?.();
        } else if (hit === 'nextBox') {
          playerRenderer.nextTrack();
        } else if (hit === 'lyricsBox') {
          setIsLyricsModalOpen(true);
        } else if (hit === 'goToDashboard') {
          router.push('/dashboard');
        } else if (hit === 'howToDefy') {
          onOpenHowToDefyRef.current?.();
        } else if (hit === 'dailySelector') {
          router.push('/daily');
        } else if (hit === 'myLikesCard') {
          onOpenMyLikesRef.current?.();
        } else if (hit.startsWith('disc_')) {
          const idx = parseInt(hit.replace('disc_', ''), 10);
          if (idx === playerRenderer.currentTrackIndex) {
            togglePlayRef.current?.();
          } else {
            playerRenderer.jumpToTrack(idx);
          }
        } else if (hit.startsWith('stream_')) {
          const svcId = hit.replace('stream_', '');
          const curTrack = playlist.tracks[playerRenderer.currentTrackIndex];
          if (curTrack) {
            const svc = STREAMING_SERVICES.find((s) => s.id === svcId);
            if (svc) {
              const query = encodeURIComponent(`${curTrack.name} ${curTrack.artist.name}`);
              window.open(`${svc.url}${query}`, '_blank');
            }
          }
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        playerRenderer.prevTrack();
      } else if (e.key === 'ArrowRight') {
        playerRenderer.nextTrack();
      } else if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        togglePlayRef.current?.();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('click', onClick);
    window.addEventListener('keydown', onKeyDown);

    // 5. Resize Handler (rAF-throttled + WebGL2 texture & context-loss safe)
    let contextLost = false;
    let resizeDirty = false;
    let disposed = false;

    const applyPendingResize = () => {
      resizeDirty = false;
      if (disposed || contextLost || !container || !canvas) return;
      const size = getViewportSize();
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (size.width === width && size.height === height && nextDpr === dpr) return;

      width = size.width;
      height = size.height;
      dpr = nextDpr;
      setViewport({ width, height });

      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);

      playerRenderer.resize(width, height, dpr);

      playerTexture.dispose();
      playerTexture = makePlayerTex();
      quadMat.map = playerTexture;
      quadMat.needsUpdate = true;

      hudTexture.dispose();
      hudTexture = makeHudTex();
      hudQuadMat.map = hudTexture;
      hudQuadMat.needsUpdate = true;

      mainCamera.left = -width / 2;
      mainCamera.right = width / 2;
      mainCamera.top = height / 2;
      mainCamera.bottom = -height / 2;
      mainCamera.updateProjectionMatrix();

      mainQuad.geometry.dispose();
      mainQuad.geometry = new THREE.PlaneGeometry(width, height);

      hudQuad.geometry.dispose();
      hudQuad.geometry = new THREE.PlaneGeometry(width, height);

      const rtW = Math.max(1, Math.floor(width * dpr));
      const rtH = Math.max(1, Math.floor(height * dpr));
      renderTarget.setSize(rtW, rtH);
      grainMaterial.uniforms.uResolution.value.set(rtW, rtH);
    };

    const scheduleResize = () => {
      resizeDirty = true;
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };

    const onContextRestored = () => {
      contextLost = false;
      resizeDirty = true;
    };

    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);
    window.addEventListener('resize', scheduleResize);
    window.visualViewport?.addEventListener('resize', scheduleResize);
    window.addEventListener('orientationchange', scheduleResize);
    const resizeObserver = new ResizeObserver(scheduleResize);
    resizeObserver.observe(container);

    // 6. Animation Loop
    let animationFrameId = 0;
    const startTime = performance.now();

    const animate = () => {
      if (disposed) return;
      animationFrameId = requestAnimationFrame(animate);

      if (contextLost) return;
      if (resizeDirty) applyPendingResize();

      const now = performance.now();
      const time = (now - startTime) / 1000;

      // Update 2D Canvases
      playerRenderer.render(width, height, time);
      playerTexture.needsUpdate = true;
      hudTexture.needsUpdate = true;

      // Track change callback
      if (playerRenderer.currentTrackIndex !== lastTrackIndex) {
        lastTrackIndex = playerRenderer.currentTrackIndex;
        setActiveTrackIndex(lastTrackIndex);
        onTrackChangeRef.current?.(lastTrackIndex);
      }

      // 1. Render Background & Discs Scene to FBO
      renderer.setRenderTarget(renderTarget);
      renderer.render(mainScene, mainCamera);

      // 2. Render Film Grain Post-Processing Scene to screen
      renderer.setRenderTarget(null);
      grainMaterial.uniforms.uTime.value = time;
      renderer.render(postScene, postCamera);

      // 3. Render Crisp 1:1 HUD Scene directly on top
      renderer.autoClear = false;
      renderer.render(hudScene, mainCamera);
      renderer.autoClear = true;
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', scheduleResize);
      window.visualViewport?.removeEventListener('resize', scheduleResize);
      window.removeEventListener('orientationchange', scheduleResize);

      renderTarget.dispose();
      grainMaterial.dispose();
      postQuad.geometry.dispose();
      quadMat.dispose();
      mainQuad.geometry.dispose();
      hudQuad.geometry.dispose();
      hudQuadMat.dispose();
      hudTexture.dispose();
      playerTexture.dispose();
      renderer.dispose();
    };
  }, [playlist]);

  return (
    <div ref={containerRef} className="fixed inset-0 w-full h-full select-none overflow-hidden bg-black">
      {/* HTML5 Audio element */}
      <audio
        ref={audioRef}
        onPlay={() => {
          setIsAudioPlaying(true);
          if (rendererInstanceRef.current) rendererInstanceRef.current.isPlaying = true;
        }}
        onPause={() => {
          setIsAudioPlaying(false);
          if (rendererInstanceRef.current) rendererInstanceRef.current.isPlaying = false;
        }}
        onTimeUpdate={() => {
          if (audioRef.current) {
            setCurrentTime(audioRef.current.currentTime);
          }
        }}
        onLoadedMetadata={() => {
          if (audioRef.current) {
            setDuration(audioRef.current.duration || currentTrack?.duration || 0);
          }
        }}
        onEnded={() => {
          if (rendererInstanceRef.current?.isRepeat && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          } else if (rendererInstanceRef.current) {
            rendererInstanceRef.current.nextTrack();
          }
        }}
      />

      {/* WebGL Canvas */}
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Razor-Sharp Native HTML + SVG Track Title, Artist & 6 Streaming Service Logos */}
      {overlayLayout && currentTrack && playlist.tracks.length > 0 && !showOnboarding && (
        <TrackInfoOverlay
          track={currentTrack}
          top={overlayLayout.stackTop}
          isMobile={overlayLayout.isMobile}
          showStreamIcons={overlayLayout.showStreamIcons}
        />
      )}

      {/* Live-Synced Inline Mini Lyrics (3 lines Web, 2 lines Mobile + Expand Button) */}
      {overlayLayout && currentTrack && playlist.tracks.length > 0 && !showOnboarding && (
        <MiniLyricsOverlay
          lyricsText={currentTrack.lyrics}
          currentTime={currentTime}
          isPlaying={isAudioPlaying}
          top={overlayLayout.miniLyricsTop}
          maxHeight={overlayLayout.miniLyricsHeight}
          isMobile={overlayLayout.isMobile}
          isExpanded={isMiniLyricsHidden}
          justDocked={justDockedLyrics}
          cardRef={miniLyricsCardRef}
          onExpand={handleExpandLyrics}
        />
      )}

      {/* 2-Step Neon Acid-Yellow Onboarding Sticker Card */}
      {overlayLayout && onboardingMetrics && playlist.tracks.length > 0 && (
        <PlaylistOnboardingCard
          isOpen={showOnboarding}
          onComplete={() => setShowOnboarding(false)}
          centerY={onboardingMetrics.centerY}
          maxHeight={onboardingMetrics.maxHeight}
          isMobile={overlayLayout.isMobile}
        />
      )}

      {/* Karaoke Synced Lyrics Modal (FLIP-morphs from & back into MiniLyricsOverlay!) */}
      <SyncedLyricsModal
        isOpen={isLyricsModalOpen}
        onClose={() => setIsLyricsModalOpen(false)}
        trackTitle={currentTrack?.name || ''}
        artistName={currentTrack?.artist?.name || ''}
        artworkUrl={currentTrack?.artworkUrl}
        lyricsText={currentTrack?.lyrics || ''}
        currentTime={currentTime}
        duration={duration}
        isPlaying={isAudioPlaying}
        onSeek={handleSeek}
        onTogglePlay={togglePlayAudio}
        anchorRef={miniLyricsCardRef}
        onDockReveal={handleDockReveal}
      />
    </div>
  );
}
