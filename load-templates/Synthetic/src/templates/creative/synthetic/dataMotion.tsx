import {filterTableRows} from '../../../motion/filter-reflow.mjs';
import React from 'react';
import {progress, stateAt} from './timing.mjs';
import {measureText} from './typography';
import {SYNTHETIC_STYLE} from './design';
import type {NumberMotion, Visual} from './types';

export const ease = (p: number) => p * p * (3 - 2 * p);

export function focusAmount(visual: Visual, time: number, id: string) {
  let value = 1;
  const steps = visual.focus ?? [];
  for (let i = 0; i < steps.length && steps[i].at <= time; i++) {
    const step = steps[i];
    const target = step.targets.length && !step.targets.includes(id) ? 0.46 : 1;
    const until = Math.min(time, steps[i + 1]?.at ?? time);
    value += (target - value) * ease(progress(until, step.at, step.duration ?? 0.28));
  }
  return value;
}

export function numberTransition(
  item: {at: number; duration?: number; value?: number; fromValue?: number; keyframes?: any[]},
  time: number,
  decimals: number,
  unit = '',
) {
  const frame = item.keyframes?.filter(f => f.at <= time && f.value !== undefined).slice(-1)[0];
  const cue = frame?.at ?? item.at;
  const duration = frame?.duration ?? item.duration ?? 0.42;
  const prior = frame ? stateAt(item, cue - 1e-6).value : (item.fromValue ?? 0);
  return {
    cue,
    duration,
    previousText: prior.toFixed(decimals) + unit,
    targetText: (frame?.value ?? item.value ?? 0).toFixed(decimals) + unit,
  };
}

export const DataNumber: React.FC<{
  text: string;
  previousText?: string;
  targetText?: string;
  x: number;
  y: number;
  size: number;
  color: string;
  anchor?: 'start' | 'middle' | 'end';
  time: number;
  cue: number;
  duration?: number;
  effect?: NumberMotion;
  highlight?: number;
}> = ({
  text,
  previousText,
  targetText,
  x,
  y,
  size,
  color,
  anchor = 'middle',
  time,
  cue,
  duration = 0.42,
  effect = 'count',
  highlight = 0,
}) => {
  const rawP = progress(time, cue, duration);
  const p = ease(rawP);
  const destination = targetText ?? text;
  const rolling = effect === 'roll' && rawP < 1 && previousText !== undefined;
  const characters = [...destination];
  const widths = characters.map(c => measureText(c, `700 ${size}px ${SYNTHETIC_STYLE.font}`));
  const total = widths.reduce((a, b) => a + b, 0);
  const left = anchor === 'middle' ? -total / 2 : anchor === 'end' ? -total : 0;
  const previous = [...(previousText ?? destination)].reverse();
  const decreasing =
    Number((previousText ?? '0').replace(',', '.').replace(/[^0-9.\-]/g, '')) >
    Number(destination.replace(',', '.').replace(/[^0-9.\-]/g, ''));
  const activePop =
    effect === 'static' ? 0 : Math.sin(rawP * Math.PI) * (effect === 'pulse' ? 0.1 : effect === 'emerge' ? 0.08 : 0.045);
  const scale = 1 + highlight * 0.065 + activePop;
  const emergeY = effect === 'emerge' ? (1 - p) * 14 : 0;
  return (
    <g
      data-number-value={text}
      data-number-transition={rawP < 1 ? 'interpolating' : 'settled'}
      transform={`translate(${x} ${y + emergeY}) scale(${scale})`}
    >
      {effect === 'pulse' && (rawP < 1 || highlight > 0.08) && (
        <rect
          x={left - 10}
          y={-size * 0.88}
          width={total + 20}
          height={size * 1.12}
          rx={10}
          fill={color}
          fillOpacity={0.12 + highlight * 0.14}
          stroke={color}
          strokeOpacity={0.35 + highlight * 0.4}
          strokeWidth={2}
        />
      )}
      {effect === 'emerge' && (
        <line
          x1={left}
          x2={left + total * p}
          y1={8}
          y2={8}
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.65}
        />
      )}
      {rolling ? (
        characters.map((c, i) => {
          const px = left + widths.slice(0, i).reduce((a, b) => a + b, 0);
          if (!/[0-9]/.test(c))
            return (
              <text key={i} x={px} y={0} fill={color} fontSize={size} fontWeight={700}>
                {c}
              </text>
            );
          const old = previous[characters.length - 1 - i];
          const from = 10 + Number(/[0-9]/.test(old ?? '') ? old : 0);
          const digit = Number(c);
          const delta = decreasing ? -((from - digit + 10) % 10) : (digit - (from % 10) + 10) % 10;
          const position = from + delta * p;
          const line = size * 1.25;
          return (
            <foreignObject key={i} data-numeric-reel="true" x={px - 1} y={-size} width={widths[i] + 2} height={line}>
              <div
                style={{
                  height: line,
                  width: widths[i] + 2,
                  overflow: 'hidden',
                  position: 'relative',
                  fontSize: size,
                  fontWeight: 700,
                  color,
                  fontFamily: SYNTHETIC_STYLE.font,
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: line + 'px',
                }}
              >
                <div style={{position: 'absolute', left: 1, top: -(position * line)}}>
                  {Array.from({length: 30}, (_, n) => (
                    <div key={n} style={{height: line}}>
                      {n % 10}
                    </div>
                  ))}
                </div>
              </div>
            </foreignObject>
          );
        })
      ) : (
        <>
          {effect === 'morph' && rawP < 1 && previousText && (
            <text y={-p * size * 0.12} opacity={1 - p} textAnchor={anchor} fill={color} fontSize={size} fontWeight={700}>
              {previousText}
            </text>
          )}
          <text
            y={effect === 'morph' ? (1 - p) * size * 0.12 : 0}
            opacity={effect === 'morph' ? p : effect === 'emerge' ? 0.25 + 0.75 * p : 1}
            textAnchor={anchor}
            fill={color}
            fontSize={size}
            fontWeight={700}
            style={{fontVariantNumeric: 'tabular-nums'}}
          >
            {effect === 'morph' ? destination : text}
          </text>
        </>
      )}
    </g>
  );
};

export function tableRows(visual: Visual, time: number) {
  if (visual.filterReflow) return filterTableRows(visual,time);
  const rows = visual.rows ?? [];
  const ids = rows.map(row => row.id);
  let order = [...ids];
  const lateral: Record<string, number> = Object.fromEntries(ids.map(id => [id, 0]));
  const removed: Record<string, boolean> = Object.fromEntries(ids.map(id => [id, false]));
  const opacity: Record<string, number> = Object.fromEntries(ids.map(id => [id, 1]));
  const indices: Record<string, number> = Object.fromEntries(ids.map((id, i) => [id, i]));
  for (const step of visual.tableSteps ?? []) {
    if (time < step.at) break;
    const next = step.rows;
    const raw = progress(time, step.at, step.duration ?? 0.45);
    const move = ease(Math.max(0, (raw - 0.18) / 0.82));
    const sorting = next.some((id, index) => index > 0 && order.indexOf(id) < order.indexOf(next[index - 1]));
    for (const id of ids) {
      const a = order.indexOf(id);
      const b = next.indexOf(id);
      if (a < 0 && b < 0) continue;
      if (b < 0) {
        indices[id] = a;
        removed[id] = true;
        const exitP = ease(Math.min(1, raw / 0.42));
        opacity[id] = Math.max(0, 1 - exitP);
        lateral[id] = exitP * 0.18;
        continue;
      }
      if (a < 0) {
        indices[id] = b;
        opacity[id] = move;
        continue;
      }
      if (sorting && a !== b) {
        const lane = (visual.columns?.length ?? 0) <= 2;
        const t = lane ? ease(Math.max(0, Math.min(1, (raw - 0.2) / 0.6))) : ease(raw);
        indices[id] = a + (b - a) * t;
        lateral[id] = lane ? (b > a ? -1 : 1) * (raw < 0.25 ? ease(raw / 0.25) : raw < 0.75 ? 1 : 1 - ease((raw - 0.75) / 0.25)) : 0;
        opacity[id] = 1;
      } else {
        indices[id] = a + (b - a) * move;
        opacity[id] = 1;
      }
    }
    if (raw < 1) break;
    order = [...next];
  }
  return rows.map(row => ({
    row,
    rank: indices[row.id],
    lateral: lateral[row.id],
    opacity: opacity[row.id],
    removed: removed[row.id],
  }));
}

