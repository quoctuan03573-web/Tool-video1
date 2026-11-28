import React from 'react';
import {
  SoftLightField,
  StructuralGridLayer,
  MicroGrainLayer,
} from '../../shared/EditorialBackgroundPrimitives';

export const chartPaper = '#F6F1E5';

export const CHART_SURFACE_TOKENS = {
  base: '#F6F1E5',
  lightRegion: '#FAF7EE',
  warmDepth: '#ECE4D1',
  surfaceFill: '#FCF9F2',
  surfaceElevated: '#FFFFFF',
  borderSubtle: '#DDD3BE',
  borderStrong: '#C5B89D',
  shadowSoft: '0 6px 20px rgba(30, 46, 53, 0.055)',
  gridMinor: 'rgba(30, 46, 53, 0.042)',
  gridMajor: 'rgba(30, 46, 53, 0.072)',
  accentTeal: '#287F79',
  accentAmber: '#AA842D',
  ink: '#1E2E35',
  muted: '#53626A',
} as const;

export const chartPaperStyle: React.CSSProperties = {
  backgroundColor: CHART_SURFACE_TOKENS.base,
  backgroundImage: `linear-gradient(180deg, ${CHART_SURFACE_TOKENS.lightRegion} 0%, ${CHART_SURFACE_TOKENS.base} 50%, ${CHART_SURFACE_TOKENS.warmDepth} 100%)`,
};

/**
 * Modernized Analytical Data Editorial Backdrop for Template-Chart.
 * Visually distinct from Synthetic:
 * - Structured architectural coordinate grid softened across the central plotting area
 * - Publication-grade header hairline & subtle corner registration ticks
 * - Zero intrusive organic blobs or vintage noise that could interfere with histograms/scatter/lines
 * - 100% deterministic across Scene-Based and Continuous Canvas clips.
 */
export const ChartPaperBackdrop: React.FC<{
  children?: React.ReactNode;
}> = ({children}) => (
  <div
    data-chart-paper
    data-bg-style="chart-analytical-editorial-v2"
    style={{
      position: 'absolute',
      inset: 0,
      backgroundColor: CHART_SURFACE_TOKENS.base,
      overflow: 'hidden',
    }}
  >
    <SoftLightField
      base={CHART_SURFACE_TOKENS.base}
      topLight={CHART_SURFACE_TOKENS.lightRegion}
      warmEdge={CHART_SURFACE_TOKENS.warmDepth}
      tintA="rgba(40, 127, 121, 0.036)"
      tintB="rgba(170, 132, 45, 0.038)"
    />
    <StructuralGridLayer
      idPrefix="chart-analytical-grid-v2"
      minorStroke={CHART_SURFACE_TOKENS.gridMinor}
      majorStroke={CHART_SURFACE_TOKENS.gridMajor}
      minorStep={60}
      majorStep={240}
      softenCenter={true}
    />
    <MicroGrainLayer patternId="chart-editorial-grain-v2" opacity={0.035} dotColor="#6A5F4D" />
    {/* Subtle publication masthead rule & analytical corner registration ticks */}
    <svg
      data-bg-layer="analytical-registration"
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
      aria-hidden="true"
    >
      <line x1={56} y1={52} x2={1024} y2={52} stroke={CHART_SURFACE_TOKENS.borderStrong} strokeWidth={1.5} strokeOpacity={0.55} />
      <line x1={56} y1={52} x2={184} y2={52} stroke={CHART_SURFACE_TOKENS.accentTeal} strokeWidth={2.5} strokeOpacity={0.75} />
      <line x1={56} y1={1476} x2={1024} y2={1476} stroke={CHART_SURFACE_TOKENS.borderStrong} strokeWidth={1.2} strokeDasharray="6 6" strokeOpacity={0.45} />
      {/* Corner registration ticks */}
      <path d="M 44 68 V 44 H 68 M 1012 44 H 1036 V 68 M 44 1852 V 1876 H 68 M 1012 1876 H 1036 V 1852" fill="none" stroke={CHART_SURFACE_TOKENS.borderStrong} strokeWidth={1.4} strokeOpacity={0.6} />
    </svg>
    {children}
  </div>
);

