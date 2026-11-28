// SPDX-License-Identifier: Apache-2.0
// Adapted from Vincentwei1021/video-shotcraft at 85ad62df7ab3a72e87b6bfab7dc5591fc0dde518.
// Origins and modifications: see NOTICE.md and LICENSE in this directory.
import React from 'react';

const progress = (frame: number, start: number, duration: number) =>
  Math.max(0, Math.min(1, (frame - start) / Math.max(1, duration)));
const smooth = (p: number) => p * p * (3 - 2 * p);
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

type Spot = {x: number; y: number; radiusX: number; radiusY: number};

export const SweepingSpotlight: React.FC<{
  frame: number;
  startFrame: number;
  sweepFrames: number;
  holdFrames?: number;
  releaseFrames: number;
  from: Spot;
  to: Spot;
  dim?: number;
}> = ({frame, startFrame, sweepFrames, holdFrames = 0, releaseFrames, from, to, dim = 0.56}) => {
  const release = startFrame + sweepFrames + holdFrames;
  // Ramp in and out within the cue window. Coordinates use the containing panel's pixels.
  const strength = smooth(progress(frame, startFrame, Math.min(5, sweepFrames))) *
    (1 - smooth(progress(frame, release, releaseFrames)));
  if (strength <= 0) return null;
  const p = smooth(progress(frame, startFrame, sweepFrames));
  const x = mix(from.x, to.x, p);
  const y = mix(from.y, to.y, p);
  const radiusX = mix(from.radiusX, to.radiusX, p);
  const radiusY = mix(from.radiusY, to.radiusY, p);
  // The source's illuminated feather is inverted onto a dimming layer so content renders once.
  const mask = `radial-gradient(ellipse ${radiusX}px ${radiusY}px at ${x}px ${y}px, transparent 0%, rgba(0,0,0,0.08) 42%, rgba(0,0,0,0.65) 72%, black 100%)`;
  return <div aria-hidden="true" data-qa-id="sweeping-spotlight" data-qa-role="visual"
    data-spotlight-center={`${x},${y}`}
    style={{position: 'absolute', inset: 0, pointerEvents: 'none', background: '#111827',
      opacity: strength * dim, WebkitMaskImage: mask, maskImage: mask}}/>;
};

// Arc-length parameterization from DrawSvgTrace.tsx, beginning at the top-left tangent.
function roundedRectPoint(p: number, x: number, y: number, width: number, height: number, radius: number) {
  const horizontal = width - 2 * radius;
  const vertical = height - 2 * radius;
  const quarter = Math.PI * radius / 2;
  const angle = (k: number) => k * Math.PI / 2;
  const segments: [number, (k: number) => [number, number]][] = [
    [horizontal, k => [x + radius + k * horizontal, y]],
    [quarter, k => [x + width - radius + radius * Math.sin(angle(k)), y + radius - radius * Math.cos(angle(k))]],
    [vertical, k => [x + width, y + radius + k * vertical]],
    [quarter, k => [x + width - radius + radius * Math.cos(angle(k)), y + height - radius + radius * Math.sin(angle(k))]],
    [horizontal, k => [x + width - radius - k * horizontal, y + height]],
    [quarter, k => [x + radius - radius * Math.sin(angle(k)), y + height - radius + radius * Math.cos(angle(k))]],
    [vertical, k => [x, y + height - radius - k * vertical]],
    [quarter, k => [x + radius - radius * Math.cos(angle(k)), y + radius - radius * Math.sin(angle(k))]],
  ];
  let remaining = p * (2 * horizontal + 2 * vertical + 4 * quarter);
  for (const [length, point] of segments) {
    if (remaining <= length) return point(length > 0 ? remaining / length : 0);
    remaining -= length;
  }
  return [x + radius, y] as const;
}

export const RoundedOutlineTrace: React.FC<{
  frame: number;
  startFrame: number;
  drawFrames: number;
  width: number;
  height: number;
  radius?: number;
  strokeWidth?: number;
  color: string;
}> = ({frame, startFrame, drawFrames, width, height, radius = 18, strokeWidth = 5, color}) => {
  const p = smooth(progress(frame, startFrame, drawFrames));
  const inset = 2 * strokeWidth;
  const w = width - 2 * inset;
  const h = height - 2 * inset;
  if (p <= 0 || w <= 0 || h <= 0) return null;
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  const [x, y] = roundedRectPoint(p, inset, inset, w, h, r);
  return <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`}
    data-qa-id="rounded-outline-trace" data-qa-role="visual" data-trace-progress={p}
    style={{position: 'absolute', left: 0, top: 0, pointerEvents: 'none'}}>
    <rect x={inset} y={inset} width={w} height={h} rx={r} fill="none" stroke={color} strokeWidth={strokeWidth}
      pathLength={1} strokeDasharray={p < 1 ? `${p} 1` : undefined}/>
    {p < 1 && <circle cx={x} cy={y} r={strokeWidth * 0.85} fill={color}/>}
  </svg>;
};
