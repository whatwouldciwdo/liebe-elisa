'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { sound } from '@/lib/audio';
import PeelSticker from './PeelSticker';
import FlowerPhysicsPile from './FlowerPhysicsPile';
import EnvelopeIntro from './EnvelopeIntro';

// Keeps envelope opened across in-app SPA navigation (/ -> /player -> /),
// while still showing the 3D sealed envelope fresh on initial visit or reload.
let hasOpenedEnvelopeInSession = false;

// =========================================================================
// EDITABLE CONTENT CONFIG (Elisa Birthday & 1st Anniversary — edit anytime!)
// =========================================================================
export interface CreditPartner {
  name: string;
  href?: string;
}

export const ABOUT_PAGE_CONFIG = {
  brandTag: '#031',
  brandStickerSrc: '/sticker-031-slime.png',
  nav: {
    storyLabel: 'ABOUT #031',
    storyHref: '/',
    playerLabel: '♪ MUSIC PLAYER',
    playerHref: '/daily',
    memoriesLabel: 'EXPLORE MEMORIES',
    memoriesHref: '/memories',
    rightLabel: 'START THE JOURNEY →',
    rightHref: '/player',
  },
  heroEyebrow: 'FOR ELISA  •  #031',
  heroLine1: 'HAPPY BIRTHDAY',
  heroLine2: 'HAPPY 1st ANNIVERSARY',
  mission:
    "#031 is a little corner of the internet made to celebrate your birthday and our first year together, Elisa. From the songs that remind me of you to the moments I never want to forget, this is my way of keeping our story loud, loved, and always here.",
  campaignsHeading: 'OUR CHAPTERS',
  campaign2025: {
    year: '2025',
    lines: ['Where', 'It All', 'Began.'] as [string, string, string],
    href: '/daily',
  },
  campaign2026: {
    year: '2026',
    title: '1ST',
    href: '/memories',
  },
  futureYears: ['2027'],
  behindHeading: "WHO\u2019S BEHIND IT?",
  behindParagraph:
    '#031 was built from scratch by Zuppy as a birthday gift and a celebration of our first anniversary. Every song, every photo, and every late-night line of code was made for Elisa. Here\u2019s to many more birthdays and years together.',
  behindLogo: {
    line1: 'Made by',
    line2: 'Zuppy',
  },
  creditsHeading: 'CREDITS',
  creditsYear: '2026',
  credits: [
    {
      role: 'Concept, Design & Code',
      partners: [{ name: 'Zuppy' }] as CreditPartner[],
    },
    {
      role: 'Muse & Favorite Person',
      partners: [{ name: 'Elisa' }] as CreditPartner[],
    },
    {
      role: 'Official Soundtrack',
      partners: [{ name: 'Our A-Z Playlist', href: '/daily' }] as CreditPartner[],
    },
    {
      role: 'Memories Archive',
      partners: [{ name: 'Our Gallery', href: '/memories' }] as CreditPartner[],
    },
    {
      role: 'Special Occasion',
      partners: [
        { name: "Elisa\u2019s Birthday", href: '/player' },
        { name: '1st Anniversary', href: '/player' },
      ] as CreditPartner[],
    },
  ],
  closingEyebrow: 'YOUR GIFT IS READY',
  closingCtaLabel: 'START THE JOURNEY',
  closingCtaHref: '/player',
};

const MONO_FONT =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
const SERIF_FONT = "'Instrument Serif', Georgia, serif";

/**
 * Scroll-reveal wrapper matching Ausify's `<L zoom slide once>` subtle entrance.
 */
function ScrollReveal({
  children,
  className = '',
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.14 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out motion-reduce:transition-none ${
        visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-6 scale-[0.95]'
      } ${className}`}
      style={{ transitionDelay: `${delayMs}ms` }}
    >
      {children}
    </div>
  );
}

/**
 * Canvas2D texture painters for the WebGL PeelSticker shader (renders true Instrument Serif)
 */
function drawCampaign2025Texture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  year: string,
  lines: [string, string, string]
) {
  ctx.save();
  ctx.scale(w / 260, h / 260);

  // Circular acid-yellow glossy radial fill
  const bg = ctx.createRadialGradient(99, 83, 10, 130, 130, 132);
  bg.addColorStop(0, '#ecff3d');
  bg.addColorStop(0.58, '#d9ed24');
  bg.addColorStop(0.88, '#b2c41f');
  bg.addColorStop(1, '#909f19');
  ctx.beginPath();
  ctx.arc(130, 130, 122, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();

  // Inner dark plum concentric ring
  ctx.beginPath();
  ctx.arc(130, 130, 110, 0, Math.PI * 2);
  ctx.strokeStyle = '#352040';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Tilted typography & pixel sparkles
  ctx.translate(130, 130);
  ctx.rotate((-10 * Math.PI) / 180);
  ctx.translate(-130, -130);

  ctx.fillStyle = '#2a1634';
  ctx.strokeStyle = '#2a1634';

  const drawPlus = (px: number, py: number, size = 10, thick = 2.2) => {
    ctx.fillRect(px + (size - thick) / 2, py, thick, size);
    ctx.fillRect(px, py + (size - thick) / 2, size, thick);
  };
  const drawDiamond = (cx: number, cy: number, r = 9) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.lineWidth = 2.3;
    ctx.stroke();
  };

  drawPlus(106, 38, 10, 2.2);
  drawDiamond(134, 36, 9.5);
  drawPlus(52, 96, 10, 2.2);
  drawPlus(202, 146, 10, 2.2);
  drawDiamond(66, 183, 8.8);
  drawPlus(88, 194, 9, 2);
  drawDiamond(154, 209, 8.8);

  // Left mono year
  ctx.font = `600 16px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(year, 32, 138);

  // 3-line Instrument Serif title
  ctx.font = `400 46px ${SERIF_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(lines[0], 139, 96);
  ctx.fillText(lines[1], 136, 141);
  ctx.fillText(lines[2], 146, 186);

  ctx.restore();
}

function drawCampaign2026Texture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  year: string,
  title: string
) {
  ctx.save();
  ctx.scale(w / 264, h / 252);

  ctx.translate(132, 126);
  ctx.rotate((6 * Math.PI) / 180);
  ctx.translate(-132, -126);

  const outerHeart = new Path2D(
    'M 132 232 C 118 219 20 156 20 84 C 20 40 54 14 91 14 C 113 14 126 26 132 37 C 138 26 151 14 173 14 C 210 14 244 40 244 84 C 244 156 146 219 132 232 Z'
  );
  const rimGrad = ctx.createLinearGradient(40, 12, 224, 232);
  rimGrad.addColorStop(0, '#ff6556');
  rimGrad.addColorStop(0.52, '#f54d58');
  rimGrad.addColorStop(1, '#e84972');
  ctx.fillStyle = rimGrad;
  ctx.fill(outerHeart);

  const innerHeart = new Path2D(
    'M 132 214 C 120 202 36 147 36 86 C 36 51 62 30 92 30 C 112 30 125 42 132 54 C 139 42 152 30 172 30 C 202 30 228 51 228 86 C 228 147 144 202 132 214 Z'
  );
  const pinkGrad = ctx.createRadialGradient(126, 106, 12, 132, 120, 118);
  pinkGrad.addColorStop(0, '#ffaef5');
  pinkGrad.addColorStop(0.68, '#fb8fec');
  pinkGrad.addColorStop(1, '#eb72dc');
  ctx.fillStyle = pinkGrad;
  ctx.fill(innerHeart);
  ctx.strokeStyle = '#461442';
  ctx.lineWidth = 2.4;
  ctx.stroke(innerHeart);

  // Inner oval stamp
  ctx.beginPath();
  ctx.ellipse(132, 112, 80, 43, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#461442';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Tall Instrument Serif PDA
  ctx.fillStyle = '#461442';
  ctx.font = `400 82px ${SERIF_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, 132, 137);

  // Mono 2026
  ctx.font = `600 17px ${MONO_FONT}`;
  ctx.fillText(year, 132, 181);

  ctx.restore();
}

/**
 * 2025 "Ausify your Algo." circular neon-yellow sticker badge
 */
function Campaign2025Badge({
  year,
  lines,
}: {
  year: string;
  lines: [string, string, string];
}) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 260 260" className="block h-full w-full drop-shadow-[0_14px_30px_rgba(0,0,0,0.6)]">
      <defs>
        <radialGradient id={`c25-bg-${uid}`} cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#ecff3d" />
          <stop offset="58%" stopColor="#d9ed24" />
          <stop offset="88%" stopColor="#b2c41f" />
          <stop offset="100%" stopColor="#909f19" />
        </radialGradient>
      </defs>

      {/* Outer circle */}
      <circle cx="130" cy="130" r="124" fill={`url(#c25-bg-${uid})`} />
      {/* Subtle dark purple-black concentric inner ring */}
      <circle
        cx="130"
        cy="130"
        r="112"
        fill="none"
        stroke="#352040"
        strokeWidth="3.2"
      />

      {/* Tilted typography & retro pixel sparkles */}
      <g transform="rotate(-10 130 130)" fill="#2a1634">
        {/* Top sparkles */}
        <g transform="translate(106 38)">
          <rect x="4" y="0" width="2.2" height="10" />
          <rect x="0" y="4" width="10" height="2.2" />
        </g>
        <polygon
          points="134,26 144,36 134,46 124,36"
          fill="none"
          stroke="#2a1634"
          strokeWidth="2.4"
        />
        {/* Left small plus */}
        <g transform="translate(52 96)">
          <rect x="4" y="0" width="2.2" height="10" />
          <rect x="0" y="4" width="10" height="2.2" />
        </g>
        {/* Right small plus */}
        <g transform="translate(202 146)">
          <rect x="4" y="0" width="2.2" height="10" />
          <rect x="0" y="4" width="10" height="2.2" />
        </g>
        {/* Bottom-left diamond + plus */}
        <polygon
          points="66,174 75,183 66,192 57,183"
          fill="none"
          stroke="#2a1634"
          strokeWidth="2.3"
        />
        <g transform="translate(88 194)">
          <rect x="3.5" y="0" width="2" height="9" />
          <rect x="0" y="3.5" width="9" height="2" />
        </g>
        {/* Bottom-center diamond */}
        <polygon
          points="154,200 163,209 154,218 145,209"
          fill="none"
          stroke="#2a1634"
          strokeWidth="2.3"
        />

        {/* Year on left */}
        <text
          x="33"
          y="138"
          fontFamily={MONO_FONT}
          fontSize="16"
          fontWeight="600"
          letterSpacing="0.5"
        >
          {year}
        </text>

        {/* 3-line Instrument Serif title */}
        <text
          x="139"
          y="96"
          textAnchor="middle"
          fontFamily={SERIF_FONT}
          fontSize="46"
          letterSpacing="-0.5"
        >
          {lines[0]}
        </text>
        <text
          x="136"
          y="141"
          textAnchor="middle"
          fontFamily={SERIF_FONT}
          fontSize="46"
          letterSpacing="-0.5"
        >
          {lines[1]}
        </text>
        <text
          x="146"
          y="186"
          textAnchor="middle"
          fontFamily={SERIF_FONT}
          fontSize="46"
          letterSpacing="-0.5"
        >
          {lines[2]}
        </text>
      </g>
    </svg>
  );
}

/**
 * 2026 "PDA 2026" pink-and-coral heart sticker badge
 */
function Campaign2026Badge({ year, title }: { year: string; title: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 264 252" className="block h-full w-full drop-shadow-[0_14px_30px_rgba(0,0,0,0.6)]">
      <defs>
        <linearGradient id={`c26-rim-${uid}`} x1="15%" y1="5%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#ff6556" />
          <stop offset="52%" stopColor="#f54d58" />
          <stop offset="100%" stopColor="#e84972" />
        </linearGradient>
        <radialGradient id={`c26-fill-${uid}`} cx="48%" cy="42%" r="60%">
          <stop offset="0%" stopColor="#ffaef5" />
          <stop offset="68%" stopColor="#fb8fec" />
          <stop offset="100%" stopColor="#eb72dc" />
        </radialGradient>
      </defs>

      <g transform="rotate(6 132 126)">
        {/* Outer coral-red heart rim */}
        <path
          d="M 132 232 C 118 219 20 156 20 84 C 20 40 54 14 91 14 C 113 14 126 26 132 37 C 138 26 151 14 173 14 C 210 14 244 40 244 84 C 244 156 146 219 132 232 Z"
          fill={`url(#c26-rim-${uid})`}
        />
        {/* Inner bubblegum-pink heart */}
        <path
          d="M 132 214 C 120 202 36 147 36 86 C 36 51 62 30 92 30 C 112 30 125 42 132 54 C 139 42 152 30 172 30 C 202 30 228 51 228 86 C 228 147 144 202 132 214 Z"
          fill={`url(#c26-fill-${uid})`}
          stroke="#461442"
          strokeWidth="2.4"
        />
        {/* Oval inner stamp ring */}
        <ellipse
          cx="132"
          cy="112"
          rx="80"
          ry="43"
          fill="none"
          stroke="#461442"
          strokeWidth="2.6"
        />
        {/* Tall Instrument Serif PDA letters */}
        <text
          x="132"
          y="136"
          textAnchor="middle"
          fill="#461442"
          fontFamily={SERIF_FONT}
          fontSize="82"
          letterSpacing="-2"
        >
          {title}
        </text>
        {/* 2026 mono label below oval */}
        <text
          x="132"
          y="181"
          textAnchor="middle"
          fill="#461442"
          fontFamily={MONO_FONT}
          fontSize="17"
          fontWeight="600"
          letterSpacing="1"
        >
          {year}
        </text>
      </g>
    </svg>
  );
}

/**
 * Future campaign dashed acid-yellow ring (2027, 2028, 2029)
 */
function FutureCampaignRing({ year }: { year: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 220 220" className="block h-full w-full">
      <defs>
        <linearGradient id={`fut-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#e6fb2b" stopOpacity="0.98" />
          <stop offset="72%" stopColor="#c9de28" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#6f7d18" stopOpacity="0.48" />
        </linearGradient>
      </defs>
      <circle
        cx="110"
        cy="110"
        r="96"
        fill="none"
        stroke={`url(#fut-${uid})`}
        strokeWidth="3.2"
        strokeDasharray="11 13"
        strokeLinecap="round"
      />
      <text
        x="110"
        y="120"
        textAnchor="middle"
        fill="#b8c934"
        fontFamily={SERIF_FONT}
        fontSize="36"
        letterSpacing="0.5"
      >
        {year}
      </text>
    </svg>
  );
}

/**
 * Geometric white Music Australia emblem matching the WHO'S BEHIND IT? section
 */
function MusicAustraliaEmblem({ line1, line2 }: { line1: string; line2: string }) {
  return (
    <svg
      viewBox="0 0 360 194"
      className="block w-full max-w-[330px]"
      role="img"
      aria-label={`${line1} ${line2}`}
    >
      {/* White rounded double-arch silhouette */}
      <path
        d="
          M 94 12
          H 194
          V 50
          C 210 25 238 12 268 12
          C 316 12 350 48 350 97
          V 182
          H 94
          C 44 182 10 146 10 97
          C 10 48 44 12 94 12
          Z
        "
        fill="#FFFFFF"
      />
      <text
        x="330"
        y="122"
        textAnchor="end"
        fill="#000000"
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
        fontWeight="900"
        fontSize="44"
        letterSpacing="-1.2"
      >
        {line1}
      </text>
      <text
        x="330"
        y="163"
        textAnchor="end"
        fill="#000000"
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
        fontWeight="900"
        fontSize="44"
        letterSpacing="-1.2"
      >
        {line2}
      </text>
    </svg>
  );
}

export default function AboutPageClient() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showEnvelope, setShowEnvelope] = useState(!hasOpenedEnvelopeInSession);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const cfg = ABOUT_PAGE_CONFIG;

  const drawBadge2025 = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) =>
      drawCampaign2025Texture(ctx, w, h, cfg.campaign2025.year, cfg.campaign2025.lines),
    [cfg.campaign2025.year, cfg.campaign2025.lines]
  );

  const drawBadge2026 = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) =>
      drawCampaign2026Texture(ctx, w, h, cfg.campaign2026.year, cfg.campaign2026.title),
    [cfg.campaign2026.year, cfg.campaign2026.title]
  );

  return (
    <div className="about-page relative min-h-[100dvh] w-full bg-black text-white selection:bg-[#e6fb2b] selection:text-black">
      {/* 3D Sealed Envelope Opening Experience with Holographic #031 Tear-Open Seal */}
      <EnvelopeIntro
        isOpen={showEnvelope}
        onFinish={() => {
          hasOpenedEnvelopeInSession = true;
          setShowEnvelope(false);
        }}
        stickerSrc={cfg.brandStickerSrc}
        recipient="Elisa"
        sender="Zuppy"
      />

      {/* Subtle monochrome film-grain atmosphere across the page */}
      <div
        className="pointer-events-none fixed inset-0 z-10 opacity-[0.045]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.75) 0.55px, transparent 0.55px)',
          backgroundSize: '5px 5px',
        }}
      />

      {/* Signature Ausify Top & Bottom Scroll Edge Fade Masks */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-30 h-28"
        style={{
          background:
            'linear-gradient(to bottom, #000000 38%, rgba(0,0,0,0.78) 68%, rgba(0,0,0,0) 100%)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-28"
        style={{
          background:
            'linear-gradient(to top, #000000 10%, rgba(0,0,0,0.82) 48%, rgba(0,0,0,0) 100%)',
        }}
      />

      {/* Fixed Top Navigation Header (1:1 Ausify About Header) */}
      <header
        className="fixed inset-x-0 top-0 z-40 flex h-[70px] items-center justify-between px-4 sm:px-6 md:px-8"
        style={{ fontFamily: MONO_FONT }}
      >
        <div className="flex items-center gap-6 lg:gap-9">
          <Link
            href="/"
            onClick={() => sound.playClick()}
            aria-label={`${cfg.brandTag} Home`}
            className="shrink-0 transition-transform duration-150 hover:scale-105 cursor-pointer"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cfg.brandStickerSrc}
              alt={cfg.brandTag}
              width={1035}
              height={376}
              className="block h-[30px] sm:h-[34px] w-auto object-contain"
            />
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 lg:gap-8">
            <Link
              href={cfg.nav.storyHref}
              aria-current="page"
              className="text-[12px] font-medium uppercase tracking-[0.06em] text-white underline underline-offset-[5px] decoration-1"
            >
              {cfg.nav.storyLabel}
            </Link>
            <Link
              href={cfg.nav.playerHref}
              onClick={() => sound.playClick()}
              className="text-[12px] font-medium uppercase tracking-[0.06em] text-white/95 transition-colors hover:text-[#daff00]"
            >
              {cfg.nav.playerLabel}
            </Link>
            <Link
              href={cfg.nav.memoriesHref}
              onClick={() => sound.playClick()}
              className="text-[12px] font-medium uppercase tracking-[0.06em] text-white/95 transition-colors hover:text-[#daff00]"
            >
              {cfg.nav.memoriesLabel}
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-4 sm:gap-6">
          <Link
            href={cfg.nav.rightHref}
            onClick={() => sound.playClick()}
            className="hidden sm:inline-flex items-center rounded-full border border-[#daff00]/80 px-4 py-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#daff00] transition-colors hover:bg-[#daff00] hover:text-black"
          >
            {cfg.nav.rightLabel}
          </Link>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setMenuOpen((prev) => !prev);
            }}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            className="flex h-11 w-11 items-center justify-center text-white transition-colors hover:text-[#e6fb2b] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e6fb2b]"
          >
            {menuOpen ? (
              <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none">
                <line x1="5" y1="5" x2="19" y2="19" />
                <line x1="19" y1="5" x2="5" y2="19" />
              </svg>
            ) : (
              <svg width="28" height="20" viewBox="0 0 28 20" stroke="currentColor" strokeWidth="1.6" fill="none">
                <line x1="2" y1="3" x2="26" y2="3" />
                <line x1="2" y1="10" x2="26" y2="10" />
                <line x1="2" y1="17" x2="26" y2="17" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* Slide-out Navigation Overlay Menu (for Hamburger Button) */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/80"
          onClick={() => setMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[360px] flex-col justify-between border-l border-white/20 bg-black p-7"
          >
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-white/15">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cfg.brandStickerSrc}
                  alt={cfg.brandTag}
                  width={1035}
                  height={376}
                  className="block h-[30px] w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setMenuOpen(false);
                  }}
                  aria-label="Close menu"
                  className="flex h-11 w-11 items-center justify-center text-white hover:text-[#e6fb2b] cursor-pointer"
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none">
                    <line x1="5" y1="5" x2="19" y2="19" />
                    <line x1="19" y1="5" x2="5" y2="19" />
                  </svg>
                </button>
              </div>

              <nav className="mt-8 flex flex-col gap-4">
                {[
                  { label: cfg.nav.storyLabel, href: cfg.nav.storyHref },
                  { label: 'START THE JOURNEY', href: cfg.nav.rightHref },
                  { label: cfg.nav.playerLabel, href: cfg.nav.playerHref },
                  { label: cfg.nav.memoriesLabel, href: cfg.nav.memoriesHref },
                  { label: 'DASHBOARD', href: '/dashboard' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      sound.playClick();
                      setMenuOpen(false);
                    }}
                    className="py-2 text-3xl text-white transition-colors hover:text-[#e6fb2b]"
                    style={{ fontFamily: SERIF_FONT }}
                  >
                    {item.label}
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setMenuOpen(false);
                    hasOpenedEnvelopeInSession = false;
                    setShowEnvelope(true);
                  }}
                  className="py-2 text-left text-3xl text-[#daff00] transition-colors hover:text-white cursor-pointer"
                  style={{ fontFamily: SERIF_FONT }}
                >
                  REPLAY ENVELOPE
                </button>
              </nav>
            </div>

            <p
              className="text-[11px] uppercase tracking-[0.12em] text-white/55"
              style={{ fontFamily: MONO_FONT }}
            >
              {cfg.brandTag} / {cfg.creditsYear}
            </p>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MAIN SCROLLABLE CONTENT                                           */}
      {/* ================================================================= */}
      <main className="relative z-20 w-full overflow-x-clip">
        {/* --------------------------------------------------------------- */}
        {/* SECTION 1: HERO BIRTHDAY & 1ST ANNIVERSARY + 3 #031 STICKERS    */}
        {/* --------------------------------------------------------------- */}
        <section className="relative flex min-h-[94dvh] w-full flex-col items-center justify-center overflow-hidden px-4 pt-[76px] pb-16">
          <div className="relative flex w-full max-w-[1440px] flex-col items-center justify-center py-16 sm:py-24">
            {/* Sticker 1: Top-Right/Center BEHIND Headline */}
            <div className="absolute top-[2%] sm:top-[6%] left-[48%] sm:left-[54%] z-0 w-[175px] sm:w-[270px] md:w-[345px] lg:w-[400px] aspect-[1035/376] animate-sticker-a">
              <PeelSticker
                imageSrc={cfg.brandStickerSrc}
                textureWidth={1035}
                textureHeight={376}
                curlTop={0.72}
                curlBottom={0.72}
                peelDelay={140}
                peelEase={0.055}
                tiltDeg={-6}
                replayOnScroll={false}
                className="h-full w-full"
                fallback={
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={cfg.brandStickerSrc}
                    alt={`${cfg.brandTag} sticker`}
                    width={1035}
                    height={376}
                    className="block h-full w-full object-contain"
                  />
                }
              />
            </div>

            {/* Sticker 2: Bottom-Left BEHIND Headline */}
            <div className="absolute bottom-[0%] sm:bottom-[3%] left-[2%] sm:left-[6%] lg:left-[8%] z-0 w-[180px] sm:w-[285px] md:w-[360px] lg:w-[420px] aspect-[1035/376] animate-sticker-b">
              <PeelSticker
                imageSrc={cfg.brandStickerSrc}
                textureWidth={1035}
                textureHeight={376}
                curlTop={0.72}
                curlBottom={0.72}
                peelDelay={300}
                peelEase={0.055}
                tiltDeg={4}
                replayOnScroll={false}
                className="h-full w-full"
                fallback={
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={cfg.brandStickerSrc}
                    alt={`${cfg.brandTag} sticker`}
                    width={1035}
                    height={376}
                    className="block h-full w-full object-contain"
                  />
                }
              />
            </div>

            {/* Giant Monumental 2-Line Instrument Serif Greeting */}
            <h1
              className="pointer-events-none relative z-10 flex flex-col items-center select-none text-center font-normal text-white"
              style={{ fontFamily: SERIF_FONT }}
            >
              <span
                className="block uppercase"
                style={{
                  fontSize: 'clamp(3.6rem, 12.6vw, 12.8rem)',
                  lineHeight: 0.88,
                  letterSpacing: '-0.025em',
                }}
              >
                {cfg.heroLine1}
              </span>
              <span
                className="mt-2 sm:mt-3 block italic text-white/95"
                style={{
                  fontSize: 'clamp(2.25rem, 7.6vw, 7.8rem)',
                  lineHeight: 0.94,
                  letterSpacing: '-0.02em',
                }}
              >
                {cfg.heroLine2}
              </span>
            </h1>
          </div>

          {/* Sticker 3: Floating Bottom-Right Corner Angled Sticker */}
          <div className="absolute -right-10 sm:-right-8 bottom-[3%] sm:bottom-[5%] z-20 w-[180px] sm:w-[275px] md:w-[345px] lg:w-[400px] aspect-[1035/376] animate-sticker-c">
            <PeelSticker
              imageSrc={cfg.brandStickerSrc}
              textureWidth={1035}
              textureHeight={376}
              curlTop={0.72}
              curlBottom={0.72}
              peelDelay={460}
              peelEase={0.055}
              tiltDeg={-21}
              replayOnScroll={false}
              className="h-full w-full"
              fallback={
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={cfg.brandStickerSrc}
                  alt={`${cfg.brandTag} sticker`}
                  width={1035}
                  height={376}
                  className="block h-full w-full object-contain"
                />
              }
            />
          </div>
        </section>

        {/* --------------------------------------------------------------- */}
        {/* SECTION 2: MISSION STATEMENT + OUR CAMPAIGNS (Peel Stickers!)   */}
        {/* --------------------------------------------------------------- */}
        <section className="mx-auto w-full max-w-[1720px] px-6 pt-10 pb-24 sm:px-10 md:pt-16 md:pb-36">
          {/* Editorial Mission Copy */}
          <ScrollReveal>
            <p
              className="mx-auto max-w-[1120px] text-left font-normal text-white"
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 'clamp(2.05rem, 4.15vw, 4.25rem)',
                lineHeight: 1.18,
                letterSpacing: '-0.015em',
              }}
            >
              {cfg.mission}
            </p>
          </ScrollReveal>

          {/* OUR CAMPAIGNS Heading */}
          <ScrollReveal>
            <h2
              className="mt-24 sm:mt-32 md:mt-40 text-center font-normal uppercase text-white"
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 'clamp(3.4rem, 7.6vw, 7.2rem)',
                lineHeight: 0.96,
                letterSpacing: '-0.02em',
              }}
            >
              {cfg.campaignsHeading}
            </h2>
          </ScrollReveal>

          {/* 3-Badge Chapter Timeline Row: 2025, 2026, 2027 (WebGL Vinyl Peel-Open + Hover Curl!) */}
          <div className="mx-auto mt-14 sm:mt-18 md:mt-22 grid max-w-[1060px] grid-cols-1 items-center justify-items-center gap-y-12 gap-x-8 sm:grid-cols-3 lg:gap-x-12">
            {/* 2025 Yellow Circular Vinyl Sticker */}
            <Link
              href={cfg.campaign2025.href}
              onClick={() => sound.playClick()}
              aria-label={`${cfg.campaign2025.year} ${cfg.campaign2025.lines.join(' ')}`}
              className="group block w-[210px] sm:w-[220px] md:w-[260px] lg:w-[295px] aspect-square cursor-pointer"
            >
              <PeelSticker
                drawTexture={drawBadge2025}
                textureWidth={640}
                textureHeight={640}
                curlTop={0.72}
                curlBottom={0.72}
                peelDelay={420}
                peelEase={0.05}
                hoverEase={0.12}
                tiltDeg={-10}
                replayOnScroll
                className="h-full w-full"
                fallback={
                  <Campaign2025Badge
                    year={cfg.campaign2025.year}
                    lines={cfg.campaign2025.lines}
                  />
                }
              />
            </Link>

            {/* 2026 Pink-Coral Heart Vinyl Sticker (1ST Anniversary) */}
            <Link
              href={cfg.campaign2026.href}
              onClick={() => sound.playClick()}
              aria-label={`${cfg.campaign2026.title} ${cfg.campaign2026.year}`}
              className="group block w-[216px] sm:w-[224px] md:w-[266px] lg:w-[300px] aspect-[264/252] cursor-pointer"
            >
              <PeelSticker
                drawTexture={drawBadge2026}
                textureWidth={660}
                textureHeight={630}
                curlTop={0.72}
                curlBottom={0.72}
                peelDelay={660}
                peelEase={0.05}
                hoverEase={0.12}
                tiltDeg={6}
                replayOnScroll
                className="h-full w-full"
                fallback={
                  <Campaign2026Badge
                    year={cfg.campaign2026.year}
                    title={cfg.campaign2026.title}
                  />
                }
              />
            </Link>

            {/* 2027 Future Dashed Ring */}
            {cfg.futureYears.map((yr, idx) => (
              <ScrollReveal
                key={yr}
                delayMs={180 + idx * 120}
                className="w-[185px] sm:w-[195px] md:w-[220px] lg:w-[245px] aspect-square"
              >
                <FutureCampaignRing year={yr} />
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* --------------------------------------------------------------- */}
        {/* SECTION 3: WHO'S BEHIND IT? + MUSIC AUSTRALIA EMBLEM            */}
        {/* --------------------------------------------------------------- */}
        <section className="mx-auto w-full max-w-[1380px] px-6 py-20 sm:px-10 md:py-32">
          <ScrollReveal>
            <h2
              className="text-center font-normal uppercase text-white"
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 'clamp(3.3rem, 7.6vw, 7.2rem)',
                lineHeight: 0.96,
                letterSpacing: '-0.02em',
              }}
            >
              {cfg.behindHeading}
            </h2>
          </ScrollReveal>

          <ScrollReveal delayMs={100}>
            <div className="mx-auto mt-14 sm:mt-20 grid max-w-[1260px] grid-cols-1 items-center gap-12 md:grid-cols-[1.45fr_1fr] md:gap-16">
              <p
                className="font-normal text-white"
                style={{
                  fontFamily: SERIF_FONT,
                  fontSize: 'clamp(1.7rem, 2.75vw, 2.75rem)',
                  lineHeight: 1.24,
                  letterSpacing: '-0.01em',
                }}
              >
                {cfg.behindParagraph}
              </p>

              <div className="flex items-center justify-center md:justify-end">
                <MusicAustraliaEmblem
                  line1={cfg.behindLogo.line1}
                  line2={cfg.behindLogo.line2}
                />
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* --------------------------------------------------------------- */}
        {/* SECTION 4: CREDITS + DOUBLE-BORDER 2026 PILL + HAIRLINE TABLE   */}
        {/* --------------------------------------------------------------- */}
        <section className="mx-auto w-full max-w-[1360px] px-6 pt-16 pb-10 sm:px-10 md:pt-24 md:pb-16">
          <ScrollReveal>
            <h2
              className="text-center font-normal uppercase text-white"
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 'clamp(3.3rem, 7.6vw, 7.2rem)',
                lineHeight: 0.96,
                letterSpacing: '-0.02em',
              }}
            >
              {cfg.creditsHeading}
            </h2>
          </ScrollReveal>

          {/* Signature Double-Ring White Year Pill ("2026") */}
          <div className="mt-10 mb-14 flex justify-center md:mt-12 md:mb-16">
            <div className="inline-flex rounded-full border border-white/90 p-[4px]">
              <span
                className="inline-flex items-center justify-center rounded-full bg-white px-6 py-2 text-[13px] font-medium tracking-[0.06em] text-black"
                style={{ fontFamily: MONO_FONT }}
              >
                {cfg.creditsYear}
              </span>
            </div>
          </div>

          {/* Hairline Credits Rows */}
          <div className="mx-auto max-w-[1240px]">
            {cfg.credits.map((row) => (
              <div
                key={row.role}
                className="flex flex-col gap-1.5 border-b border-white/25 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 md:py-6"
                style={{
                  fontFamily: SERIF_FONT,
                  fontSize: 'clamp(1.45rem, 2.35vw, 2.35rem)',
                  lineHeight: 1.2,
                }}
              >
                <span className="font-normal text-white">{row.role}</span>

                <div className="flex flex-wrap items-baseline gap-x-2 text-white sm:justify-end sm:text-right">
                  {row.partners.map((partner, idx) => (
                    <React.Fragment key={partner.name}>
                      {idx > 0 && <span className="text-white/90">&amp;</span>}
                      {partner.href ? (
                        partner.href.startsWith('http') ? (
                          <a
                            href={partner.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => sound.playClick()}
                            className="underline decoration-1 underline-offset-[5px] transition-colors hover:text-[#daff00]"
                          >
                            {partner.name}
                          </a>
                        ) : (
                          <Link
                            href={partner.href}
                            onClick={() => sound.playClick()}
                            className="underline decoration-1 underline-offset-[5px] transition-colors hover:text-[#daff00]"
                          >
                            {partner.name}
                          </Link>
                        )
                      ) : (
                        <span>{partner.name}</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Closing Transition CTA into the 3D CD Experience (/player) */}
          <ScrollReveal delayMs={120}>
            <div className="mt-24 sm:mt-28 flex flex-col items-center text-center">
              <p
                className="mb-6 text-[11px] sm:text-[12px] font-semibold uppercase tracking-[0.22em] text-[#FF7FEC]"
                style={{ fontFamily: MONO_FONT }}
              >
                {cfg.closingEyebrow}
              </p>

              <Link
                href={cfg.closingCtaHref}
                onClick={() => sound.playClick()}
                className="group inline-flex rounded-full border border-[#daff00]/90 p-[5px] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#daff00]"
              >
                <span
                  className="inline-flex min-h-[52px] items-center gap-3 rounded-full bg-[#daff00] px-8 sm:px-11 text-[13px] sm:text-[14px] font-bold uppercase tracking-[0.14em] text-black transition-colors group-hover:bg-white"
                  style={{ fontFamily: MONO_FONT }}
                >
                  <span>{cfg.closingCtaLabel}</span>
                  <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1">
                    →
                  </span>
                </span>
              </Link>
            </div>
          </ScrollReveal>
        </section>

        {/* --------------------------------------------------------------- */}
        {/* FOOTER: INTERACTIVE 2D PHYSICS FLOWER BOUQUET PILE              */}
        {/* --------------------------------------------------------------- */}
        <FlowerPhysicsPile />
      </main>
    </div>
  );
}
