'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useRouter } from 'next/navigation';
import { CrtShader } from './CrtEffect';
import { HudRenderer } from '@/lib/hudRenderer';
import { createCdJewelCase, updateCdJewelCaseAnimation } from '@/lib/cdCase3D';
import { sound } from '@/lib/audio';

interface RetroCanvasProps {
  onOpenLetter: () => void;
  onOpenVibe: () => void;
  onOpenAbout: () => void;
  onOpenVideo: () => void;
  onOpenWho: () => void;
  onOpenPrivacy: () => void;
  onOpenStatus: () => void;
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 1. WebGL Renderer with preserveDrawingBuffer enabled (for native "Save image as...")
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(dpr);
    renderer.autoClear = false;

    // 2. 2D HUD Canvas & Overlay Canvas (3D CDs render between HUD base and overlays!)
    const hudRenderer = new HudRenderer();
    hudRenderer.render2DCds = false;
    hudRenderer.separateOverlayLayer = true;
    hudRenderer.resize(width, height, dpr);

    const hudTexture = new THREE.CanvasTexture(hudRenderer.canvas);
    hudTexture.minFilter = THREE.LinearFilter;
    hudTexture.magFilter = THREE.LinearFilter;

    const overlayTexture = new THREE.CanvasTexture(hudRenderer.overlayCanvas);
    overlayTexture.minFilter = THREE.LinearFilter;
    overlayTexture.magFilter = THREE.LinearFilter;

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

    // 2B. True 3D Perspective Scene for Ausify-style Floating & Rocking CD Jewel Cases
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

    // 3. Post-Processing Pipeline (FBO + CRT Shader Quad)
    const createRenderTarget = (w: number, h: number) =>
      new THREE.WebGLRenderTarget(w * dpr, h * dpr, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        samples: 4,
      });

    let renderTarget = createRenderTarget(width, height);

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

    // 4. Mouse Interaction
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
          // Clicked inside card background, do not close
          return;
        }

        // Check dynamic link from creditConfig
        const dynamicUrl = hudRenderer.getLinkUrl(hit);
        if (dynamicUrl) {
          window.open(dynamicUrl, '_blank');
          return;
        }

        if (hit === 'linkEd') {
          window.open('https://ed.studio/?utm_source=ausify.com', '_blank');
          return;
        }
        if (hit === 'linkBureau') {
          window.open('https://bureauofeverything.com', '_blank');
          return;
        }
        if (hit === 'linkLevelTwo') {
          window.open('https://www.leveltwo.com.au/', '_blank');
          return;
        }
        if (hit === 'linkDisco') {
          window.open('https://www.disco.ac/', '_blank');
          return;
        }
        if (hit === 'linkMusicAus') {
          window.open('https://creative.gov.au/music-australia', '_blank');
          return;
        }
        if (hit === 'linkPrivacyHere') {
          window.open(
            hudRenderer.privacyConfig.url ||
              'https://creative.gov.au/about-us/corporate-documents/policies/privacy',
            '_blank'
          );
          return;
        }

        // 2. Standard HUD Hits
        if (hit === 'logo') {
          sound.playGlitch();
          router.push('/');
        }
        else if (hit === 'whatIsAusify') onOpenAbout();
        else if (hit === 'dailyCd') {
          sound.playChime();
          router.push('/daily');
        } else if (hit === 'vibeCd') {
          sound.playChime([587.33, 739.99, 880.0, 1174.66]);
          router.push('/memories');
        } else if (hit === 'watchVideo') onOpenVideo();
        else if (hit === 'whoMadeThis') {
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

    // 5. Resize handler
    const onResize = () => {
      const size = getViewportSize();
      if (!size.width || !size.height) return;
      width = size.width;
      height = size.height;

      mainCamera.left = -width / 2;
      mainCamera.right = width / 2;
      mainCamera.top = height / 2;
      mainCamera.bottom = -height / 2;
      mainCamera.updateProjectionMatrix();

      hudQuad.geometry.dispose();
      hudQuad.geometry = new THREE.PlaneGeometry(width, height);
      overlayQuad.geometry.dispose();
      overlayQuad.geometry = new THREE.PlaneGeometry(width, height);
      hudRenderer.resize(width, height, dpr);

      cdCamera.aspect = width / Math.max(1, height);
      cdCamera.position.z = calcCdCameraZ(height);
      cdCamera.updateProjectionMatrix();

      renderer.setSize(width, height);
      renderTarget.dispose();
      renderTarget = createRenderTarget(width, height);
      crtMaterial.uniforms.tDiffuse.value = renderTarget.texture;
      crtMaterial.uniforms.uResolution.value.set(width * dpr, height * dpr);
    };

    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    // 6. Render Loop
    let animationId: number;

    const animate = (currentTime: number) => {
      animationId = requestAnimationFrame(animate);

      const time = currentTime * 0.001;

      // Update 2D Canvas Scene (Base HUD + Overlay)
      hudRenderer.render(width, height, time);
      hudTexture.needsUpdate = true;

      // Update 3D CD Jewel Cases (Ausify-style 3D floating, multi-axis rocking & hover tilt)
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
      cancelAnimationFrame(animationId);
      window.removeEventListener('mousemove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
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
      renderer.dispose();
      renderTarget.dispose();
    };
  }, [
    onOpenLetter,
    onOpenVibe,
    onOpenAbout,
    onOpenVideo,
    onOpenWho,
    onOpenPrivacy,
    onOpenStatus,
  ]);

  return (
    <div ref={containerRef} className="fixed inset-0 w-full h-full overflow-hidden select-none bg-black">
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none"
        title="Ausify WebGL Experience - Right click to save image"
      />
    </div>
  );
}
