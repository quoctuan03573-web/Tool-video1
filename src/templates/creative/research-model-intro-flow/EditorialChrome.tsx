import React from 'react';
import {interpolate} from 'remotion';
import {RMIF_PALETTE as P, RMIF_FONTS as F} from './theme';
import type {AnnotationSpec, StickerSpec, TickerSpec} from './modelSchema';

export const ResearchPaperBackdrop: React.FC<{frame: number; sceneIndex: number}> = ({frame, sceneIndex}) => {
  const driftX = Math.sin(frame / 48 + sceneIndex) * 14;
  const driftY = Math.cos(frame / 54 + sceneIndex * 0.7) * 12;
  const sweepX = ((frame * 3.5) % 1400) - 200;

  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
    >
      <defs>
        <radialGradient id="rmif-paper-bg" cx="50%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#FAF6E8" />
          <stop offset="100%" stopColor={P.bg} />
        </radialGradient>
        <pattern id="rmif-grid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M 48 0 L 0 0 0 48" fill="none" stroke={P.line} strokeWidth="1" strokeOpacity="0.34" />
        </pattern>
        <linearGradient id="rmif-sweep" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width={1080} height={1920} fill="url(#rmif-paper-bg)" />
      <rect width={1080} height={1920} fill="url(#rmif-grid)" />
      <rect x={sweepX} y={0} width={220} height={1920} fill="url(#rmif-sweep)" />
      <circle cx={940 + driftX} cy={220 + driftY} r={115} fill={P.teal} fillOpacity={0.05} />
      <circle cx={120 - driftX} cy={1280 - driftY} r={145} fill={P.honey} fillOpacity={0.07} />
      <path
        d={`M 0,${1440 + driftY * 0.4} Q 540,${1405 - driftY * 0.4} 1080,${1440 + driftY * 0.4}`}
        fill="none"
        stroke={P.lineStrong}
        strokeWidth={1.5}
        strokeDasharray="8 10"
        strokeOpacity={0.45}
      />
    </svg>
  );
};

export const AcademicTicker: React.FC<{ticker: TickerSpec; time: number; id: string}> = ({ticker, time, id}) => {
  const start = ticker.start ?? 0.2;
  const end = ticker.end ?? 999;
  if (time < start || time > end) return null;

  const progress = interpolate(time, [start, start + 0.45], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const shiftX = interpolate(progress, [0, 1], [36, 0]);

  return (
    <div
      data-qa-id={id}
      data-qa-role="label"
      style={{
        position: 'absolute',
        left: 72,
        top: 1310,
        width: 936,
        height: 58,
        borderRadius: 16,
        backgroundColor: P.surface,
        border: `2px solid ${P.teal}`,
        display: 'flex',
        alignItems: 'center',
        padding: '0 24px',
        gap: 14,
        opacity: progress,
        transform: `translateX(${shiftX}px)`,
        overflow: 'hidden',
      }}
    >
      <div style={{width: 12, height: 12, borderRadius: '50%', backgroundColor: P.honey, flexShrink: 0}} />
      <div
        style={{
          fontFamily: F.body,
          fontSize: 22,
          fontWeight: 700,
          color: P.teal,
          letterSpacing: '0.02em',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {ticker.text}
      </div>
    </div>
  );
};

export const AcademicSticker: React.FC<{sticker: StickerSpec; time: number}> = ({sticker, time}) => {
  const revealAt = sticker.revealAt ?? 0.3;
  if (time < revealAt) return null;
  const op = interpolate(time, [revealAt, revealAt + 0.4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const bob = Math.sin(time * 2.4) * 3;

  const renderIcon = () => {
    switch (sticker.kind) {
      case 'clipboard':
      case 'survey':
        return (
          <>
            <rect x={14} y={12} width={36} height={44} rx={6} fill={P.surface} stroke={P.teal} strokeWidth={3} />
            <rect x={23} y={7} width={18} height={9} rx={3} fill={P.honey} />
            <line x1={22} y1={26} x2={42} y2={26} stroke={P.ink} strokeWidth={2.5} />
            <line x1={22} y1={35} x2={42} y2={35} stroke={P.ink} strokeWidth={2.5} />
            <line x1={22} y1={44} x2={34} y2={44} stroke={P.teal} strokeWidth={2.5} />
          </>
        );
      case 'magnifier':
        return (
          <>
            <circle cx={28} cy={28} r={14} fill={P.tealSoft} stroke={P.teal} strokeWidth={3.5} />
            <line x1={38} y1={38} x2={52} y2={52} stroke={P.ink} strokeWidth={4.5} strokeLinecap="round" />
          </>
        );
      case 'chart':
        return (
          <>
            <rect x={12} y={36} width={10} height={18} rx={2} fill={P.blue} />
            <rect x={27} y={24} width={10} height={30} rx={2} fill={P.teal} />
            <rect x={42} y={14} width={10} height={40} rx={2} fill={P.honey} />
          </>
        );
      case 'check':
        return (
          <>
            <circle cx={32} cy={32} r={22} fill={P.tealSoft} stroke={P.teal} strokeWidth={3.5} />
            <path d="M 21 32 L 29 40 L 44 24" fill="none" stroke={P.teal} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'warning':
        return (
          <>
            <polygon points="32,10 54,50 10,50" fill={P.warningSoft} stroke={P.warning} strokeWidth={3.5} strokeLinejoin="round" />
            <line x1={32} y1={24} x2={32} y2={37} stroke={P.warning} strokeWidth={4} strokeLinecap="round" />
            <circle cx={32} cy={43} r={2.5} fill={P.warning} />
          </>
        );
      default:
        return (
          <>
            <rect x={12} y={14} width={40} height={36} rx={8} fill={P.honeySoft} stroke={P.honey} strokeWidth={3} />
            <text x={32} y={38} textAnchor="middle" fill={P.ink} fontSize={20} fontWeight={800} fontFamily={F.body}>H</text>
          </>
        );
    }
  };

  return (
    <div style={{display: 'flex', alignItems: 'center', gap: 10, opacity: op, transform: `translateY(${bob}px)`}}>
      <svg width={48} height={48} viewBox="0 0 64 64">{renderIcon()}</svg>
      {sticker.label && <span style={{fontFamily: F.body, fontSize: 20, fontWeight: 700, color: P.ink}}>{sticker.label}</span>}
    </div>
  );
};

export const AcademicAnnotation: React.FC<{annotations?: AnnotationSpec[]; time: number; id: string}> = ({
  annotations,
  time,
  id,
}) => {
  const active = (annotations ?? []).find(a => time >= a.start && time <= a.end);
  if (!active) return null;

  const op = interpolate(time, [active.start, active.start + 0.3], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const borderColor = active.tone === 'warning' ? P.warning : active.tone === 'honey' ? P.honey : P.teal;
  const bgColor = active.tone === 'warning' ? P.warningSoft : active.tone === 'honey' ? P.honeySoft : P.tealSoft;

  return (
    <div
      data-qa-id={id}
      data-qa-role="text"
      style={{
        position: 'absolute',
        left: 72,
        top: 1216,
        width: 936,
        height: 76,
        borderRadius: 16,
        backgroundColor: bgColor,
        borderLeft: `6px solid ${borderColor}`,
        display: 'flex',
        alignItems: 'center',
        padding: '0 24px',
        fontFamily: F.body,
        fontSize: 23,
        fontWeight: 700,
        color: P.ink,
        opacity: op,
        overflow: 'hidden',
      }}
    >
      {active.text}
    </div>
  );
};

