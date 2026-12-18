'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface PeelStickerProps {
  imageSrc?: string;
  drawTexture?: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  textureWidth?: number;
  textureHeight?: number;
  fallback: React.ReactNode;
  className?: string;
  curlTop?: number;
  curlBottom?: number;
  peelDelay?: number;
  peelEase?: number;
  hoverEase?: number;
  tiltDeg?: number;
  replayOnScroll?: boolean;
}

const PEEL_VERTEX_SHADER = /* glsl */ `
  uniform float uTiltRad;
  varying vec2 vUv;
  varying vec3 vViewPos;
  varying vec2 vBitangent;

  void main() {
    vUv = uv;
    vec4 viewPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = viewPos.xyz;
    vBitangent = normalize(vec2(-sin(uTiltRad), cos(uTiltRad)));
    gl_Position = projectionMatrix * viewPos;
  }
`;

// Real-time cylinder-roll vinyl sticker peel shader (recreating Ausify's GLSL curl physics)
const PEEL_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tMap;
  uniform float uCurlBottom;
  uniform float uCurlTop;
  uniform float uTransition;
  uniform float uCenterOffsetY;

  varying vec2 vUv;
  varying vec3 vViewPos;
  varying vec2 vBitangent;

  vec4 layerColor(float s, float isTop, vec3 cn, float shade) {
    vec2 suv = vec2(vUv.x, mix(s, 1.0 - s, isTop));
    if (suv.y < 0.0 || suv.y > 1.0) return vec4(0.0);

    vec4 tex = texture2D(tMap, suv);
    if (tex.a < 0.004) return vec4(0.0);

    vec2 curlTilt = vBitangent * cn.x;
    vec3 normal = normalize(vec3(curlTilt, cn.z));

    vec3 lightPos = vec3(0.0, uCenterOffsetY, 2.2);
    vec3 lightDir = normalize(lightPos - vec3(vUv - 0.5, 0.0));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);

    // Diffuse lighting relative to flat face so flat areas retain full vinyl colour
    float diffuse = min(
      mix(0.35, 1.0, max(dot(normal, lightDir), 0.0)) / mix(0.35, 1.0, lightDir.z),
      1.0
    );
    vec3 rgb = tex.rgb * shade * diffuse;

    // Glossy vinyl highlight + subtle fresnel edge sheen
    vec3 halfDir = normalize(lightDir + viewDir);
    float nh = max(dot(normal, halfDir), 0.0);
    float tight = pow(nh, 84.0);
    float broad = pow(nh, 8.0);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
    float gloss = clamp(tight * 0.24 + broad * 0.05 + fresnel * 0.02, 0.0, 0.28);
    rgb = 1.0 - (1.0 - rgb) * (1.0 - gloss);

    // Holographic rainbow sheen across curved sticker roll
    float holoPhase = acos(clamp(nh, 0.0, 1.0)) * 5.0 + (vUv.x + vUv.y) * 0.35;
    vec3 holo = 0.5 + 0.5 * cos(6.2831853 * (holoPhase + vec3(0.0, 0.33, 0.67)));
    float holoAmount = pow(nh, 10.0) * 0.28;
    rgb = 1.0 - (1.0 - rgb) * (1.0 - holo * holoAmount);

    return vec4(rgb * tex.a, tex.a);
  }

  void main() {
    float isTop = step(0.5, vUv.y);
    float curl = mix(uCurlBottom, uCurlTop, isTop);
    vec4 color = vec4(0.0);

    if (curl > 0.001) {
      float flipY = mix(1.0, -1.0, isTop);
      float y = mix(vUv.y, 1.0 - vUv.y, isTop);
      float a = curl * 0.4;
      float R = min(0.07, a * 0.5);
      float thetaMax = a / R;

      if (abs(a - y) <= R) {
        float asinU = asin(clamp((a - y) / R, -1.0, 1.0));
        float thA = 3.14159265 - asinU;
        float thB = asinU < 0.0 ? asinU + 6.2831853 : asinU;

        // Outer rolled surface (closest to viewer)
        float th = -1.0;
        if (thA + 6.2831853 <= thetaMax) th = thA + 6.2831853;
        else if (thA <= thetaMax) th = thA;
        if (th >= 0.0) {
          vec3 cn = vec3(-sin(th) * flipY, 0.0, -cos(th));
          float outerShade = mix(0.84, 1.0, smoothstep(0.0, 1.2, thetaMax - th));
          color += layerColor(a - R * th, isTop, cn, outerShade) * (1.0 - color.a);
        }

        // Inner rolled surface
        float tb = -1.0;
        if (thB + 6.2831853 <= thetaMax) tb = thB + 6.2831853;
        else if (thB <= thetaMax) tb = thB;
        if (tb >= 0.0) {
          vec3 cn = vec3(sin(tb) * flipY, 0.0, cos(tb));
          float innerShade = mix(0.76, 0.96, smoothstep(0.0, 1.2, thetaMax - tb));
          color += layerColor(a - R * tb, isTop, cn, innerShade) * (1.0 - color.a);
        }
      }

      // Remaining flat portion of sticker beneath the curled roll
      if (y >= a) {
        float yEnd = clamp(a - R * sin(thetaMax), a - R, a + R);
        float shadowShade = mix(0.78, 1.0, smoothstep(0.0, 0.12, y - yEnd));
        color += layerColor(y, isTop, vec3(0.0, 0.0, 1.0), shadowShade) * (1.0 - color.a);
      }
    } else {
      color = layerColor(vUv.y, 0.0, vec3(0.0, 0.0, 1.0), 1.0);
    }

    color *= uTransition;
    gl_FragColor = color;
  }
`;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

export default function PeelSticker({
  imageSrc,
  drawTexture,
  textureWidth = 640,
  textureHeight = 640,
  fallback,
  className = '',
  curlTop = 0.72,
  curlBottom = 0.72,
  peelDelay = 450,
  peelEase = 0.055,
  hoverEase = 0.12,
  tiltDeg = 0,
  replayOnScroll = true,
}: PeelStickerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawTextureRef = useRef(drawTexture);
  drawTextureRef.current = drawTexture;

  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas || typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let disposed = false;
    let rafId = 0;
    let peelTimer: ReturnType<typeof setTimeout> | null = null;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);

    // Offscreen 2D canvas used as texture source (renders real Instrument Serif!)
    const texCanvas = document.createElement('canvas');
    texCanvas.width = textureWidth;
    texCanvas.height = textureHeight;
    const texCtx = texCanvas.getContext('2d');

    const paintTexture = () => {
      if (!texCtx || !drawTextureRef.current) return;
      texCtx.clearRect(0, 0, textureWidth, textureHeight);
      drawTextureRef.current(texCtx, textureWidth, textureHeight);
      texture.needsUpdate = true;
    };

    const texture = new THREE.CanvasTexture(texCanvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.premultiplyAlpha = false;
    texture.generateMipmaps = false;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10);
    camera.position.z = 1;

    const material = new THREE.ShaderMaterial({
      vertexShader: PEEL_VERTEX_SHADER,
      fragmentShader: PEEL_FRAGMENT_SHADER,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      uniforms: {
        tMap: { value: texture },
        uCurlBottom: { value: curlBottom },
        uCurlTop: { value: curlTop },
        uTransition: { value: 0 },
        uTiltRad: { value: (tiltDeg * Math.PI) / 180 },
        uCenterOffsetY: { value: 0 },
      },
    });

    const geometry = new THREE.PlaneGeometry(1, 1);
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const syncSize = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        renderer.setSize(rect.width, rect.height, false);
      }
    };
    syncSize();

    if (imageSrc) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (disposed || !texCtx) return;
        texCanvas.width = img.naturalWidth || textureWidth;
        texCanvas.height = img.naturalHeight || textureHeight;
        texCtx.clearRect(0, 0, texCanvas.width, texCanvas.height);
        texCtx.drawImage(img, 0, 0, texCanvas.width, texCanvas.height);
        texture.needsUpdate = true;
        setWebglReady(true);
      };
      img.src = imageSrc;
    } else {
      paintTexture();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          if (!disposed) {
            paintTexture();
            setWebglReady(true);
          }
        });
      } else {
        setWebglReady(true);
      }
    }

    // Peel physics state (mirrors Ausify's mousePeel + peelInView state machine)
    let isInView = false;
    let unpeelActive = false;
    let isPointerInside = false;
    let mouseX = 0.5;
    let mouseY = 0.5;
    let mouseTargetX = 0.5;
    let mouseTargetY = 0.5;
    let curTop = curlTop;
    let curBottom = curlBottom;
    let transition = 0;

    const startPeel = () => {
      if (peelTimer) clearTimeout(peelTimer);
      if (peelDelay <= 0) {
        unpeelActive = true;
      } else {
        peelTimer = setTimeout(() => {
          unpeelActive = true;
        }, peelDelay);
      }
    };

    const stopPeel = () => {
      if (peelTimer) clearTimeout(peelTimer);
      if (replayOnScroll) {
        unpeelActive = false;
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInView = entry.isIntersecting;
        if (isInView) {
          startPeel();
        } else {
          stopPeel();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(host);

    const onPointerMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = 1 - (e.clientY - rect.top) / rect.height; // UV y=1 at top, y=0 at bottom
      const inside = nx >= -0.22 && nx <= 1.22 && ny >= -0.22 && ny <= 1.22;
      isPointerInside = inside;
      if (inside) {
        mouseTargetX = nx;
        mouseTargetY = ny;
      }
    };

    const onPointerLeave = () => {
      isPointerInside = false;
    };

    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(host);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    host.addEventListener('pointerleave', onPointerLeave);

    const animate = () => {
      if (disposed) return;

      // Update light vertical angle subtly from viewport scroll position
      const rect = host.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const centerRatio = ((rect.top + rect.height / 2) / vh - 0.5) * -1.4;
      material.uniforms.uCenterOffsetY.value = centerRatio;

      // Smooth fade-in
      const targetTrans = isInView ? 1 : 0.25;
      transition += (targetTrans - transition) * 0.12;
      material.uniforms.uTransition.value = transition;

      // Smooth pointer tracking
      mouseX += (mouseTargetX - mouseX) * 0.16;
      mouseY += (mouseTargetY - mouseY) * 0.16;

      let targetTop = curlTop;
      let targetBottom = curlBottom;
      let ease = peelEase;

      if (unpeelActive) {
        if (isPointerInside) {
          // Exact Ausify mouse hover curl formula: curls the edge nearest the cursor
          const xFactor = 1 - smoothstep(0, 0.3, Math.max(0, -mouseX, mouseX - 1));
          const edgeFactor = (dist: number) => (1 - smoothstep(0, 0.5, dist)) * xFactor;
          targetTop = curlTop * edgeFactor(Math.abs(mouseY - 1));
          targetBottom = curlBottom * edgeFactor(Math.abs(mouseY));
          ease = hoverEase;
        } else {
          // Unpeel smoothly flat onto the page
          targetTop = 0;
          targetBottom = 0;
          ease = peelEase;
        }
      } else {
        // Curled state before scrolling into view
        targetTop = curlTop;
        targetBottom = curlBottom;
        ease = 0.1;
      }

      curTop += (targetTop - curTop) * ease;
      curBottom += (targetBottom - curBottom) * ease;
      if (curTop < 0.0008 && targetTop === 0) curTop = 0;
      if (curBottom < 0.0008 && targetBottom === 0) curBottom = 0;

      material.uniforms.uCurlTop.value = curTop;
      material.uniforms.uCurlBottom.value = curBottom;

      if (isInView || transition > 0.02) {
        renderer.render(scene, camera);
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (peelTimer) clearTimeout(peelTimer);
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      geometry.dispose();
      material.dispose();
      texture.dispose();
      renderer.dispose();
    };
  }, [imageSrc, curlTop, curlBottom, peelDelay, peelEase, hoverEase, tiltDeg, replayOnScroll, textureWidth, textureHeight]);

  return (
    <div ref={hostRef} className={`relative ${className}`}>
      {/* Crisp SVG fallback (hidden smoothly once WebGL sticker canvas is ready) */}
      <div
        className={`h-full w-full transition-opacity duration-300 ${
          webglReady ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        {fallback}
      </div>

      {/* Real-time WebGL Vinyl Cylinder-Curl Sticker Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300 ${
          webglReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
