'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useRouter } from 'next/navigation';
import { CrtShader } from './CrtEffect';
import { DailyRenderer } from '@/lib/dailyRenderer';
import { sound } from '@/lib/audio';
import { getMiniPlayerInset } from '@/lib/globalAudio';

interface DailyCanvasProps {
  onSelectPlaylist?: (letter: string) => void;
}

export default function DailyCanvas({ onSelectPlaylist }: DailyCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const router = useRouter();
  const onSelectPlaylistRef = useRef(onSelectPlaylist);
  onSelectPlaylistRef.current = onSelectPlaylist;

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
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 1. WebGL Renderer using canvas element
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);

    // 2. 2D Daily Canvas & Texture
    const dailyRenderer = new DailyRenderer();
    dailyRenderer.resize(width, height, dpr);
    dailyRenderer.onPlaySound = (type) => {
      if (type === 'hover') sound.playHover();
      else if (type === 'click') sound.playClick();
    };

    // Start on '031' and smoothly auto-scroll back to the last opened playlist letter
    let autoScrollTimer: number | null = null;
    const cancelAutoScroll = () => {
      if (autoScrollTimer !== null) {
        window.clearTimeout(autoScrollTimer);
        autoScrollTimer = null;
      }
    };
    const saveLastLetter = (letter: string) => {
      try {
        sessionStorage.setItem('liebe_last_daily_letter', letter);
      } catch {
        // Ignore storage restrictions
      }
    };

    try {
      const lastLetter = sessionStorage.getItem('liebe_last_daily_letter');
      if (lastLetter && lastLetter !== '031') {
        const targetIdx = dailyRenderer.letters.indexOf(lastLetter);
        if (targetIdx > 0) {
          autoScrollTimer = window.setTimeout(() => {
            autoScrollTimer = null;
            if (!disposed) {
              dailyRenderer.jumpToIndex(targetIdx, true);
            }
          }, 140);
        }
      }
    } catch {
      // Ignore storage restrictions
    }

    const makeDailyTex = () => {
      const tex = new THREE.CanvasTexture(dailyRenderer.canvas);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      return tex;
    };
    let dailyTexture = makeDailyTex();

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
      map: dailyTexture,
      transparent: true,
    });
    const mainQuad = new THREE.Mesh(new THREE.PlaneGeometry(width, height), quadMat);
    mainScene.add(mainQuad);

    // 3. Post-Processing Pipeline (FBO + CRT Shader Quad)
    const initRtW = Math.max(1, Math.floor(width * dpr));
    const initRtH = Math.max(1, Math.floor(height * dpr));
    const renderTarget = new THREE.WebGLRenderTarget(initRtW, initRtH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });

    const postScene = new THREE.Scene();
    const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const crtMaterial = new THREE.ShaderMaterial({
      vertexShader: CrtShader.vertexShader,
      fragmentShader: CrtShader.fragmentShader,
      uniforms: THREE.UniformsUtils.clone(CrtShader.uniforms),
    });
    crtMaterial.uniforms.tDiffuse.value = renderTarget.texture;
    crtMaterial.uniforms.uResolution.value.set(width * dpr, height * dpr);

    const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), crtMaterial);
    postScene.add(postQuad);

    // 4. Pointer and Touch Drag Interactions
    let isPointerDown = false;
    let startX = 0;
    let didDrag = false;
    let lastHoverHit: string | null = null;

    const onPointerDown = (e: PointerEvent) => {
      cancelAutoScroll();
      isPointerDown = true;
      startX = e.clientX;
      didDrag = false;
      dailyRenderer.startDrag(e.clientX);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      if (isPointerDown) {
        if (Math.abs(e.clientX - startX) > 6) {
          didDrag = true;
        }
        dailyRenderer.dragMove(e.clientX, width);
      }

      const hit = dailyRenderer.checkHit(mouseX, mouseY);
      if (hit !== lastHoverHit) {
        if (hit && !isPointerDown) sound.playHover();
        lastHoverHit = hit;
      }

      dailyRenderer.hoveredElement = hit;
      canvas.style.cursor = hit || isPointerDown ? 'pointer' : 'default';
    };

    const onPointerUp = () => {
      if (isPointerDown) {
        dailyRenderer.endDrag(width);
        isPointerDown = false;
      }
    };

    const onClick = (e: MouseEvent) => {
      if (didDrag) return;

      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const hit = dailyRenderer.checkHit(mouseX, mouseY);
      if (hit) {
        cancelAutoScroll();
        sound.playClick();

        if (hit === 'home' || hit === 'logo') {
          router.push('/player');
        } else if (hit === 'prev') {
          dailyRenderer.prev();
        } else if (hit === 'next') {
          dailyRenderer.next();
        } else if (hit === 'button') {
          const letter = dailyRenderer.currentSelectedLetter;
          saveLastLetter(letter);
          if (onSelectPlaylistRef.current) {
            onSelectPlaylistRef.current(letter);
          } else {
            sound.playChime();
          }
        } else if (hit.startsWith('letter_')) {
          const idx = parseInt(hit.replace('letter_', ''), 10);
          dailyRenderer.jumpToIndex(idx);
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        cancelAutoScroll();
        dailyRenderer.prev();
      } else if (e.key === 'ArrowRight') {
        cancelAutoScroll();
        dailyRenderer.next();
      } else if (e.key === 'Enter' || e.key === ' ') {
        cancelAutoScroll();
        sound.playClick();
        const letter = dailyRenderer.currentSelectedLetter;
        saveLastLetter(letter);
        if (onSelectPlaylistRef.current) onSelectPlaylistRef.current(letter);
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
      if (disposed || contextLost) return;
      const size = getViewportSize();
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (size.width === width && size.height === height && nextDpr === dpr) return;

      width = size.width;
      height = size.height;
      dpr = nextDpr;

      mainCamera.left = -width / 2;
      mainCamera.right = width / 2;
      mainCamera.top = height / 2;
      mainCamera.bottom = -height / 2;
      mainCamera.updateProjectionMatrix();

      mainQuad.geometry.dispose();
      mainQuad.geometry = new THREE.PlaneGeometry(width, height);

      dailyRenderer.resize(width, height, dpr);
      dailyTexture.dispose();
      dailyTexture = makeDailyTex();
      quadMat.map = dailyTexture;
      quadMat.needsUpdate = true;

      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);

      const rtW = Math.max(1, Math.floor(width * dpr));
      const rtH = Math.max(1, Math.floor(height * dpr));
      renderTarget.setSize(rtW, rtH);
      crtMaterial.uniforms.uResolution.value.set(rtW, rtH);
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
    let animationId = 0;
    const animate = (currentTime: number) => {
      if (disposed) return;
      animationId = requestAnimationFrame(animate);

      if (contextLost) return;
      if (resizeDirty) applyPendingResize();

      const time = currentTime * 0.001;

      // Update 2D Canvas Scene
      dailyRenderer.bottomInset += (getMiniPlayerInset() - dailyRenderer.bottomInset) * 0.12;
      dailyRenderer.render(width, height, time);
      dailyTexture.needsUpdate = true;

      // Update CRT shader uniforms
      crtMaterial.uniforms.uTime.value = time;

      // Step 1: Render Scene to RenderTarget
      renderer.setRenderTarget(renderTarget);
      renderer.clear();
      renderer.render(mainScene, mainCamera);

      // Step 2: Render CRT Shader Quad to Canvas
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(postScene, postCamera);
    };

    animationId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAutoScroll();
      cancelAnimationFrame(animationId);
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

      dailyTexture.dispose();
      mainQuad.geometry.dispose();
      quadMat.dispose();
      postQuad.geometry.dispose();
      crtMaterial.dispose();
      renderer.dispose();
      renderTarget.dispose();
    };
  }, [router]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full overflow-hidden select-none bg-black cursor-default"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none"
        title="#031 Daily Playlist - Right click to save image"
      />
    </div>
  );
}
