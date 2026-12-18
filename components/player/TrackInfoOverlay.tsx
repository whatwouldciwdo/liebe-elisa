'use client';

import React from 'react';
import { STREAMING_SERVICES, TrackData } from '@/lib/playlistPlayerRenderer';
import { sound } from '@/lib/audio';

interface TrackInfoOverlayProps {
  track: TrackData | undefined;
  top: number;
  isMobile: boolean;
  showStreamIcons: boolean;
}

function StreamingIconSvg({ id, isMobile }: { id: string; isMobile: boolean }) {
  const scale = isMobile ? 0.88 : 1;

  switch (id) {
    case 'amazon-music': {
      const w = Math.round(31 * scale);
      const h = Math.round(18 * scale);
      return (
        <svg
          width={w}
          height={h}
          viewBox="0 0 64 36"
          fill="none"
          aria-hidden="true"
          className="block overflow-visible"
        >
          {/* Crisp geometric "music" wordmark */}
          <text
            x="32"
            y="19.5"
            textAnchor="middle"
            fill="currentColor"
            fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
            fontWeight="600"
            fontSize="18.5"
            letterSpacing="-0.3"
          >
            music
          </text>
          {/* Amazon smile arc */}
          <path
            d="M12 25.5C21.5 31.6 36.5 31.8 48.2 26.0"
            stroke="currentColor"
            strokeWidth="2.0"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M44.5 24.4L50.0 25.1L47.9 29.8"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    }

    case 'apple-music': {
      const s = Math.round(21 * scale);
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block">
          <defs>
            <mask id="apple-music-cutout">
              <rect width="24" height="24" fill="white" />
              {/* Double-beamed eighth note cutout */}
              <path
                d="M16.9 5.2L9.4 6.7C8.95 6.8 8.65 7.18 8.65 7.64V15.45C8.2 15.22 7.64 15.14 7.06 15.28C5.86 15.56 5.06 16.58 5.28 17.55C5.5 18.52 6.66 19.08 7.86 18.8C8.92 18.55 9.65 17.73 9.65 16.86V10.05L15.9 8.78V14.05C15.45 13.82 14.89 13.74 14.31 13.88C13.11 14.16 12.31 15.18 12.53 16.15C12.75 17.12 13.91 17.68 15.11 17.4C16.17 17.15 16.9 16.33 16.9 15.46V5.2Z"
                fill="black"
              />
            </mask>
          </defs>
          <rect
            x="1.5"
            y="1.5"
            width="21"
            height="21"
            rx="5"
            fill="currentColor"
            mask="url(#apple-music-cutout)"
          />
        </svg>
      );
    }

    case 'qobuz': {
      const w = Math.round(31 * scale);
      const h = Math.round(13 * scale);
      return (
        <svg
          width={w}
          height={h}
          viewBox="0 0 68 24"
          fill="none"
          aria-hidden="true"
          className="block overflow-visible"
        >
          <text
            x="34"
            y="16.5"
            textAnchor="middle"
            fill="currentColor"
            fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
            fontWeight="600"
            fontSize="17.5"
            letterSpacing="0.3"
          >
            qobuz
          </text>
        </svg>
      );
    }

    case 'spotify': {
      const s = Math.round(21 * scale);
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block">
          <defs>
            <mask id="spotify-cutout">
              <rect width="24" height="24" fill="white" />
              <path
                d="M6.3 9.7C9.9 8.65 14.4 8.9 17.85 10.85"
                stroke="black"
                strokeWidth="2.0"
                strokeLinecap="round"
              />
              <path
                d="M7.3 13.0C10.35 12.15 13.95 12.4 16.8 14.0"
                stroke="black"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <path
                d="M8.3 16.05C10.8 15.4 13.55 15.6 15.8 16.9"
                stroke="black"
                strokeWidth="1.45"
                strokeLinecap="round"
              />
            </mask>
          </defs>
          <circle cx="12" cy="12" r="10.5" fill="currentColor" mask="url(#spotify-cutout)" />
        </svg>
      );
    }

    case 'tidal': {
      const w = Math.round(25 * scale);
      const h = Math.round(17 * scale);
      return (
        <svg width={w} height={h} viewBox="0 0 36 24" fill="none" aria-hidden="true" className="block">
          {/* 4-diamond Tidal T mark */}
          <polygon points="6,1 11.5,6.5 6,12 0.5,6.5" fill="currentColor" />
          <polygon points="18,1 23.5,6.5 18,12 12.5,6.5" fill="currentColor" />
          <polygon points="30,1 35.5,6.5 30,12 24.5,6.5" fill="currentColor" />
          <polygon points="18,12.5 23.5,18 18,23.5 12.5,18" fill="currentColor" />
        </svg>
      );
    }

    case 'youtube-music': {
      const s = Math.round(21 * scale);
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block">
          <defs>
            <mask id="yt-music-cutout">
              <rect width="24" height="24" fill="white" />
              <circle cx="12" cy="12" r="6.1" stroke="black" strokeWidth="1.35" fill="none" />
              <polygon points="10.2,9.0 15.6,12 10.2,15.0" fill="black" />
            </mask>
          </defs>
          <circle cx="12" cy="12" r="10.5" fill="currentColor" mask="url(#yt-music-cutout)" />
        </svg>
      );
    }

    default:
      return null;
  }
}

export default function TrackInfoOverlay({
  track,
  top,
  isMobile,
  showStreamIcons,
}: TrackInfoOverlayProps) {
  if (!track) return null;

  const query = encodeURIComponent(`${track.name} ${track.artist.name}`);

  return (
    <div
      className="pointer-events-none fixed left-0 right-0 z-10 flex flex-col items-center px-4 text-center"
      style={{
        top: `${Math.round(top)}px`,
        fontFamily:
          'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
      }}
    >
      {/* Crisp Track Title */}
      <div
        className="max-w-[92vw] truncate font-semibold tracking-[0.02em]"
        style={{
          fontSize: isMobile ? '16px' : '18px',
          lineHeight: isMobile ? '22px' : '25px',
          color: '#eb80dc',
        }}
      >
        {track.name}
      </div>

      {/* Crisp Artist Name */}
      <div
        className="max-w-[92vw] truncate font-medium tracking-[0.02em]"
        style={{
          fontSize: isMobile ? '14.5px' : '17px',
          lineHeight: isMobile ? '20px' : '24px',
          color: '#de78cf',
        }}
      >
        {track.artist.name}
      </div>

      {/* 6 Razor-Sharp Vector Streaming Service Icons */}
      {showStreamIcons && (
        <div
          className="pointer-events-auto flex items-center justify-center"
          style={{
            marginTop: isMobile ? '10px' : '13px',
            gap: isMobile ? '14px' : '18px',
          }}
        >
          {STREAMING_SERVICES.map((svc) => {
            const directLink = Array.isArray(track.links)
              ? track.links.find((l) => l && (l.id === svc.id || l.service === svc.id) && typeof l.url === 'string' && l.url.trim())?.url
              : undefined;
            const href = directLink || `${svc.url}${query}`;
            return (
              <a
                key={svc.id}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                title={`Listen on ${svc.name}`}
                aria-label={`Search ${track.name} by ${track.artist.name} on ${svc.name}`}
                onPointerDown={(e) => e.stopPropagation()}
                onMouseEnter={() => sound.playHover()}
                onClick={() => sound.playClick()}
                className="flex items-center justify-center text-[#f77ee6] transition-all duration-150 hover:scale-110 hover:text-white focus:outline-none focus-visible:text-white"
                style={{
                  minHeight: '24px',
                }}
              >
                <StreamingIconSvg id={svc.id} isMobile={isMobile} />
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
