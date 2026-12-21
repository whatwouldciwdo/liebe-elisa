'use client';

import React from 'react';

interface DiscLoaderProps {
  lead?: string;
  accent?: string;
  label?: string;
}

const EQ_DELAYS = [0, 140, 280, 190, 70];

export default function DiscLoader({
  lead = 'Loading',
  accent = 'page.',
  label = 'PREPARING EXPERIENCE',
}: DiscLoaderProps) {
  return (
    <div
      className="disc-loader-root"
      role="status"
      aria-live="polite"
      aria-label={`${lead} ${accent}`}
    >
      {/* Subtle monochrome film-grain matching the site */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          opacity: 0.04,
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.8) 0.55px, transparent 0.55px)',
          backgroundSize: '5px 5px',
        }}
      />

      {/* Spinning Pink-Chrome Optical CD Disc */}
      <div className="disc-loader-stage" aria-hidden="true">
        <div className="disc-loader-halo" />
        <div className="disc-loader-disc" />
        <div className="disc-loader-hub">
          <div className="disc-loader-spindle" />
        </div>
      </div>

      {/* Editorial Title + Equalizer + Sweeping Pink Track */}
      <div className="disc-loader-caption">
        <p className="disc-loader-title">
          {lead} <em>{accent}</em>
        </p>

        <div className="disc-loader-meta">
          <span className="disc-loader-tag">#031</span>
          <span aria-hidden="true">/</span>
          <span>{label}</span>
          <span className="disc-loader-eq" aria-hidden="true">
            {EQ_DELAYS.map((delay, i) => (
              <span
                key={i}
                className="disc-loader-eq-bar"
                style={{ animationDelay: `${delay}ms` }}
              />
            ))}
          </span>
        </div>

        <div className="disc-loader-track" aria-hidden="true">
          <div className="disc-loader-bar" />
        </div>
      </div>
    </div>
  );
}
