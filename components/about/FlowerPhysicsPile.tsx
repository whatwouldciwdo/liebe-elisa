'use client';

import React, { useEffect, useRef, useState } from 'react';
import { sound } from '@/lib/audio';

interface FlowerSpec {
  id: string;
  src: string;
  alt: string;
  sizeRatio: number; // relative size multiplier for natural bouquet variation
  desktopOnly?: boolean;
}

const FLOWER_SPECS: FlowerSpec[] = [
  { id: 'f1', src: '/flowers/flowers-1.webp', alt: 'White dahlia flower', sizeRatio: 1.0 },
  { id: 'f2', src: '/flowers/flowers-2.webp', alt: 'Pink rose flower', sizeRatio: 1.08 },
  { id: 'f3', src: '/flowers/flowers-3.webp', alt: 'Golden sunflower', sizeRatio: 1.06 },
  { id: 'f4', src: '/flowers/flowers-4.webp', alt: 'White cosmos flower', sizeRatio: 0.96 },
  { id: 'f5', src: '/flowers/flowers-5.webp', alt: 'Purple anemone flower', sizeRatio: 1.02 },
  { id: 'f6', src: '/flowers/flowers-6.webp', alt: 'White narcissus flower', sizeRatio: 0.94 },
  { id: 'f7', src: '/flowers/flowers-2.webp', alt: 'Pink rose flower', sizeRatio: 0.92, desktopOnly: true },
  { id: 'f8', src: '/flowers/flowers-3.webp', alt: 'Golden sunflower', sizeRatio: 0.9, desktopOnly: true },
];

interface Body {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  size: number;
  radius: number; // collision radius (0.84 * size/2 so petals overlap softly like Ausify bodyScale 0.86)
  mass: number;
}

const MONO_FONT =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

export default function FlowerPhysicsPile() {
  const stageRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const bodiesRef = useRef<Body[]>([]);
  const [isMobile, setIsMobile] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const visibleFlowers = isMobile
    ? FLOWER_SPECS.filter((f) => !f.desktopOnly)
    : FLOWER_SPECS;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof window === 'undefined' || reducedMotion) return;

    const specs = isMobile
      ? FLOWER_SPECS.filter((f) => !f.desktopOnly)
      : FLOWER_SPECS;

    let stageW = stage.clientWidth || window.innerWidth;
    let stageH = stage.clientHeight || (isMobile ? 430 : 590);

    const computeSize = (spec: FlowerSpec) => {
      const base = isMobile
        ? Math.min(stageW * 0.3, 128)
        : Math.min(stageW * 0.145, 206);
      return Math.round(base * spec.sizeRatio);
    };

    // Initialize flower bodies randomly spread across upper-mid stage
    const initBodies = () => {
      const n = specs.length;
      bodiesRef.current = specs.map((spec, idx) => {
        const size = computeSize(spec);
        const radius = size * 0.42; // bodyScale ~0.84 for lush petal overlap
        const laneW = Math.max(1, (stageW - size) / Math.max(1, n - 1));
        const jitterX = (Math.random() - 0.5) * Math.min(70, laneW * 0.45);
        const x = Math.min(
          stageW - radius - 8,
          Math.max(radius + 8, size * 0.5 + idx * laneW + jitterX)
        );
        const y = radius + 16 + Math.random() * Math.max(60, stageH * 0.34);
        return {
          id: spec.id,
          x,
          y,
          vx: (Math.random() - 0.5) * 140,
          vy: -80 - Math.random() * 140,
          angle: (Math.random() - 0.5) * Math.PI * 0.8,
          omega: (Math.random() - 0.5) * 2.2,
          size,
          radius,
          mass: radius * radius,
        };
      });

      // Apply initial DOM sizes immediately
      bodiesRef.current.forEach((b) => {
        const el = itemRefs.current[b.id];
        if (el) {
          el.style.width = `${b.size}px`;
          el.style.height = `${b.size}px`;
        }
      });
    };

    initBodies();

    // Ausify-style impulse burst ("applySomeForce") on scroll-in or click
    const applyBurst = (targetBody?: Body, strong = false) => {
      const targets = targetBody ? [targetBody] : bodiesRef.current;
      targets.forEach((b) => {
        const dir = Math.random() < 0.5 ? -1 : 1;
        const fx = isMobile
          ? (140 + Math.random() * 180) * dir
          : (220 + Math.random() * 320) * dir;
        const fy = strong
          ? -(620 + Math.random() * 280)
          : -(360 + Math.random() * 260);
        b.vx += fx;
        b.vy = Math.min(b.vy, 0) + fy;
        b.omega += (Math.random() - 0.5) * (strong ? 7.5 : 4.2);
      });
    };

    // Drag & flick interaction state
    let dragBody: Body | null = null;
    let dragPointerId: number | null = null;
    let dragOffsetX = 0;
    let dragOffsetY = 0;
    let dragStartX = 0;
    let dragStartY = 0;
    let lastPtrX = 0;
    let lastPtrY = 0;
    let lastPtrT = 0;
    let dragVelX = 0;
    let dragVelY = 0;
    let didMove = false;

    const getLocalPos = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onPointerDown = (e: PointerEvent) => {
      const pt = getLocalPos(e);
      // Hit-test topmost flower first (reverse order)
      const list = bodiesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        const dx = pt.x - b.x;
        const dy = pt.y - b.y;
        if (dx * dx + dy * dy <= (b.size * 0.48) ** 2) {
          dragBody = b;
          dragPointerId = e.pointerId;
          dragOffsetX = b.x - pt.x;
          dragOffsetY = b.y - pt.y;
          dragStartX = pt.x;
          dragStartY = pt.y;
          lastPtrX = pt.x;
          lastPtrY = pt.y;
          lastPtrT = performance.now();
          dragVelX = 0;
          dragVelY = 0;
          didMove = false;
          try {
            stage.setPointerCapture(e.pointerId);
          } catch {
            // ignore capture issues
          }
          break;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragBody || e.pointerId !== dragPointerId) return;
      const pt = getLocalPos(e);
      const now = performance.now();
      const dt = Math.max(0.008, (now - lastPtrT) / 1000);

      if (Math.hypot(pt.x - dragStartX, pt.y - dragStartY) > 6) {
        didMove = true;
      }

      const nextX = Math.min(
        stageW - dragBody.radius,
        Math.max(dragBody.radius, pt.x + dragOffsetX)
      );
      const nextY = Math.min(
        stageH - dragBody.radius,
        Math.max(dragBody.radius, pt.y + dragOffsetY)
      );

      dragVelX = (pt.x - lastPtrX) / dt;
      dragVelY = (pt.y - lastPtrY) / dt;
      dragBody.x = nextX;
      dragBody.y = nextY;
      dragBody.vx = dragVelX * 0.35;
      dragBody.vy = dragVelY * 0.35;
      dragBody.omega = Math.max(-8, Math.min(8, dragVelX * 0.004));

      lastPtrX = pt.x;
      lastPtrY = pt.y;
      lastPtrT = now;
    };

    const releaseDrag = (e: PointerEvent) => {
      if (!dragBody || e.pointerId !== dragPointerId) return;
      const released = dragBody;
      dragBody = null;
      dragPointerId = null;

      try {
        stage.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      if (!didMove) {
        // Crisp tap/click -> playful Ausify pop-up burst!
        sound.playClick();
        applyBurst(released, true);
      } else {
        // Release toss velocity clamped for enjoyable feel
        released.vx = Math.max(-1350, Math.min(1350, dragVelX * 0.72));
        released.vy = Math.max(-1350, Math.min(950, dragVelY * 0.72));
      }
    };

    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerup', releaseDrag);
    stage.addEventListener('pointercancel', releaseDrag);

    // Resize handling
    const resizeObserver = new ResizeObserver(() => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (!w || !h) return;
      stageW = w;
      stageH = h;
      bodiesRef.current.forEach((b, idx) => {
        const spec = specs[idx];
        if (!spec) return;
        const size = computeSize(spec);
        b.size = size;
        b.radius = size * 0.42;
        b.mass = b.radius * b.radius;
        b.x = Math.min(stageW - b.radius, Math.max(b.radius, b.x));
        b.y = Math.min(stageH - b.radius, Math.max(b.radius, b.y));
        const el = itemRefs.current[b.id];
        if (el) {
          el.style.width = `${size}px`;
          el.style.height = `${size}px`;
        }
      });
    });
    resizeObserver.observe(stage);

    // Scroll-into-view trigger (mirrors Ausify StickerPile onInView -> applySomeForce!)
    let isInView = false;
    let hasDroppedOnce = false;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        if (visible && !isInView) {
          isInView = true;
          if (!hasDroppedOnce) {
            hasDroppedOnce = true;
            // Drop from top & bounce gently into a fresh bouquet pile
            bodiesRef.current.forEach((b, idx) => {
              b.y = -b.radius - idx * 42;
              b.vy = 60 + Math.random() * 120;
              b.vx = (Math.random() - 0.5) * 160;
              b.omega = (Math.random() - 0.5) * 3.2;
            });
          } else {
            applyBurst(undefined, false);
          }
        } else if (!visible) {
          isInView = false;
        }
      },
      { threshold: 0.15 }
    );
    io.observe(stage);

    // 60/120fps Physics Step Loop
    let rafId = 0;
    let lastTime = performance.now();
    const GRAVITY = 1280;
    const RESTITUTION = 0.46;
    const FLOOR_FRICTION = 0.94;
    const AIR_DAMP = 0.996;
    const ANGULAR_DAMP = 0.985;

    const step = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.033);

      const list = bodiesRef.current;

      if (isInView && dt > 0) {
        // 1. Integrate gravity & velocities
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (b === dragBody) continue;
          b.vy += GRAVITY * dt;
          b.vx *= AIR_DAMP;
          b.vy *= AIR_DAMP;
          b.omega *= ANGULAR_DAMP;

          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.angle += b.omega * dt;
        }

        // 2. Circle-circle & wall collisions (4 solver sub-iterations for rock-solid stacking)
        for (let iter = 0; iter < 4; iter++) {
          for (let i = 0; i < list.length; i++) {
            for (let j = i + 1; j < list.length; j++) {
              const a = list[i];
              const b = list[j];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const minDist = a.radius + b.radius;
              const distSq = dx * dx + dy * dy;

              if (distSq < minDist * minDist) {
                const dist = Math.sqrt(distSq) || 0.001;
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = minDist - dist;

                const aFixed = a === dragBody;
                const bFixed = b === dragBody;
                const totalMass = a.mass + b.mass;

                if (aFixed && !bFixed) {
                  b.x += nx * overlap;
                  b.y += ny * overlap;
                } else if (bFixed && !aFixed) {
                  a.x -= nx * overlap;
                  a.y -= ny * overlap;
                } else if (!aFixed && !bFixed) {
                  const ratioA = b.mass / totalMass;
                  const ratioB = a.mass / totalMass;
                  a.x -= nx * overlap * ratioA;
                  a.y -= ny * overlap * ratioA;
                  b.x += nx * overlap * ratioB;
                  b.y += ny * overlap * ratioB;
                }

                // Impulse resolution on first pass
                if (iter === 0) {
                  const rvx = b.vx - a.vx;
                  const rvy = b.vy - a.vy;
                  const velAlongNormal = rvx * nx + rvy * ny;
                  if (velAlongNormal < 0) {
                    const invA = aFixed ? 0 : 1 / a.mass;
                    const invB = bFixed ? 0 : 1 / b.mass;
                    const invSum = invA + invB;
                    if (invSum > 0) {
                      const impulse = (-(1 + RESTITUTION) * velAlongNormal) / invSum;
                      const ix = impulse * nx;
                      const iy = impulse * ny;
                      if (!aFixed) {
                        a.vx -= ix * invA;
                        a.vy -= iy * invA;
                      }
                      if (!bFixed) {
                        b.vx += ix * invB;
                        b.vy += iy * invB;
                      }
                      // Subtle tangential spin transfer on graze
                      const tx = -ny;
                      const ty = nx;
                      const vt = rvx * tx + rvy * ty;
                      if (!aFixed) a.omega -= vt * 0.0018;
                      if (!bFixed) b.omega += vt * 0.0018;
                    }
                  }
                }
              }
            }
          }

          // Stage walls & floor boundaries
          for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (b === dragBody) continue;

            const leftBound = b.radius + 6;
            const rightBound = stageW - b.radius - 6;
            const floorBound = stageH - b.radius - 10;
            const topBound = b.radius + 6;

            if (b.x < leftBound) {
              b.x = leftBound;
              if (b.vx < 0) {
                b.vx = -b.vx * RESTITUTION;
                b.omega += b.vy * 0.002;
              }
            } else if (b.x > rightBound) {
              b.x = rightBound;
              if (b.vx > 0) {
                b.vx = -b.vx * RESTITUTION;
                b.omega -= b.vy * 0.002;
              }
            }

            if (b.y > floorBound) {
              b.y = floorBound;
              if (b.vy > 0) {
                if (Math.abs(b.vy) < 42) {
                  b.vy = 0;
                } else {
                  b.vy = -b.vy * RESTITUTION;
                }
              }
              b.vx *= FLOOR_FRICTION;
              b.omega = b.vx / Math.max(40, b.radius);
            } else if (b.y < topBound && b.vy < 0 && hasDroppedOnce && b.y > -b.radius * 0.5) {
              // Soft ceiling for tossed flowers (allows initial drop from above)
              b.y = topBound;
              b.vy = -b.vy * 0.35;
            }
          }
        }
      }

      // 3. Apply GPU-accelerated transforms directly to DOM nodes (zero React re-renders)
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const el = itemRefs.current[b.id];
        if (el) {
          const tx = b.x - b.size / 2;
          const ty = b.y - b.size / 2;
          el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${b.angle.toFixed(3)}rad)`;
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      resizeObserver.disconnect();
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', releaseDrag);
      stage.removeEventListener('pointercancel', releaseDrag);
    };
  }, [isMobile, reducedMotion]);

  // Accessible static bouquet fallback for prefers-reduced-motion
  if (reducedMotion) {
    return (
      <footer className="relative z-40 w-full bg-black px-6 pt-8 pb-24 sm:pb-32 md:pb-44">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-center gap-6">
          {visibleFlowers.map((flower, idx) => (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              key={flower.id}
              src={flower.src}
              alt={flower.alt}
              width={560}
              height={560}
              className="h-28 w-28 sm:h-36 sm:w-36 object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.8)]"
              style={{ transform: `rotate(${(idx % 2 === 0 ? -1 : 1) * (6 + idx * 3)}deg)` }}
            />
          ))}
        </div>
      </footer>
    );
  }

  return (
    <footer
      aria-label="Interactive bouquet of flowers"
      className="relative z-40 w-full overflow-hidden bg-black px-4 pt-6 pb-24 sm:px-10 sm:pb-32 md:px-16 md:pb-44"
    >
      {/* Subtle interactive hint matching Ausify's minimal tone */}
      <div className="pointer-events-none flex justify-center pb-2">
        <span
          className="text-[10.5px] uppercase tracking-[0.22em] text-white/40"
          style={{ fontFamily: MONO_FONT }}
        >
          TAP OR TOSS THE FLOWERS
        </span>
      </div>

      {/* Centered Physics Stage Container with Ausify-style breathing room above bottom edge */}
      <div
        ref={stageRef}
        className="relative mx-auto h-[24rem] w-full max-w-[1240px] select-none touch-pan-y sm:h-[30rem] md:h-[35rem]"
      >
        {visibleFlowers.map((flower) => (
          <div
            key={flower.id}
            ref={(el) => {
              itemRefs.current[flower.id] = el;
            }}
            className="absolute left-0 top-0 will-change-transform touch-none cursor-grab active:cursor-grabbing"
            style={{
              width: isMobile ? 120 : 190,
              height: isMobile ? 120 : 190,
              transform: 'translate3d(-9999px, -9999px, 0)',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={flower.src}
              alt={flower.alt}
              width={560}
              height={560}
              draggable={false}
              className="pointer-events-none block h-full w-full select-none object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.75)]"
            />
          </div>
        ))}
      </div>
    </footer>
  );
}
