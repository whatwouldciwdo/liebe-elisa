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
import PlaylistOnboardingCard from '@/components/player/PlaylistOnboardingCard';

// Fine analog 35mm film grain shader matching Ausify's playlist player backdrop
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
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });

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

  // Reset 2-step onboarding card whenever user enters a different playlist
  useEffect(() => {
    setShowOnboarding(true);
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

  // Load new audio source when active track changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (currentTrack?.audioUrl) {
      if (audio.src !== currentTrack.audioUrl) {
        audio.src = currentTrack.audioUrl;
        audio.load();
        if (isAudioPlaying) {
          audio.play().catch((e) => console.warn('Audio auto-play blocked:', e));
        }
      }
    } else {
      audio.removeAttribute('src');
      setCurrentTime(0);
      setDuration(currentTrack?.duration || 0);
    }
  }, [activeTrackIndex, currentTrack?.audioUrl, isAudioPlaying, currentTrack?.duration]);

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
      const winW = typeof window !== 'undefined'
        ? (window.visualViewport ? Math.round(window.visualViewport.width) : window.innerWidth)
        : 390;
      const winH = typeof window !== 'undefined'
        ? (window.visualViewport ? Math.round(window.visualViewport.height) : window.innerHeight)
        : 844;
      const cW = container.clientWidth || winW;
      const cH = container.clientHeight || winH;
      return {
        width: Math.min(cW, winW),
        height: Math.min(cH, winH),
      };
    };

    const initialSize = getViewportSize();
    let width = initialSize.width;
    let height = initialSize.height;
    setViewport({ width, height });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 1. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(dpr);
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

    const playerTexture = new THREE.CanvasTexture(playerRenderer.canvas);
    playerTexture.minFilter = THREE.LinearFilter;
    playerTexture.magFilter = THREE.LinearFilter;
    playerTexture.colorSpace = THREE.LinearSRGBColorSpace;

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

    // 3. Analog Film Grain Post-Processing Shader (Matches Ausify Player Backdrop)
    let renderTarget = new THREE.WebGLRenderTarget(Math.floor(width * dpr), Math.floor(height * dpr), {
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
    grainMaterial.uniforms.uResolution.value.set(Math.floor(width * dpr), Math.floor(height * dpr));

    const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), grainMaterial);
    postScene.add(postQuad);

    // 3b. Crisp 1:1 Pixel-Mapped HUD Scene (Renders header, buttons & bottom bar with zero blur)
    const hudTexture = new THREE.CanvasTexture(playerRenderer.hudCanvas);
    hudTexture.generateMipmaps = false;
    hudTexture.minFilter = THREE.NearestFilter;
    hudTexture.magFilter = THREE.NearestFilter;
    hudTexture.colorSpace = THREE.LinearSRGBColorSpace;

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
        } else if (hit === 'whatIsAusify') {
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

    // 5. Resize Handler
    const handleResize = () => {
      if (!container || !canvas) return;
      const size = getViewportSize();
      if (!size.width || !size.height) return;
      width = size.width;
      height = size.height;
      setViewport({ width, height });

      renderer.setSize(width, height);
      renderer.setPixelRatio(dpr);

      playerRenderer.resize(width, height, dpr);

      mainCamera.left = -width / 2;
      mainCamera.right = width / 2;
      mainCamera.top = height / 2;
      mainCamera.bottom = -height / 2;
      mainCamera.updateProjectionMatrix();

      mainQuad.geometry.dispose();
      mainQuad.geometry = new THREE.PlaneGeometry(width, height);

      hudQuad.geometry.dispose();
      hudQuad.geometry = new THREE.PlaneGeometry(width, height);

      renderTarget.dispose();
      renderTarget = new THREE.WebGLRenderTarget(Math.floor(width * dpr), Math.floor(height * dpr), {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
      });
      grainMaterial.uniforms.tDiffuse.value = renderTarget.texture;
      grainMaterial.uniforms.uResolution.value.set(Math.floor(width * dpr), Math.floor(height * dpr));
    };

    window.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    // 6. Animation Loop
    let animationFrameId: number;
    let startTime = performance.now();

    const animate = () => {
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

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);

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

      {/* 2-Step Neon Acid-Yellow Onboarding Sticker Card (Matches Ausify Player Intro) */}
      {overlayLayout && onboardingMetrics && playlist.tracks.length > 0 && (
        <PlaylistOnboardingCard
          isOpen={showOnboarding}
          onComplete={() => setShowOnboarding(false)}
          centerY={onboardingMetrics.centerY}
          maxHeight={onboardingMetrics.maxHeight}
          isMobile={overlayLayout.isMobile}
        />
      )}

      {/* Karaoke Synced Lyrics Modal */}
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
      />
    </div>
  );
}
