import React from 'react';
import {interpolate} from 'remotion';

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

/**
 * Smooth during active motion (0 < p < 1), pixel-snapped to exact integers at rest (p <= 0 or p >= 1)
 * so settled bordered cards and typography never experience Chromium half-pixel shimmer.
 */
export function snapSettled(value: number, progress: number): number {
  if (progress <= 0.001 || progress >= 0.999) return Math.round(value);
  return Number(value.toFixed(2));
}

export interface TitleWordGroup {
  text: string;
  emphasis?: boolean;
  emphasisColor?: string;
  underlineDraw?: boolean;
}

export interface ChoreographedTitleProps {
  /** Semantic role determines motion grammar */
  kind: 'opening' | 'section' | 'metric' | 'chart-headline' | 'summary';
  /** Global continuous clock in seconds (never segment-local reset) */
  time: number;
  /** Start time of reveal in seconds */
  startSec: number;
  /** Optional kicker eyebrow above title */
  kicker?: string;
  kickerColor?: string;
  /** Semantic word groups for staggered masked reveal (preserves frozen line breaks) */
  groups: TitleWordGroup[];
  /** Optional subtitle/supporting line revealed after main idea lands */
  supportingLine?: string;
  /** Optional metric badge for non-Chart title roles; chart-headline ignores it */
  metricStat?: string;
  metricColor?: string;
  /** Optional condensation trigger (e.g. 0 -> 1 when visual area expands; uses GPU scale, NEVER fontSize!) */
  condenseProgress?: number;
  condenseScale?: number;
  condenseShiftY?: number;
  /** Positioning & typography */
  top?: number;
  left?: number;
  right?: number;
  align?: 'left' | 'center';
  fontSize?: number;
  inkColor?: string;
  accentColor?: string;
  ruleColor?: string;
  fontFamily?: string;
  bodyFontFamily?: string;
}

/**
 * Shared Motion-Designed Editorial Title Primitive.
 * - Multi-beat progression: kicker sweep -> staggered masked word-group reveal -> semantic keyword underline/emphasis -> supporting line -> optional condensation.
 * - Layout-stable: freezes fontSize & line breaks; condensation uses GPU transform only (`scale` + `translateY`) with `transform: none` when settled.
 * - Zero automatic first-word coloring: emphasis only where `group.emphasis === true`.
 */
export const ChoreographedTitle: React.FC<ChoreographedTitleProps> = ({
  kind,
  time,
  startSec,
  kicker,
  kickerColor = '#287F79',
  groups,
  supportingLine,
  metricStat,
  metricColor = '#BC623D',
  condenseProgress = 0,
  condenseScale = 0.84,
  condenseShiftY = -44,
  top = 76,
  left = 72,
  right = 72,
  align = 'left',
  fontSize = 54,
  inkColor = '#203239',
  accentColor = '#287F79',
  ruleColor = '#BC623D',
  fontFamily = '"Times New Roman", Georgia, serif',
  bodyFontFamily = '"Be Vietnam Pro", system-ui, sans-serif',
}) => {
  const dt = Math.max(0, time - startSec);
  const pKicker = easeOutCubic(dt / 0.45);
  const pRule = easeOutCubic((dt - 0.52) / 0.55);
  const pSupport = easeOutCubic((dt - 0.72) / 0.5);
  const cp = clamp(condenseProgress);

  const isSettledCondense = cp <= 0.001;
  const scale = isSettledCondense ? 1 : Number(interpolate(cp, [0, 1], [1, condenseScale]).toFixed(4));
  const shiftY = isSettledCondense ? 0 : snapSettled(interpolate(cp, [0, 1], [0, condenseShiftY]), cp);
  const wrapperTransform = isSettledCondense ? 'none' : `translateY(${shiftY}px) scale(${scale})`;
  const plainTitle = groups.map(g => g.text).join(' ');

  return (
    <div
      data-editorial-title={plainTitle}
      data-title-kind={kind}
      data-title-settled={isSettledCondense && pSupport >= 0.999 ? 'true' : 'false'}
      style={{
        position: 'absolute',
        left,
        right,
        top,
        textAlign: align,
        transform: wrapperTransform,
        transformOrigin: align === 'center' ? '50% 0%' : '0% 0%',
      }}
    >
      {(kicker || (kind !== 'chart-headline' && metricStat)) && (
        <div
          style={{
            display: 'flex',
            justifyContent: align === 'center' ? 'center' : 'space-between',
            alignItems: 'center',
            gap: 14,
            opacity: pKicker,
            transform: pKicker >= 0.999 ? 'none' : `translateY(${snapSettled((1 - pKicker) * 14, pKicker)}px)`,
          }}
        >
          {kicker && (
            <div style={{display: 'inline-flex', alignItems: 'center', gap: 12}}>
              {kind !== 'chart-headline' && (
                <span
                  style={{
                    display: 'inline-block',
                    width: Math.round(36 * pKicker),
                    height: 3,
                    borderRadius: 2,
                    backgroundColor: kickerColor,
                  }}
                />
              )}
              <span
                style={{
                  fontFamily: bodyFontFamily,
                  fontSize: 21,
                  fontWeight: 700,
                  letterSpacing: '0.11em',
                  textTransform: 'uppercase',
                  color: kickerColor,
                }}
              >
                {kicker}
              </span>
            </div>
          )}
          {kind !== 'chart-headline' && metricStat && (
            <span
              style={{
                fontFamily: bodyFontFamily,
                fontSize: 22,
                fontWeight: 800,
                color: metricColor,
              }}
            >
              {metricStat}
            </span>
          )}
        </div>
      )}

      {/* Main Title: staggered masked semantic groups with frozen line-height & fontSize */}
      <div
        style={{
          marginTop: kicker || (kind !== 'chart-headline' && metricStat) ? 12 : 0,
          fontFamily,
          fontSize,
          fontWeight: 700,
          lineHeight: 1.15,
          color: inkColor,
        }}
      >
        {groups.map((grp, idx) => {
          const gDelay = 0.14 + idx * 0.22;
          const gp = easeOutCubic((dt - gDelay) / 0.55);
          const uDraw = grp.underlineDraw ? easeOutCubic((dt - (gDelay + 0.35)) / 0.5) : 0;
          const settled = gp >= 0.999;
          return (
            <span
              key={idx}
              style={{
                display: 'inline-block',
                overflow: 'hidden',
                verticalAlign: 'bottom',
                marginRight: idx < groups.length - 1 ? '0.24em' : 0,
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  position: 'relative',
                  color: grp.emphasis ? (grp.emphasisColor ?? accentColor) : inkColor,
                  opacity: gp,
                  transform: settled ? 'none' : `translateY(${snapSettled((1 - gp) * 34, gp)}px)`,
                }}
              >
                {grp.text}
                {grp.underlineDraw && uDraw > 0.01 && (
                  <span
                    style={{
                      position: 'absolute',
                      left: 0,
                      bottom: 2,
                      height: 4,
                      width: `${Math.round(uDraw * 100)}%`,
                      borderRadius: 2,
                      backgroundColor: grp.emphasisColor ?? accentColor,
                      opacity: 0.45,
                    }}
                  />
                )}
              </span>
            </span>
          );
        })}
      </div>

      {/* Animated Editorial Accent Rule */}
      {(kind === 'opening' || kind === 'chart-headline') && (
        <div
          style={{
            marginTop: 14,
            height: kind === 'opening' ? 4 : 2,
            width: kind === 'opening' ? Math.round(240 * pRule) : `${Math.round(100 * pRule)}%`,
            borderRadius: 2,
            backgroundColor: kind === 'opening' ? ruleColor : 'rgba(30, 46, 53, 0.16)',
            marginLeft: align === 'center' ? 'auto' : 0,
            marginRight: align === 'center' ? 'auto' : 0,
            opacity: pRule,
          }}
        />
      )}

      {/* Supporting Line revealed after main idea is established */}
      {supportingLine && (
        <div
          style={{
            marginTop: 14,
            fontFamily: bodyFontFamily,
            fontSize: 25,
            fontWeight: 600,
            color: '#52656D',
            opacity: Number((pSupport * (1 - cp * 0.4)).toFixed(3)),
            transform: pSupport >= 0.999 ? 'none' : `translateY(${snapSettled((1 - pSupport) * 12, pSupport)}px)`,
          }}
        >
          {supportingLine}
        </div>
      )}
    </div>
  );
};

export interface StableEditorialCardProps {
  id: string;
  time: number;
  enterSec: number;
  /** Fixed integer pixel box — frozen after build so card NEVER resizes or shakes */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Optional controlled reposition (e.g. peel/reflow when blueprint enters); snaps to integer on settle */
  shiftX?: number;
  shiftY?: number;
  shiftProgress?: number;
  title: string;
  items: Array<{text: string; delaySec?: number}>;
  fill?: string;
  borderColor?: string;
  titleColor?: string;
  itemColor?: string;
  accentBarColor?: string;
}

/**
 * Shared Jitter-Free Editorial Content Card (DOM-based, frozen integer dimensions).
 * - Progressive internal build order: shell rise -> top accent bar draw -> title reveal -> staggered bullet items.
 * - Zero subpixel scale jitter: always `scale(1)` in stable reading state, `transform: none` once settled.
 * - Zero post-build width/height oscillation: explicit integer `width` and `height` with `boxSizing: 'border-box'`.
 */
export const StableEditorialCard: React.FC<StableEditorialCardProps> = ({
  id,
  time,
  enterSec,
  x,
  y,
  width,
  height,
  shiftX = 0,
  shiftY = 0,
  shiftProgress = 0,
  title,
  items,
  fill = '#FEF2F2',
  borderColor = '#DC2626',
  titleColor = '#991B1B',
  itemColor = '#DC2626',
  accentBarColor = '#DC2626',
}) => {
  const dt = Math.max(0, time - enterSec);
  if (time < enterSec - 0.05) return null;

  const pShell = easeOutCubic(dt / 0.55);
  const pHeader = easeOutCubic((dt - 0.2) / 0.4);
  const sp = clamp(shiftProgress);

  const curX = snapSettled(x + shiftX * sp, sp);
  const curY = snapSettled(y + shiftY * sp + (1 - pShell) * 26, pShell >= 0.999 ? sp : pShell);
  const isSettled = pShell >= 0.999 && (sp <= 0.001 || sp >= 0.999);

  return (
    <div
      data-stable-card={id}
      data-card-settled={isSettled ? 'true' : 'false'}
      style={{
        position: 'absolute',
        left: Math.round(curX),
        top: Math.round(curY),
        width: Math.round(width),
        height: Math.round(height),
        boxSizing: 'border-box',
        borderRadius: 22,
        backgroundColor: fill,
        border: `3px solid ${borderColor}`,
        padding: '24px 28px',
        opacity: Number(pShell.toFixed(3)),
        overflow: 'hidden',
        transform: 'none',
      }}
    >
      {/* Top accent draw bar */}
      <div
        style={{
          position: 'absolute',
          left: 28,
          top: 0,
          height: 5,
          width: Math.round((width - 56) * pShell),
          borderRadius: '0 0 4px 4px',
          backgroundColor: accentBarColor,
        }}
      />

      {/* Card internal header */}
      <div
        style={{
          fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
          fontSize: 28,
          fontWeight: 800,
          lineHeight: 1.2,
          color: titleColor,
          opacity: Number(pHeader.toFixed(3)),
          transform: pHeader >= 0.999 ? 'none' : `translateY(${snapSettled((1 - pHeader) * 10, pHeader)}px)`,
        }}
      >
        {title}
      </div>

      {/* Progressive bullet list */}
      <div style={{marginTop: 18, display: 'flex', flexDirection: 'column', gap: 14}}>
        {items.map((item, idx) => {
          const itemDelay = item.delaySec ?? (0.42 + idx * 0.28);
          const ip = easeOutCubic((dt - itemDelay) / 0.42);
          return (
            <div
              key={idx}
              style={{
                fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
                fontSize: 22,
                fontWeight: 700,
                lineHeight: 1.28,
                color: itemColor,
                opacity: Number(ip.toFixed(3)),
                transform: ip >= 0.999 ? 'none' : `translateX(${snapSettled((1 - ip) * -14, ip)}px)`,
              }}
            >
              ● {item.text}
            </div>
          );
        })}
      </div>
    </div>
  );
};

