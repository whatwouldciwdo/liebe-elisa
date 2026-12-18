'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from '@/lib/audio';

type EnvelopePhase = 'front' | 'flipping' | 'tearing' | 'opening' | 'rising' | 'entering' | 'done';

interface EnvelopeIntroProps {
  isOpen: boolean;
  onFinish: () => void;
  stickerSrc?: string;
  recipient?: string;
  sender?: string;
}

const MONO_FONT =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
const SERIF_FONT = "'Instrument Serif', Georgia, serif";

// Exact interlocking jagged tear seam polygons (pixel-seamless when sealed)
const LEFT_TEAR_CLIP =
  'polygon(0% 0%, 51.5% 0%, 47.5% 14%, 53% 28%, 46.5% 43%, 53.5% 58%, 47% 72%, 52.5% 86%, 48.5% 100%, 0% 100%)';
const RIGHT_TEAR_CLIP =
  'polygon(51.5% 0%, 100% 0%, 100% 100%, 48.5% 100%, 52.5% 86%, 47% 72%, 53.5% 58%, 46.5% 43%, 53% 28%, 47.5% 14%)';

// Deterministic pink holographic foil flecks bursting from the rip seam
const TEAR_FLECKS = [
  { tx: '-54px', ty: '-44px', rot: '-140deg', color: '#FF7FEC', w: 7, h: 4, top: '20%' },
  { tx: '58px', ty: '-38px', rot: '165deg', color: '#ff49c9', w: 6, h: 4, top: '24%' },
  { tx: '-70px', ty: '-8px', rot: '-95deg', color: '#ffffff', w: 5, h: 3, top: '42%' },
  { tx: '72px', ty: '-12px', rot: '110deg', color: '#ffc8f5', w: 8, h: 4, top: '46%' },
  { tx: '-46px', ty: '34px', rot: '-170deg', color: '#FF7FEC', w: 6, h: 3, top: '64%' },
  { tx: '52px', ty: '38px', rot: '130deg', color: '#f472b6', w: 6, h: 4, top: '68%' },
  { tx: '-28px', ty: '-62px', rot: '-120deg', color: '#e879f9', w: 5, h: 5, top: '12%' },
  { tx: '30px', ty: '54px', rot: '150deg', color: '#ffffff', w: 5, h: 3, top: '82%' },
  { tx: '-62px', ty: '18px', rot: '-80deg', color: '#ff5cd6', w: 6, h: 3, top: '54%' },
  { tx: '64px', ty: '14px', rot: '95deg', color: '#ffd6f6', w: 6, h: 4, top: '34%' },
];

const INITIAL_ROT = { x: 6, y: -5 };

const FLOWER_ASSETS = [
  '/flowers/flowers-1.webp',
  '/flowers/flowers-2.webp',
  '/flowers/flowers-3.webp',
  '/flowers/flowers-4.webp',
  '/flowers/flowers-5.webp',
  '/flowers/flowers-6.webp',
];

interface IntroFlower {
  id: string;
  src: string;
  side: 'left' | 'right';
  xPct: number;
  yPct: number;
  baseRot: number;
  spinDeg: number;
  spinDir: 1 | -1;
  sizeClass: string;
  desktopOnly?: boolean;
  floatDelay: string;
}

const DEFAULT_FLOWER_SLOTS: IntroFlower[] = [
  {
    id: 'fl-tl',
    src: FLOWER_ASSETS[0],
    side: 'left',
    xPct: 11,
    yPct: 13,
    baseRot: -14,
    spinDeg: 0,
    spinDir: 1,
    sizeClass: 'w-[72px] sm:w-[96px] lg:w-[118px]',
    floatDelay: '0s',
  },
  {
    id: 'fl-ml',
    src: FLOWER_ASSETS[1],
    side: 'left',
    xPct: 7,
    yPct: 50,
    baseRot: 12,
    spinDeg: 0,
    spinDir: -1,
    sizeClass: 'w-[100px] lg:w-[126px]',
    desktopOnly: true,
    floatDelay: '-1.6s',
  },
  {
    id: 'fl-bl',
    src: FLOWER_ASSETS[2],
    side: 'left',
    xPct: 13,
    yPct: 82,
    baseRot: -8,
    spinDeg: 0,
    spinDir: 1,
    sizeClass: 'w-[70px] sm:w-[94px] lg:w-[114px]',
    floatDelay: '-3.1s',
  },
  {
    id: 'fl-tr',
    src: FLOWER_ASSETS[3],
    side: 'right',
    xPct: 11,
    yPct: 14,
    baseRot: 16,
    spinDeg: 0,
    spinDir: -1,
    sizeClass: 'w-[72px] sm:w-[96px] lg:w-[118px]',
    floatDelay: '-0.8s',
  },
  {
    id: 'fl-mr',
    src: FLOWER_ASSETS[4],
    side: 'right',
    xPct: 7,
    yPct: 51,
    baseRot: -15,
    spinDeg: 0,
    spinDir: 1,
    sizeClass: 'w-[98px] lg:w-[124px]',
    desktopOnly: true,
    floatDelay: '-2.3s',
  },
  {
    id: 'fl-br',
    src: FLOWER_ASSETS[5],
    side: 'right',
    xPct: 13,
    yPct: 81,
    baseRot: 11,
    spinDeg: 0,
    spinDir: -1,
    sizeClass: 'w-[70px] sm:w-[94px] lg:w-[114px]',
    floatDelay: '-3.8s',
  },
];

function createRandomizedFlowers(): IntroFlower[] {
  const pool = [...FLOWER_ASSETS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return DEFAULT_FLOWER_SLOTS.map((slot, idx) => ({
    ...slot,
    src: pool[idx],
    xPct: clamp(slot.xPct + (Math.random() - 0.5) * 4.5, 5, 16),
    yPct: clamp(
      slot.yPct + (Math.random() - 0.5) * (slot.desktopOnly ? 10 : 6),
      slot.desktopOnly ? 42 : slot.yPct < 50 ? 9 : 77,
      slot.desktopOnly ? 58 : slot.yPct < 50 ? 18 : 86
    ),
    baseRot: Math.round((Math.random() - 0.5) * 48),
    spinDeg: 0,
    spinDir: Math.random() < 0.5 ? 1 : -1,
  }));
}

function isAngleBackFacing(degY: number): boolean {
  const norm = ((degY % 360) + 360) % 360;
  return norm > 90 && norm < 270;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export default function EnvelopeIntro({
  isOpen,
  onFinish,
  stickerSrc = '/sticker-031-slime.png',
  recipient = 'Elisa',
  sender = 'Zuppy',
}: EnvelopeIntroProps) {
  const [phase, setPhase] = useState<EnvelopePhase>('front');
  const [rot, setRot] = useState(INITIAL_ROT);
  const [hoverTilt, setHoverTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [isGrabbing, setIsGrabbing] = useState(false);
  const [isGliding, setIsGliding] = useState(false);
  const [showBackSide, setShowBackSide] = useState(false);
  const [targetBackY, setTargetBackY] = useState(180);
  const [flipDurationMs, setFlipDurationMs] = useState(780);
  const [flowers, setFlowers] = useState<IntroFlower[]>(DEFAULT_FLOWER_SLOTS);
  const [poppedFlowerId, setPoppedFlowerId] = useState<string | null>(null);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rafRef = useRef<number | null>(null);
  const rotRef = useRef(INITIAL_ROT);
  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTime: 0,
    totalMove: 0,
    vx: 0,
    vy: 0,
  });

  const cancelInertia = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsGliding(false);
  }, []);

  // Reset cleanly whenever re-opened (e.g. Replay Envelope)
  useEffect(() => {
    if (isOpen) {
      cancelInertia();
      rotRef.current = { ...INITIAL_ROT };
      setPhase('front');
      setRot(INITIAL_ROT);
      setHoverTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
      setIsGrabbing(false);
      setIsGliding(false);
      setShowBackSide(false);
      setTargetBackY(180);
      setFlipDurationMs(780);
      setFlowers(createRandomizedFlowers());
      setPoppedFlowerId(null);
    }
    return () => {
      cancelInertia();
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, [isOpen, cancelInertia]);

  // Lock page scroll while envelope overlay is visible
  useEffect(() => {
    if (!isOpen || phase === 'done') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, phase]);

  // Keyboard Escape shortcut to skip cleanly
  useEffect(() => {
    if (!isOpen || phase !== 'front') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        sound.playEnvelopeFlip();
        setPhase('done');
        onFinish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, phase, onFinish]);

  // Periodically spin ONE random visible flower on its own (calm, organic, never all at once)
  useEffect(() => {
    if (!isOpen || phase !== 'front') return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastId: string | null = null;

    const scheduleNextSpin = (delayMs: number) => {
      timer = setTimeout(() => {
        const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
        setFlowers((prev) => {
          const candidates = prev.filter(
            (fl) => (isDesktop || !fl.desktopOnly) && fl.id !== lastId
          );
          if (candidates.length === 0) return prev;
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          lastId = pick.id;
          return prev.map((fl) =>
            fl.id === pick.id
              ? { ...fl, spinDeg: fl.spinDeg + 360 * fl.spinDir }
              : fl
          );
        });
        scheduleNextSpin(2400 + Math.random() * 2000);
      }, delayMs);
    };

    scheduleNextSpin(1300 + Math.random() * 700);

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isOpen, phase]);

  const triggerOpenSequence = useCallback(() => {
    if (phase !== 'front') return;

    cancelInertia();
    setHoverTilt({ rx: 0, ry: 0, gx: 68, gy: 38 });
    setIsGrabbing(false);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    sound.playEnvelopeFlip();

    if (prefersReduced) {
      setPhase('entering');
      const t = setTimeout(() => {
        setPhase('done');
        onFinish();
      }, 240);
      timersRef.current.push(t);
      return;
    }

    const currentY = rotRef.current.y;
    const backAlreadyVisible = isAngleBackFacing(currentY);

    // Choose nearest back-facing 180 + 360*k angle (default +180deg when untouched near front)
    const destBackY =
      Math.abs(currentY) < 18
        ? 180
        : Math.round((currentY - 180) / 360) * 360 + 180;

    const totalDelta = Math.abs(destBackY - currentY);
    const flipMs = backAlreadyVisible
      ? Math.max(240, Math.min(460, Math.round(totalDelta * 4.5 + 160)))
      : 780;

    setTargetBackY(destBackY);
    setFlipDurationMs(flipMs);
    setPhase('flipping');

    // If flipping from front -> back, swap face visibility at exact 90deg edge-on crossing
    if (!backAlreadyVisible) {
      const normY = ((currentY % 360) + 360) % 360;
      const distFromFront = normY <= 90 ? normY : 360 - normY;
      const signedToDest = destBackY - currentY;
      const movingToward90 =
        (normY <= 90 && signedToDest > 0) || (normY >= 270 && signedToDest < 0);
      const degToEdgeOn = movingToward90 ? 90 - distFromFront : 90 + distFromFront;
      const frac = clamp(degToEdgeOn / Math.max(1, totalDelta), 0.08, 0.92);
      // Exact inverse of symmetric sine ease-in-out 0.5*(1 - cos(pi*u)) = frac
      const u = Math.acos(1 - 2 * frac) / Math.PI;
      const midFlipMs = Math.round(flipMs * u);

      const tMidFlip = setTimeout(() => {
        setShowBackSide(true);
      }, midFlipMs);
      timersRef.current.push(tMidFlip);
    } else {
      setShowBackSide(true);
    }

    // Hold briefly after flip finishes so the pink holographic #031 seal shines clearly
    const holdAfterFlipMs = backAlreadyVisible ? 220 : 340;
    const tearAt = flipMs + holdAfterFlipMs;
    const openAt = tearAt + 480;
    const riseAt = openAt + 460;
    const enterAt = riseAt + 920;
    const doneAt = enterAt + 520;

    const tTear = setTimeout(() => {
      setPhase('tearing');
      sound.playStickerRip();
    }, tearAt);

    const tOpen = setTimeout(() => {
      setPhase('opening');
      sound.playFlapOpen();
    }, openAt);

    const tRise = setTimeout(() => {
      setPhase('rising');
      sound.playCardSlideAndChime();
    }, riseAt);

    const tEnter = setTimeout(() => {
      setPhase('entering');
    }, enterAt);

    const tDone = setTimeout(() => {
      setPhase('done');
      onFinish();
    }, doneAt);

    timersRef.current.push(tTear, tOpen, tRise, tEnter, tDone);
  }, [phase, cancelInertia, onFinish]);

  const startInertiaGlide = useCallback(() => {
    cancelInertia();
    setIsGliding(true);
    const step = () => {
      const d = dragRef.current;
      d.vx *= 0.92;
      d.vy *= 0.92;

      if (Math.abs(d.vx) < 0.06 && Math.abs(d.vy) < 0.06) {
        rafRef.current = null;
        setIsGliding(false);
        return;
      }

      const nextY = rotRef.current.y + d.vx;
      const nextX = clamp(rotRef.current.x + d.vy, -42, 42);
      rotRef.current = { x: nextX, y: nextY };
      setRot({ x: nextX, y: nextY });
      setShowBackSide(isAngleBackFacing(nextY));
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [cancelInertia]);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'front' || dragRef.current.active || isGliding || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - ny) * 10;
    const rawRy = (nx - 0.5) * 10;
    const baseBack = isAngleBackFacing(rotRef.current.y);
    const ry = isAngleBackFacing(rotRef.current.y + rawRy) === baseBack ? rawRy : 0;
    setHoverTilt({
      rx,
      ry,
      gx: Math.round(nx * 100),
      gy: Math.round(ny * 100),
    });
  };

  const handleStagePointerLeave = () => {
    if (phase !== 'front' || dragRef.current.active) return;
    setHoverTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
    setShowBackSide(isAngleBackFacing(rotRef.current.y));
  };

  const handleEnvelopePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'front') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    cancelInertia();
    e.currentTarget.setPointerCapture(e.pointerId);

    // Fold any subtle hover tilt cleanly into base rotation before dragging so there is zero jump
    if (hoverTilt.rx !== 0 || hoverTilt.ry !== 0) {
      const merged = {
        x: clamp(rotRef.current.x + hoverTilt.rx, -42, 42),
        y: rotRef.current.y + hoverTilt.ry,
      };
      rotRef.current = merged;
      setRot(merged);
      setHoverTilt((prev) => ({ ...prev, rx: 0, ry: 0 }));
    }

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      startTime: performance.now(),
      totalMove: 0,
      vx: 0,
      vy: 0,
    };
    setIsGrabbing(true);
  };

  const handleEnvelopePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (phase !== 'front' || !d.active || d.pointerId !== e.pointerId) return;

    const dx = e.clientX - d.lastX;
    const dy = e.clientY - d.lastY;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.totalMove += Math.hypot(dx, dy);

    const deltaY = dx * 0.58;
    const deltaX = -dy * 0.42;
    d.vx = d.vx * 0.35 + deltaY * 0.65;
    d.vy = d.vy * 0.35 + deltaX * 0.65;

    const nextY = rotRef.current.y + deltaY;
    const nextX = clamp(rotRef.current.x + deltaX, -42, 42);
    rotRef.current = { x: nextX, y: nextY };
    setRot({ x: nextX, y: nextY });
    setShowBackSide(isAngleBackFacing(nextY));
  };

  const handleEnvelopePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;

    d.active = false;
    setIsGrabbing(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const elapsed = performance.now() - d.startTime;
    const isTap = d.totalMove < 9 && elapsed < 420;

    if (isTap) {
      triggerOpenSequence();
      return;
    }

    // Was a drag/spin: do NOT open, glide smoothly with inertia
    if (Math.abs(d.vx) > 0.25 || Math.abs(d.vy) > 0.25) {
      startInertiaGlide();
    }
  };

  const handleEnvelopePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;
    setIsGrabbing(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleEnvelopeKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (phase !== 'front') return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerOpenSequence();
    }
  };

  const handleSpinFlower = (idx: number, id: string) => {
    if (phase !== 'front') return;
    sound.playFlowerSpin(idx);
    setFlowers((prev) =>
      prev.map((fl) =>
        fl.id === id ? { ...fl, spinDeg: fl.spinDeg + 360 * fl.spinDir } : fl
      )
    );
    setPoppedFlowerId(id);
    const tPop = setTimeout(() => {
      setPoppedFlowerId((curr) => (curr === id ? null : curr));
    }, 220);
    timersRef.current.push(tPop);
  };

  if (!isOpen || phase === 'done') return null;

  const isStarted = phase !== 'front';
  const isTorn =
    phase === 'tearing' || phase === 'opening' || phase === 'rising' || phase === 'entering';
  const isFlapOpen = phase === 'opening' || phase === 'rising' || phase === 'entering';
  const isCardRising = phase === 'rising' || phase === 'entering';
  const isEntering = phase === 'entering';

  const effectiveRotX = phase === 'front' ? clamp(rot.x + hoverTilt.rx, -46, 46) : 6;
  const effectiveRotY = phase === 'front' ? rot.y + hoverTilt.ry : targetBackY;

  // Dynamic pink hologram foil shimmer driven by live 3D angle + pointer light
  const backRelY = ((((effectiveRotY - 180) % 360) + 540) % 360) - 180;
  const foilAngle = 112 + backRelY * 1.15 + (hoverTilt.gx - 50) * 0.5;
  const specX = clamp(50 + backRelY * 0.75 + (hoverTilt.gx - 50) * 0.4, 8, 92);
  const specY = clamp(50 - effectiveRotX * 1.0 + (hoverTilt.gy - 50) * 0.4, 8, 92);

  const getEnvelopeTransform = () => {
    if (phase === 'front') {
      return `rotateX(${effectiveRotX.toFixed(1)}deg) rotateY(${effectiveRotY.toFixed(1)}deg)`;
    }
    if (phase === 'flipping') {
      return `rotateX(6deg) rotateY(${targetBackY}deg) translate3d(0, -4px, 20px)`;
    }
    if (phase === 'tearing') {
      return `rotateX(4deg) rotateY(${targetBackY}deg) translate3d(0, 0, 10px)`;
    }
    if (phase === 'opening' || phase === 'rising') {
      return `rotateX(6deg) rotateY(${targetBackY}deg) translate3d(0, 74px, 0) scale(0.92)`;
    }
    return `rotateX(0deg) rotateY(${targetBackY}deg) translate3d(0, 56px, 50px) scale(1.02)`;
  };

  const getEnvelopeTransition = () => {
    if (phase === 'front') {
      return isGrabbing || isGliding ? 'none' : 'transform 140ms ease-out';
    }
    if (phase === 'flipping') {
      return `transform ${flipDurationMs}ms cubic-bezier(0.45, 0, 0.55, 1)`;
    }
    if (phase === 'tearing') return 'transform 420ms ease-out';
    if (phase === 'opening' || phase === 'rising') {
      return 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1)';
    }
    return 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)';
  };

  const renderPinkHoloSealHalf = (side: 'left' | 'right') => {
    const clip = side === 'left' ? LEFT_TEAR_CLIP : RIGHT_TEAR_CLIP;
    const tornTransform =
      side === 'left'
        ? 'translate3d(-66px, -16px, 0) rotate(-17deg) scale(1.02)'
        : 'translate3d(68px, 14px, 0) rotate(15deg) scale(1.02)';

    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          clipPath: clip,
          WebkitClipPath: clip,
          transform: isTorn ? tornTransform : 'translate3d(0, 0, 0) rotate(0deg) scale(1)',
          opacity: isFlapOpen ? 0 : isTorn ? 0.14 : 1,
          transition:
            'transform 540ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease-out 140ms',
        }}
      >
        {/* Base #031 Slime Sticker shifted specifically to vibrant pink (#FF7FEC) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={stickerSrc}
          alt=""
          width={1035}
          height={376}
          draggable={false}
          className="block h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.28)]"
          style={{
            filter: 'hue-rotate(262deg) saturate(1.42) brightness(0.97)',
          }}
        />

        {/* Masked Pink Iridescent Holographic Foil Sheen */}
        <div
          className="animate-holo-sweep absolute inset-0 mix-blend-screen"
          style={{
            WebkitMaskImage: `url(${stickerSrc})`,
            maskImage: `url(${stickerSrc})`,
            WebkitMaskSize: 'contain',
            maskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            maskPosition: 'center',
            backgroundImage: `linear-gradient(${foilAngle.toFixed(1)}deg,
              rgba(255, 58, 178, 0.68) 0%,
              rgba(255, 127, 236, 0.74) 22%,
              rgba(255, 224, 248, 0.86) 44%,
              rgba(232, 121, 249, 0.66) 66%,
              rgba(255, 92, 205, 0.74) 84%,
              rgba(192, 132, 252, 0.62) 100%)`,
          }}
        />

        {/* Crisp pearl-pink specular gloss highlight */}
        <div
          className="absolute inset-0 mix-blend-overlay opacity-80"
          style={{
            WebkitMaskImage: `url(${stickerSrc})`,
            maskImage: `url(${stickerSrc})`,
            WebkitMaskSize: 'contain',
            maskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            maskPosition: 'center',
            background: `radial-gradient(circle at ${specX.toFixed(0)}% ${specY.toFixed(0)}%, rgba(255,245,253,0.92) 0%, rgba(255,165,240,0.32) 32%, rgba(255,127,236,0) 64%)`,
          }}
        />
      </div>
    );
  };

  return (
    <div
      onPointerMove={handleStagePointerMove}
      onPointerLeave={handleStagePointerLeave}
      role="dialog"
      aria-modal="true"
      aria-label={`Birthday envelope for ${recipient}`}
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden bg-black px-4 select-none touch-none transition-all duration-500 ${isEntering ? 'opacity-0 scale-110 pointer-events-none' : 'opacity-100 scale-100'
        }`}
    >
      {/* Subtle pink-tinted studio ambient spotlight behind the white 3D envelope */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 58% 48% at 50% 48%, rgba(255, 127, 236, 0.16) 0%, rgba(255, 180, 245, 0.05) 42%, rgba(0, 0, 0, 0) 76%)',
        }}
      />

      {/* Subtle fine analog grain */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.8) 0.55px, transparent 0.55px)',
          backgroundSize: '5px 5px',
        }}
      />

      {/* Interactive Floating Flowers Flanking Left & Right (Tap to Spin!) */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 transition-all duration-500 ${isStarted ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
          }`}
      >
        {flowers.map((fl, idx) => {
          const isPopped = poppedFlowerId === fl.id;
          return (
            <div
              key={fl.id}
              className={`${fl.desktopOnly ? 'hidden md:block' : 'block'} absolute`}
              style={{
                top: `${fl.yPct.toFixed(1)}%`,
                left: fl.side === 'left' ? `${fl.xPct.toFixed(1)}%` : undefined,
                right: fl.side === 'right' ? `${fl.xPct.toFixed(1)}%` : undefined,
                transform:
                  fl.side === 'right'
                    ? 'translate(50%, -50%)'
                    : 'translate(-50%, -50%)',
              }}
            >
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSpinFlower(idx, fl.id);
                }}
                disabled={isStarted}
                aria-label="Spin flower"
                className={`${fl.sizeClass} pointer-events-auto aspect-square cursor-pointer rounded-full p-1 transition-opacity duration-300 hover:opacity-100 opacity-90 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF7FEC]`}
              >
                <div
                  className="h-full w-full"
                  style={{
                    transform: `rotate(${fl.baseRot + fl.spinDeg}deg) scale(${isPopped ? 1.15 : 1})`,
                    transition:
                      'transform 960ms cubic-bezier(0.22, 1.12, 0.36, 1)',
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fl.src}
                    alt=""
                    width={560}
                    height={560}
                    draggable={false}
                    className="block h-full w-full object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.65)]"
                  />
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {/* 3D Perspective Stage */}
      <div
        className="relative z-20 flex flex-col items-center"
        style={{ perspective: '1400px' }}
      >
        <div
          className={phase === 'front' ? 'animate-envelope-float' : ''}
          style={{
            animationPlayState: isGrabbing ? 'paused' : 'running',
          }}
        >
          <button
            type="button"
            onPointerDown={handleEnvelopePointerDown}
            onPointerMove={handleEnvelopePointerMove}
            onPointerUp={handleEnvelopePointerUp}
            onPointerCancel={handleEnvelopePointerCancel}
            onKeyDown={handleEnvelopeKeyDown}
            disabled={phase !== 'front'}
            aria-label={`Drag to spin or tap to open ${recipient}'s birthday envelope`}
            className={`group relative block w-[min(90vw,460px)] aspect-[16/10.5] touch-none text-left focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#FF7FEC] disabled:cursor-default ${phase === 'front' ? (isGrabbing ? 'cursor-grabbing' : 'cursor-grab') : ''
              }`}
            style={{
              transformStyle: 'preserve-3d',
              transform: getEnvelopeTransform(),
              transition: getEnvelopeTransition(),
            }}
          >
            {/* ================================================================= */}
            {/* FRONT SIDE OF WHITE ENVELOPE (Initial facing side, flips away!)   */}
            {/* ================================================================= */}
            <div
              className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[4px] border border-black/15 p-5 sm:p-6 text-black shadow-[0_32px_80px_rgba(0,0,0,0.88),0_0_48px_rgba(255,127,236,0.1)] transition-shadow duration-300 group-hover:shadow-[0_36px_88px_rgba(0,0,0,0.92),0_0_58px_rgba(255,127,236,0.22)]"
              style={{
                background:
                  'linear-gradient(155deg, #ffffff 0%, #f7f5f0 56%, #ebe7df 100%)',
                transform: 'translateZ(2px)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                visibility: showBackSide ? 'hidden' : 'visible',
              }}
            >
              {/* Subtle cotton-paper inset frame */}
              <div className="pointer-events-none absolute inset-[10px] rounded-[2px] border border-black/[0.07]" />

              {/* Subtle paper grain texture */}
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.045]"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(0,0,0,0.85) 0.5px, transparent 0.5px)',
                  backgroundSize: '6px 6px',
                }}
              />

              {/* Top Row: Return Mark + Sunflower Postage Stamp & Postmark */}
              <div className="relative z-10 flex items-start justify-between">
                <div
                  className="flex flex-col uppercase"
                  style={{ fontFamily: MONO_FONT }}
                >
                  <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.18em] text-black/80">
                    FROM: {sender}
                  </span>
                </div>

                {/* Vintage Indonesian Sunflower Postage Stamp with wavy ink postmark */}
                <div className="relative flex items-center">
                  <svg
                    viewBox="0 0 64 28"
                    className="pointer-events-none relative z-10 -mr-3 h-6 w-12 sm:w-14 text-black/30"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 7 C12 2, 22 12, 32 7 C42 2, 52 12, 62 7"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M2 14 C12 9, 22 19, 32 14 C42 9, 52 19, 62 14"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M2 21 C12 16, 22 26, 32 21 C42 16, 52 26, 62 21"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                  </svg>

                  <div className="relative w-[78px] sm:w-[92px] aspect-[300/182] rotate-[2deg] transition-transform duration-300 group-hover:scale-105">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/stamp-sunflower.webp"
                      alt="Bunga Matahari Indonesia postage stamp"
                      width={300}
                      height={182}
                      loading="eager"
                      fetchPriority="high"
                      draggable={false}
                      className="block h-full w-full object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.22)]"
                    />
                  </div>
                </div>
              </div>

              {/* Center Editorial Recipient Address */}
              <div className="relative z-10 my-auto flex flex-col items-center text-center">
                <span
                  className="text-[10px] font-medium uppercase tracking-[0.26em] text-black/60"
                  style={{ fontFamily: MONO_FONT }}
                >
                  FOR
                </span>
                <p
                  className="mt-1 text-[52px] sm:text-[64px] italic leading-[0.95] text-black"
                  style={{ fontFamily: SERIF_FONT }}
                >
                  {recipient}
                </p>
              </div>

              {/* Bottom Strip */}
              <div
                className="relative z-10 flex items-center justify-end text-[9px] sm:text-[10px] font-medium uppercase tracking-[0.18em] text-black/60"
                style={{ fontFamily: MONO_FONT }}
              >
                <span>2027</span>
              </div>
            </div>

            {/* ================================================================= */}
            {/* BACK SIDE OF WHITE ENVELOPE (Pink Holo #031 Seal + 3D Open Flap!) */}
            {/* ================================================================= */}
            <div
              className="absolute inset-0"
              style={{
                transformStyle: 'preserve-3d',
                transform: 'rotateY(180deg) translateZ(2px)',
                visibility: showBackSide ? 'visible' : 'hidden',
              }}
            >
              {/* 1. ENVELOPE BACK SHELL & STUDIO SHADOW */}
              <div
                className="absolute inset-0 rounded-[4px] border border-black/15 bg-[#dfdcd5] shadow-[0_32px_80px_rgba(0,0,0,0.88),0_0_48px_rgba(255,127,236,0.12)]"
                style={{
                  transform: 'translateZ(0px)',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
              />

              {/* 2. INNER BIRTHDAY INVITATION CARD (Glides smoothly upward out of the pocket!) */}
              <div
                className="pointer-events-none absolute inset-x-[5%] top-[6%] bottom-[6%] z-10 flex flex-col items-center justify-between overflow-hidden rounded-[2px] border border-black/75 px-5 py-5 text-center text-black shadow-[0_14px_30px_rgba(0,0,0,0.34)]"
                style={{
                  backgroundColor: '#daff00',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: isCardRising
                    ? 'translate3d(0, -78%, 5px) scale(1.02)'
                    : 'translate3d(0, 6%, 5px) scale(0.96)',
                  opacity: isFlapOpen ? 1 : 0,
                  transition:
                    'transform 880ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease-out',
                }}
              >
                {/* Subtle analog speckles matching the onboarding sticker aesthetic */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.12] mix-blend-multiply"
                  style={{
                    backgroundImage:
                      'radial-gradient(rgba(0,0,0,0.85) 0.55px, transparent 0.55px)',
                    backgroundSize: '7px 7px',
                  }}
                />

                <span
                  className="relative z-10 text-[10px] font-semibold uppercase tracking-[0.2em] text-black/80"
                  style={{ fontFamily: MONO_FONT }}
                >
                  FOR {recipient.toUpperCase()}  •  #031
                </span>

                <div className="relative z-10 my-auto">
                  <p
                    className="text-[32px] sm:text-[40px] leading-[0.95] text-black"
                    style={{ fontFamily: SERIF_FONT }}
                  >
                    Happy Birthday
                  </p>
                  <p
                    className="mt-1 text-[21px] sm:text-[26px] italic leading-[1] text-black/90"
                    style={{ fontFamily: SERIF_FONT }}
                  >
                    &amp; Happy 1st Anniversary
                  </p>
                </div>

                <span
                  className="relative z-10 text-[10px] font-semibold uppercase tracking-[0.18em] text-black/75"
                  style={{ fontFamily: MONO_FONT }}
                >
                  FROM {sender.toUpperCase()}
                </span>
              </div>

              {/* 3. ENVELOPE FRONT POCKET (Sits IN FRONT OF the tucked letter card!) */}
              <div
                className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[4px]"
                style={{
                  transform: 'translateZ(10px)',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
              >
                <svg
                  viewBox="0 0 460 302"
                  className="block h-full w-full"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="env-left" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#f6f4f0" />
                      <stop offset="100%" stopColor="#e7e4dc" />
                    </linearGradient>
                    <linearGradient id="env-right" x1="100%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#efede8" />
                      <stop offset="100%" stopColor="#dfdcd4" />
                    </linearGradient>
                    <linearGradient id="env-bottom" x1="50%" y1="0%" x2="50%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="100%" stopColor="#eeece6" />
                    </linearGradient>
                  </defs>

                  {/* Left & right side paper folds */}
                  <polygon points="0,0 242,158 0,302" fill="url(#env-left)" />
                  <polygon points="460,0 218,158 460,302" fill="url(#env-right)" />

                  {/* Bottom overlapping V-fold pocket */}
                  <polygon points="0,302 230,136 460,302" fill="url(#env-bottom)" />

                  {/* Crisp matte cotton paper fold creases */}
                  <polyline
                    points="0,302 230,136 460,302"
                    fill="none"
                    stroke="#000000"
                    strokeOpacity="0.16"
                    strokeWidth="1.2"
                  />
                  <line x1="0" y1="0" x2="176" y2="115" stroke="#000000" strokeOpacity="0.1" strokeWidth="1" />
                  <line x1="460" y1="0" x2="284" y2="115" stroke="#000000" strokeOpacity="0.1" strokeWidth="1" />
                </svg>
              </div>

              {/* 4. 3D HINGED TOP TRIANGULAR FLAP */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-[58%]"
                style={{
                  transformOrigin: 'top center',
                  transformStyle: 'preserve-3d',
                  transform: isFlapOpen
                    ? 'translateZ(0px) rotateX(184deg)'
                    : 'translateZ(12px) rotateX(0deg)',
                  transition: 'transform 640ms cubic-bezier(0.25, 0.85, 0.35, 1)',
                }}
              >
                {/* Outer Closed Flap Face */}
                <div
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                >
                  <svg
                    viewBox="0 0 460 176"
                    className="block h-full w-full drop-shadow-[0_8px_12px_rgba(0,0,0,0.2)]"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="env-flap-out" x1="50%" y1="0%" x2="50%" y2="100%">
                        <stop offset="0%" stopColor="#ffffff" />
                        <stop offset="100%" stopColor="#ece9e2" />
                      </linearGradient>
                    </defs>
                    <polygon points="0,0 460,0 230,170" fill="url(#env-flap-out)" />
                    <polyline
                      points="0,0 230,170 460,0"
                      fill="none"
                      stroke="#000000"
                      strokeOpacity="0.18"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>

                {/* Inner Open Flap Lining (Base at y=176 so after child rotateX(180deg) + parent rotateX(184deg), base locks to hinge and sharp peak points UP intact!) */}
                <div
                  className="absolute inset-0"
                  style={{
                    transform: 'rotateX(180deg)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                >
                  <svg
                    viewBox="0 0 460 176"
                    className="block h-full w-full"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="env-flap-in" x1="50%" y1="100%" x2="50%" y2="0%">
                        <stop offset="0%" stopColor="#e2dfd7" />
                        <stop offset="100%" stopColor="#f5f3ee" />
                      </linearGradient>
                    </defs>
                    <polygon points="0,176 460,176 230,6" fill="url(#env-flap-in)" />
                    <polyline
                      points="0,176 230,6 460,176"
                      fill="none"
                      stroke="#000000"
                      strokeOpacity="0.16"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>
              </div>

              {/* 5. PINK HOLOGRAPHIC #031 STICKER SEAL (Rips down jagged center seam!) */}
              <div
                className="pointer-events-none absolute left-1/2 top-[53%] z-40 w-[56%] max-w-[248px] aspect-[1035/376]"
                style={{
                  transform: 'translate3d(-50%, -50%, 22px) rotate(-3deg)',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
              >
                <div className="relative h-full w-full">
                  {renderPinkHoloSealHalf('left')}
                  {renderPinkHoloSealHalf('right')}

                  {/* Brief crisp pink-white paper-tear flash along the vertical jagged seam */}
                  {phase === 'tearing' && (
                    <div className="pointer-events-none absolute inset-y-1 left-1/2 w-[3px] -translate-x-1/2 bg-white shadow-[0_0_16px_#ffffff,0_0_26px_#FF7FEC] opacity-90 transition-opacity duration-300" />
                  )}

                  {/* Bursting pink holographic foil flecks on tear */}
                  {phase === 'tearing' &&
                    TEAR_FLECKS.map((f, idx) => (
                      <span
                        key={idx}
                        className="animate-tear-spark pointer-events-none absolute left-1/2 rounded-[1px]"
                        style={
                          {
                            top: f.top,
                            width: `${f.w}px`,
                            height: `${f.h}px`,
                            backgroundColor: f.color,
                            '--tx': f.tx,
                            '--ty': f.ty,
                            '--rot': f.rot,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                </div>
              </div>
            </div>
          </button>
        </div>

        {/* Clean Action Prompt Below Envelope */}
        <div
          className={`mt-10 flex flex-col items-center gap-3 transition-opacity duration-300 ${!isStarted ? 'opacity-100' : 'opacity-0'
            }`}
          style={{ fontFamily: MONO_FONT }}
        >
          <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-[0.2em] text-[#FF7FEC]">
            DRAG TO SPIN  •  TAP TO OPEN
          </p>
        </div>
      </div>
    </div>
  );
}
