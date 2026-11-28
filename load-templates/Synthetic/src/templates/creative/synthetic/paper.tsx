import React from 'react';
import {SYNTHETIC_PAPER_COLORS as C} from './design';

export const syntheticPaper = C.paper;

export const syntheticPaperStyle: React.CSSProperties = {
  backgroundColor: C.paper,
  backgroundImage: [
    `radial-gradient(circle at 50% 36%, ${C.paperLight} 0%, ${C.paper} 58%, ${C.paperDeep} 100%)`,
    `linear-gradient(to right, ${C.gridLine} 1px, transparent 1px)`,
    `linear-gradient(to bottom, ${C.gridLine} 1px, transparent 1px)`,
    `linear-gradient(to right, ${C.gridMajor} 1px, transparent 1px)`,
    `linear-gradient(to bottom, ${C.gridMajor} 1px, transparent 1px)`,
  ].join(', '),
  backgroundSize: '100% 100%, 48px 48px, 48px 48px, 240px 240px, 240px 240px',
};

/**
 * Deterministic warm illustrated paper backdrop.
 * Renders warm cream stock (#F6EFDF), editorial grid lines, subtle paper fiber grain,
 * and soft warm vignette so exported video frames never appear sterile white.
 */
export const SyntheticPaperBackdrop: React.FC<{
  parallaxX?: number;
  parallaxY?: number;
  children?: React.ReactNode;
}> = ({parallaxX = 0, parallaxY = 0, children}) => {
  const ox = Math.round(parallaxX * 0.35);
  const oy = Math.round(parallaxY * 0.35);
  return (
    <div
      data-synthetic-paper
      style={{
        position: 'absolute',
        inset: 0,
        ...syntheticPaperStyle,
        backgroundPosition: `0 0, ${ox}px ${oy}px, ${ox}px ${oy}px, ${ox}px ${oy}px, ${oy}px ${oy}px`,
        boxShadow: 'inset 0 0 120px rgba(135, 104, 62, 0.12)',
        overflow: 'hidden',
      }}
    >
      {/* Subtle deterministic paper fiber texture & editorial corner marks */}
      <svg
        width={1080}
        height={1920}
        viewBox="0 0 1080 1920"
        style={{position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.42}}
        aria-hidden="true"
      >
        <defs>
          <pattern id="synthetic-paper-dots" width="96" height="96" patternUnits="userSpaceOnUse">
            <circle cx="24" cy="24" r="1.1" fill="#8B7352" fillOpacity="0.18" />
            <circle cx="72" cy="68" r="0.9" fill="#8B7352" fillOpacity="0.14" />
            <path d="M 12 52 Q 18 50 24 53" fill="none" stroke="#8B7352" strokeWidth="0.7" strokeOpacity="0.12" />
            <path d="M 58 18 Q 65 21 71 17" fill="none" stroke="#8B7352" strokeWidth="0.7" strokeOpacity="0.12" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="1080" height="1920" fill="url(#synthetic-paper-dots)" />
        {/* Fine editorial frame rule */}
        <rect
          x="36"
          y="44"
          width="1008"
          height="1832"
          rx="24"
          fill="none"
          stroke="#C8B99C"
          strokeWidth="1.5"
          strokeOpacity="0.55"
        />
      </svg>
      {children}
    </div>
  );
};

