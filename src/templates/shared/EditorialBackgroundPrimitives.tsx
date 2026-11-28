import React from 'react';

export interface EditorialSurfaceTokens {
  base: string;
  lightRegion: string;
  warmDepth: string;
  surfaceFill: string;
  surfaceElevated: string;
  borderSubtle: string;
  borderStrong: string;
  shadowSoft: string;
  gridMinor: string;
  gridMajor: string;
  accentTeal: string;
  accentAmber: string;
  ink: string;
  muted: string;
}

/**
 * Deterministic multi-pocket studio daylight wash.
 * Smooth tonal depth without dark vintage vignettes or harsh glowing hotspots.
 */
export const SoftLightField: React.FC<{
  base: string;
  topLight: string;
  warmEdge: string;
  tintA?: string;
  tintB?: string;
}> = ({base, topLight, warmEdge, tintA = 'rgba(23, 102, 93, 0.045)', tintB = 'rgba(217, 169, 78, 0.055)'}) => (
  <div
    data-bg-layer="soft-light-field"
    style={{
      position: 'absolute',
      inset: 0,
      backgroundColor: base,
      backgroundImage: [
        `radial-gradient(ellipse 85% 48% at 22% 14%, ${topLight} 0%, transparent 72%)`,
        `radial-gradient(ellipse 68% 42% at 84% 24%, ${tintA} 0%, transparent 70%)`,
        `radial-gradient(ellipse 75% 46% at 18% 82%, ${tintB} 0%, transparent 72%)`,
        `linear-gradient(180deg, ${topLight} 0%, ${base} 46%, ${warmEdge} 100%)`,
      ].join(', '),
      pointerEvents: 'none',
    }}
  />
);

/**
 * Ultra-fine stationary paper weave micro-grain.
 * 100% deterministic across frames (zero random noise, zero flicker/moiré in H.264 MP4).
 */
export const MicroGrainLayer: React.FC<{
  patternId: string;
  opacity?: number;
  dotColor?: string;
}> = ({patternId, opacity = 0.055, dotColor = '#6B5D47'}) => (
  <svg
    data-bg-layer="micro-grain"
    width={1080}
    height={1920}
    viewBox="0 0 1080 1920"
    style={{position: 'absolute', inset: 0, pointerEvents: 'none', opacity}}
    aria-hidden="true"
  >
    <defs>
      <pattern id={patternId} width="64" height="64" patternUnits="userSpaceOnUse">
        <circle cx="14" cy="18" r="0.85" fill={dotColor} />
        <circle cx="46" cy="12" r="0.7" fill={dotColor} opacity="0.7" />
        <circle cx="28" cy="48" r="0.8" fill={dotColor} opacity="0.8" />
        <circle cx="56" cy="42" r="0.65" fill={dotColor} opacity="0.65" />
      </pattern>
    </defs>
    <rect x={0} y={0} width={1080} height={1920} fill={`url(#${patternId})`} />
  </svg>
);

/**
 * Structured analytical grid with automatic center-stage softening so thin line charts,
 * histograms, and scatter plots remain razor-sharp with zero background moiré.
 */
export const StructuralGridLayer: React.FC<{
  idPrefix: string;
  minorStroke: string;
  majorStroke: string;
  minorStep?: number;
  majorStep?: number;
  softenCenter?: boolean;
}> = ({idPrefix, minorStroke, majorStroke, minorStep = 60, majorStep = 240, softenCenter = true}) => (
  <svg
    data-bg-layer="structural-grid"
    width={1080}
    height={1920}
    viewBox="0 0 1080 1920"
    style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
    aria-hidden="true"
  >
    <defs>
      <pattern id={`${idPrefix}-minor`} width={minorStep} height={minorStep} patternUnits="userSpaceOnUse">
        <path d={`M ${minorStep} 0 L 0 0 0 ${minorStep}`} fill="none" stroke={minorStroke} strokeWidth="1" />
      </pattern>
      <pattern id={`${idPrefix}-major`} width={majorStep} height={majorStep} patternUnits="userSpaceOnUse">
        <path d={`M ${majorStep} 0 L 0 0 0 ${majorStep}`} fill="none" stroke={majorStroke} strokeWidth="1.25" />
      </pattern>
      {softenCenter && (
        <radialGradient id={`${idPrefix}-center-fade`} cx="50%" cy="46%" r="48%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="68%" stopColor="#FFFFFF" stopOpacity="0.68" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
        </radialGradient>
      )}
      {softenCenter && (
        <mask id={`${idPrefix}-mask`}>
          <rect x={0} y={0} width={1080} height={1920} fill={`url(#${idPrefix}-center-fade)`} />
        </mask>
      )}
    </defs>
    <g mask={softenCenter ? `url(#${idPrefix}-mask)` : undefined}>
      <rect x={0} y={0} width={1080} height={1920} fill={`url(#${idPrefix}-minor)`} />
      <rect x={0} y={0} width={1080} height={1920} fill={`url(#${idPrefix}-major)`} />
    </g>
  </svg>
);

/**
 * Peripheral organic editorial curves & translucent geometric accents for Synthetic.
 * Kept strictly in peripheral margins so central illustrations stay unobstructed.
 */
export const OrganicEditorialShapes: React.FC<{
  tealColor?: string;
  amberColor?: string;
  lineColor?: string;
  shiftX?: number;
  shiftY?: number;
}> = ({
  tealColor = '#17665D',
  amberColor = '#C9953B',
  lineColor = '#BFA983',
  shiftX = 0,
  shiftY = 0,
}) => (
  <svg
    data-bg-layer="organic-editorial-shapes"
    width={1080}
    height={1920}
    viewBox="0 0 1080 1920"
    style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
    aria-hidden="true"
  >
    {/* Top-right soft organic editorial arc */}
    <g transform={`translate(${shiftX * 0.25}, ${shiftY * 0.25})`}>
      <circle cx={985} cy={135} r={210} fill={tealColor} fillOpacity={0.055} />
      <circle cx={965} cy={145} r={148} fill="none" stroke={tealColor} strokeWidth={1.25} strokeOpacity={0.12} />
      <path
        d="M 740 -20 C 820 120, 960 155, 1110 265"
        fill="none"
        stroke={lineColor}
        strokeWidth={1.5}
        strokeOpacity={0.28}
      />
    </g>
    {/* Lower-left warm amber editorial ribbon */}
    <g transform={`translate(${-shiftX * 0.2}, ${shiftY * 0.2})`}>
      <circle cx={86} cy={1445} r={195} fill={amberColor} fillOpacity={0.065} />
      <path
        d="M -40 1310 C 110 1360, 170 1510, 85 1690"
        fill="none"
        stroke={amberColor}
        strokeWidth={1.4}
        strokeOpacity={0.18}
      />
    </g>
    {/* Fine peripheral editorial frame */}
    <rect
      x={34}
      y={38}
      width={1012}
      height={1844}
      rx={28}
      fill="none"
      stroke={lineColor}
      strokeWidth={1.2}
      strokeOpacity={0.34}
    />
  </svg>
);

