'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useRouter } from 'next/navigation';
import { CrtShader } from './CrtEffect';
import { HudRenderer } from '@/lib/hudRenderer';
import { createCdJewelCase, updateCdJewelCaseAnimation } from '@/lib/cdCase3D';
import { sound } from '@/lib/audio';
import { getMiniPlayerInset } from '@/lib/globalAudio';

interface RetroCanvasProps {
  onOpenLetter: () => void;
  onOpenVibe: () => void;
  onOpenAbout: () => void;
  onOpenVideo: () => void;
  onOpenWho: () => void;
  onOpenPrivacy: () => void;
  onOpenStatus: () => void;
}

function createCanvasTexture(sourceCanvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(sourceCanvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

export default function RetroCanvas({
  onOpenLetter,
  onOpenVibe,
  onOpenAbout,
  onOpenVideo,
  onOpenWho,
  onOpenPrivacy,
  onOpenStatus,
}: RetroCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Keep latest callbacks in a ref so parent state changes never tear down WebGL
  const callbacksRef = useRef({
    onOpenLetter,
    onOpenVibe,
    onOpenAbout,
    onOpenVideo,
    onOpenWho,
    onOpenPrivacy,
    onOpenStatus,
  });
  callbacksRef.current = {
    onOpenLetter,
    onOpenVibe,
    onOpenAbout,
    onOpenVideo,
    onOpenWho,
    onOpenPrivacy,
    onOpenStatus,
  };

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

    // 1. WebGL Renderer (updateStyle=false lets CSS w-full h-full size the canvas cleanly)
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.autoClear = false;

    // 2. 2D HUD Canvas & Overlay Canvas (3D CDs render between HUD base and overlays!)
    const hudRenderer = new HudRenderer();
    hudRenderer.render2DCds = false;
    hudRenderer.separateOverlayLayer = true;
    hudRenderer.resize(width, height, dpr);

    let hudTexture = createCanvasTexture(hudRenderer.canvas);
    let overlayTexture = createCanvasTexture(hudRenderer.overlayCanvas);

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

    const hudMaterial = new THREE.MeshBasicMaterial({
      map: hudTexture,
      transparent: true,
    });
    const hudQuad = new THREE.Mesh(new THREE.PlaneGeometry(width, height), hudMaterial);
    mainScene.add(hudQuad);

    const overlayScene = new THREE.Scene();
    const overlayMaterial = new THREE.MeshBasicMaterial({
      map: overlayTexture,
      transparent: true,
    });
    const overlayQuad = new THREE.Mesh(new THREE.PlaneGeometry(width, height), overlayMaterial);
    overlayScene.add(overlayQuad);

    // 2B. True 3D Perspective Scene for Floating & Rocking CD Jewel Cases
    const cdFov = 32;
    const calcCdCameraZ = (h: number) => h / (2 * Math.tan(THREE.MathUtils.degToRad(cdFov / 2)));
    const cdCamera = new THREE.PerspectiveCamera(cdFov, width / Math.max(1, height), 10, 5000);
    cdCamera.position.set(0, 0, calcCdCameraZ(height));

    const cdScene = new THREE.Scene();
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.72);
    cdScene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(-280, 380, 720);
    cdScene.add(keyLight);

    const pinkRimLight = new THREE.DirectionalLight(0xff7fec, 0.65);
    pinkRimLight.position.set(360, 180, 260);
    cdScene.add(pinkRimLight);

    const cyanRimLight = new THREE.DirectionalLight(0x00f5d4, 0.28);
    cyanRimLight.position.set(-340, -240, 240);
    cdScene.add(cyanRimLight);

    const textureLoader = new THREE.TextureLoader();
    const dailyCd3D = createCdJewelCase('/cd-daily-cover.png', 0xff7fec, textureLoader);
    const vibeCd3D = createCdJewelCase('/cd-vibe-cover.png', 0xffffff, textureLoader);
    cdScene.add(dailyCd3D.group);
    cdScene.add(vibeCd3D.group);

    // 3. Post-Processing Pipeline (Single resizable FBO + CRT Shader Quad)
    const rtW = Math.max(1, Math.floor(width * dpr));
    const rtH = Math.max(1, Math.floor(height * dpr));
    const renderTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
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
    crtMaterial.uniforms.uResolution.value.set(rtW, rtH);

    const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), crtMaterial);
    postScene.add(postQuad);

    // 4. Pointer Interaction
    let lastHit: string | null = null;
    let pointerX = width / 2;
    let pointerY = height / 2;
    let hasPointer = false;

    const onPointerMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      pointerX = mouseX;
      pointerY = mouseY;
      hasPointer = true;

      const hit = hudRenderer.checkHit(mouseX, mouseY);
      if (
        hit &&
        hit !== 'creditCard' &&
        hit !== 'privacyCard' &&
        hit !== 'statusCard' &&
        hit !== 'overlayBackdrop'
      ) {
        if (lastHit !== hit) {
          sound.playHover();
          lastHit = hit;
        }
        hudRenderer.hoveredElement = hit;
        canvas.style.cursor = 'pointer';
        return;
      }

      hudRenderer.hoveredElement =
        hit === 'creditCard' ||
        hit === 'privacyCard' ||
        hit === 'statusCard' ||
        hit === 'overlayBackdrop'
          ? hit
          : null;
      lastHit = null;
      canvas.style.cursor = 'default';
    };

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const hit = hudRenderer.checkHit(mouseX, mouseY);
      if (hit) {
        sound.playClick();

        // 1. Overlay Hits
        if (
          hit === 'overlayClose' ||
          hit === 'overlayBackdrop' ||
          hit === 'creditClose' ||
          hit === 'creditBackdrop'
        ) {
          hudRenderer.hideOverlay();
          return;
        }
        if (hit === 'creditCard' || hit === 'privacyCard' || hit === 'statusCard') {
          return;
        }

        const dynamicUrl = hudRenderer.getLinkUrl(hit);
        if (dynamicUrl) {
          window.open(dynamicUrl, '_blank');
          return;
        }

        if (hit === 'linkPrivacyHere') {
          if (hudRenderer.privacyConfig.url && hudRenderer.privacyConfig.url !== '#') {
            window.open(hudRenderer.privacyConfig.url, '_blank');
          }
          return;
        }

        // 2. Standard HUD Hits
        if (hit === 'logo') {
          sound.playGlitch();
          router.push('/');
        } else if (hit === 'aboutBtn') {
          callbacksRef.current.onOpenAbout();
        } else if (hit === 'dailyCd') {
          sound.playChime();
          router.push('/daily');
        } else if (hit === 'vibeCd') {
          sound.playChime([587.33, 739.99, 880.0, 1174.66]);
          router.push('/memories');
        } else if (hit === 'watchVideo') {
          callbacksRef.current.onOpenVideo();
        } else if (hit === 'whoMadeThis') {
          hudRenderer.showCreditOverlay();
        } else if (hit === 'privacy') {
          hudRenderer.showPrivacyOverlay();
        } else if (hit === 'status') {
          hudRenderer.showStatusOverlay();
        }
      }
    };

    const onPointerLeave = () => {
      hasPointer = false;
    };

    window.addEventListener('mousemove', onPointerMove);
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('click', onClick);

    // 5. WebGL Context Loss Recovery & rAF-throttled Resize Handler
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

      hudQuad.geometry.dispose();
      hudQuad.geometry = new THREE.PlaneGeometry(width, height);
      overlayQuad.geometry.dispose();
      overlayQuad.geometry = new THREE.PlaneGeometry(width, height);

      // Resize 2D canvases and recreate CanvasTextures so WebGL2 texStorage2D never mismatches
      hudRenderer.resize(width, height, dpr);

      hudTexture.dispose();
      hudTexture = createCanvasTexture(hudRenderer.canvas);
      hudMaterial.map = hudTexture;
      hudMaterial.needsUpdate = true;

      overlayTexture.dispose();
      overlayTexture = createCanvasTexture(hudRenderer.overlayCanvas);
      overlayMaterial.map = overlayTexture;
      overlayMaterial.needsUpdate = true;

      cdCamera.aspect = width / Math.max(1, height);
      cdCamera.position.z = calcCdCameraZ(height);
      cdCamera.updateProjectionMatrix();

      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);

      const nextRtW = Math.max(1, Math.floor(width * dpr));
      const nextRtH = Math.max(1, Math.floor(height * dpr));
      renderTarget.setSize(nextRtW, nextRtH);
      crtMaterial.uniforms.uResolution.value.set(nextRtW, nextRtH);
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

    // 6. Render Loop
    let animationId = 0;

    const animate = (currentTime: number) => {
      if (disposed) return;
      animationId = requestAnimationFrame(animate);

      if (contextLost) return;
      if (resizeDirty) {
        applyPendingResize();
      }

      const time = currentTime * 0.001;

      // Update 2D Canvas Scene (Base HUD + Overlay)
      hudRenderer.bottomInset += (getMiniPlayerInset() - hudRenderer.bottomInset) * 0.12;
      hudRenderer.render(width, height, time);
      hudTexture.needsUpdate = true;

      // Update 3D CD Jewel Cases (3D floating, multi-axis rocking & hover tilt)
      const { cdSize, cd1CenterX, cd2CenterX, cdCenterY } = hudRenderer.cdLayout;
      const overlayOpen = hudRenderer.activeOverlay !== null;
      updateCdJewelCaseAnimation(dailyCd3D, {
        time,
        side: 'left',
        centerX: cd1CenterX,
        centerY: cdCenterY,
        cdSize,
        viewportW: width,
        viewportH: height,
        isHovered: !overlayOpen && hudRenderer.hoveredElement === 'dailyCd',
        mouseX: pointerX,
        mouseY: pointerY,
        hasPointer,
      });
      updateCdJewelCaseAnimation(vibeCd3D, {
        time,
        side: 'right',
        centerX: cd2CenterX,
        centerY: cdCenterY,
        cdSize,
        viewportW: width,
        viewportH: height,
        isHovered: !overlayOpen && hudRenderer.hoveredElement === 'vibeCd',
        mouseX: pointerX,
        mouseY: pointerY,
        hasPointer,
      });

      // Update CRT shader uniforms
      crtMaterial.uniforms.uTime.value = time;

      // Step 1: Render Base HUD + 3D CDs + Active Overlay into RenderTarget
      renderer.setRenderTarget(renderTarget);
      renderer.clear(true, true, true);
      renderer.render(mainScene, mainCamera);

      renderer.clearDepth();
      renderer.render(cdScene, cdCamera);

      if (hudRenderer.overlayAnim > 0.01) {
        overlayTexture.needsUpdate = true;
        renderer.clearDepth();
        renderer.render(overlayScene, mainCamera);
      }

      // Step 2: Render CRT Shader Quad to Canvas
      renderer.setRenderTarget(null);
      renderer.clear(true, true, true);
      renderer.render(postScene, postCamera);
    };

    animationId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      window.removeEventListener('mousemove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('click', onClick);
      window.removeEventListener('resize', scheduleResize);
      window.visualViewport?.removeEventListener('resize', scheduleResize);
      window.removeEventListener('orientationchange', scheduleResize);
      dailyCd3D.dispose();
      vibeCd3D.dispose();
      hudTexture.dispose();
      overlayTexture.dispose();
      hudQuad.geometry.dispose();
      hudMaterial.dispose();
      overlayQuad.geometry.dispose();
      overlayMaterial.dispose();
      postQuad.geometry.dispose();
      crtMaterial.dispose();
      renderTarget.dispose();
      renderer.dispose();
    };
  }, [router]);

  return (
    <div ref={containerRef} className="fixed inset-0 w-full h-full overflow-hidden select-none bg-black">
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none"
        title="#031 WebGL Experience - Right click to save image"
      />
    </div>
  );
}
