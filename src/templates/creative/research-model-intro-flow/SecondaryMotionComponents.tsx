import React from 'react';
import {RMIF_PALETTE as P, RMIF_FONTS as F} from './theme';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

/**
 * Multi-Stage Bottom Summary Strip (Secondary Motion Director: `multi-stage-unfold`).
 * Deterministic pure function of `localTime` (seconds since current phase/callout start):
 * - Stage 1 (0.00–0.18s): Leading anchor marker dot settles in cleanly
 * - Stage 2 (0.10–0.44s): Container unfolds horizontally from left anchor via clip-path
 * - Stage 3 (0.26–0.58s): Content text reveals cleanly with subtle horizontal mask (0 layout shift)
 * - Stage 4 (0.65–1.45s): Subtle keyword accent underline illuminates the leading clause
 * - Stage 5 (1.45s+): Calm hold state for effortless reading
 */
export const AnimatedSummaryStrip: React.FC<{
  text: string;
  localTime: number;
  tone?: 'teal' | 'honey' | 'warning';
  anchorHint?: string | null;
}> = ({text, localTime, tone = 'teal', anchorHint = null}) => {
  const t = Math.max(0, localTime);

  // Stage 1: Leading marker dot settle
  const markerP = easeOutCubic(t / 0.18);
  // Stage 2: Container horizontal unfold (left -> right)
  const unfoldP = easeOutCubic((t - 0.10) / 0.34);
  const clipRightPct = Number(((1 - unfoldP) * 94).toFixed(2));
  // Stage 3: Text content reveal
  const textP = easeOutCubic((t - 0.26) / 0.32);
  const textShiftX = Number(((1 - textP) * 14).toFixed(2));
  // Stage 4: Subtle leading keyword emphasis sheen (peaks around 0.95s, settles gently)
  const emphIn = easeOutCubic((t - 0.62) / 0.32);
  const emphOut = 1 - 0.45 * easeOutCubic((t - 1.25) / 0.55);
  const accentBarScale = Number((emphIn * emphOut).toFixed(3));

  const borderColor = tone === 'warning' ? P.warning : tone === 'honey' ? P.honey : P.teal;
  const parts = String(text).split('·');
  const leadClause = parts[0]?.trim() ?? text;
  const restClause = parts.length > 1 ? ' · ' + parts.slice(1).map(s => s.trim()).join(' · ') : '';

  const stageLabel =
    t < 0.18 ? 'stage1-anchor' :
    t < 0.44 ? 'stage2-unfold' :
    t < 0.62 ? 'stage3-content' :
    t < 1.45 ? 'stage4-emphasis' :
    'stage5-hold';

  return (
    <div
      data-qa-id="workspace-ticker"
      data-qa-role="label"
      data-motion-grammar="multi-stage-unfold"
      data-motion-stage={stageLabel}
      style={{
        position: 'absolute',
        left: 72,
        top: 1384,
        width: 936,
        height: 56,
        borderRadius: 14,
        backgroundColor: P.surfaceElevated,
        border: `1.5px solid ${borderColor}`,
        boxShadow: '0 4px 14px rgba(32, 50, 57, 0.06)',
        padding: '0 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        fontSize: 19,
        fontWeight: 700,
        color: P.ink,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        clipPath: `inset(0 ${clipRightPct}% 0 0 round 14px)`,
        zIndex: 20,
      }}
    >
      {/* Stage 1: Leading Anchor Marker */}
      <span
        style={{
          width: 11,
          height: 11,
          borderRadius: 999,
          backgroundColor: anchorHint ? P.teal : P.honey,
          boxShadow: `0 0 0 ${Math.round(3 * markerP)}px rgba(229, 181, 72, 0.28)`,
          transform: `scale(${0.4 + 0.6 * markerP})`,
          opacity: markerP,
          flexShrink: 0,
        }}
      />

      {/* Stage 3 & 4: Masked Text + Subtle Keyword Accent Underline */}
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          opacity: textP,
          transform: `translateX(${textShiftX}px)`,
        }}
      >
        <span style={{position: 'relative', display: 'inline-block', color: P.teal, fontWeight: 800}}>
          {leadClause}
          <span
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: -2,
              height: 2.5,
              borderRadius: 2,
              backgroundColor: P.honey,
              transformOrigin: 'left center',
              transform: `scaleX(${accentBarScale})`,
              opacity: accentBarScale,
            }}
          />
        </span>
        {restClause && <span style={{color: P.ink, fontWeight: 700}}>{restClause}</span>}
      </span>
    </div>
  );
};

/**
 * Context Badge (`short-slide-border-trace` grammar).
 * Short 10px slide + subtle border accent settle; zero heavy bounce.
 */
export const AnimatedContextBadge: React.FC<{
  text: string;
  localTime: number;
  tone?: 'teal' | 'honey';
  align?: 'left' | 'right';
}> = ({text, localTime, tone = 'teal', align = 'left'}) => {
  const p = easeOutCubic(Math.max(0, localTime) / 0.28);
  const dx = (1 - p) * (align === 'left' ? -10 : 10);
  const isTeal = tone === 'teal';

  return (
    <div
      data-motion-grammar="short-slide-border-trace"
      style={{
        padding: align === 'left' ? '7px 20px' : '5px 14px',
        borderRadius: 999,
        backgroundColor: isTeal ? P.tealSoft : P.honeySoft,
        border: `1.5px solid ${isTeal ? P.teal : P.honey}`,
        color: isTeal ? P.teal : P.ink,
        fontSize: align === 'left' ? 19 : 16,
        fontWeight: align === 'left' ? 800 : 700,
        letterSpacing: align === 'left' ? '0.03em' : '0.01em',
        whiteSpace: 'nowrap',
        opacity: 0.45 + 0.55 * p,
        transform: `translateX(${dx.toFixed(1)}px)`,
      }}
    >
      {text}
    </div>
  );
};

/**
 * Statistical KPI Card (`metric-value-emphasis` grammar).
 * Staggered soft vertical settle + subtle value highlight sweep without fake count-up.
 */
export const AnimatedStatCard: React.FC<{
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'teal' | 'honey' | 'blue' | 'warning';
  localTime: number;
  revealAt: number;
}> = ({label, value, sublabel, tone = 'teal', localTime, revealAt}) => {
  const dt = Math.max(0, localTime - revealAt);
  const enterP = localTime < revealAt ? 0 : easeOutCubic(dt / 0.34);
  const dy = (1 - enterP) * 12;
  const sweepP = localTime < revealAt + 0.25 ? 0 : Math.sin(clamp01((dt - 0.25) / 0.65) * Math.PI);

  return (
    <div
      data-motion-grammar="metric-value-emphasis"
      style={{
        flex: 1,
        padding: '10px 14px',
        borderRadius: 14,
        backgroundColor: P.surfaceElevated,
        border: `1.5px solid ${tone === 'honey' ? P.honey : tone === 'blue' ? P.blue : P.teal}`,
        opacity: enterP,
        transform: `translateY(${dy.toFixed(1)}px)`,
      }}
    >
      <div style={{fontSize: 14, fontWeight: 700, color: P.muted}}>{label}</div>
      <div
        style={{
          display: 'inline-block',
          fontFamily: F.mono,
          fontSize: 26,
          fontWeight: 800,
          color: P.ink,
          marginTop: 2,
          padding: '0 6px',
          marginLeft: -6,
          borderRadius: 8,
          backgroundColor: `rgba(229, 181, 72, ${(0.24 * sweepP).toFixed(3)})`,
        }}
      >
        {value}
      </div>
      {sublabel && <div style={{fontSize: 13, color: P.muted, marginTop: 2}}>{sublabel}</div>}
    </div>
  );
};

