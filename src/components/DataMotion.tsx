import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';

type Timing = {startFrame?: number; durationFrames?: number};
const progress = (frame: number, start = 0, duration = 30) =>
  interpolate(frame, [start, start + Math.max(1, duration)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

export const AnimatedNumber: React.FC<Timing & {
  from: number; to: number; decimals?: number; suffix?: string; color?: string;
}> = ({from, to, decimals = 0, suffix = '', color = '#25352E', startFrame, durationFrames}) => {
  const p = progress(useCurrentFrame(), startFrame, durationFrames);
  const value = from + (to - from) * p;
  return <span style={{color, fontVariantNumeric: 'tabular-nums'}}>{value.toFixed(decimals)}{suffix}</span>;
};

export const AnimatedBars: React.FC<Timing & {
  items: {label: string; value: number; from?: number}[];
  maxValue: number; color?: string; width?: number; height?: number;
}> = ({items, maxValue, color = '#BC623D', width = 900, height = 650, startFrame, durationFrames}) => {
  const p = progress(useCurrentFrame(), startFrame, durationFrames);
  if (!(maxValue > 0) || items.some(item => item.value < 0 || item.value > maxValue || (item.from ?? 0) < 0 || (item.from ?? 0) > maxValue)) {
    throw Error('Bars require values within a positive maxValue.');
  }
  const row = height / Math.max(1, items.length);
  return <svg width={width} height={height} viewBox={'0 0 '+width+' '+height}>
    {items.map((item, index) => {
      const value = (item.from ?? 0) + (item.value - (item.from ?? 0)) * p;
      return <g key={index} transform={'translate(0 '+index * row+')'}>
        <text x={0} y={35} fill="#25352E" fontSize={30}>{item.label}</text>
        <rect x={0} y={52} width={value / maxValue * (width - 130)} height={Math.max(4, row - 75)} rx={6} fill={color}/>
        <text x={width - 110} y={80} fill="#25352E" fontSize={30}>{Math.round(value)}</text>
      </g>;
    })}
  </svg>;
};

export const AnimatedModel: React.FC<Timing & {
  nodes: {id: string; label: string; x: number; y: number}[];
  edges: {from: string; to: string}[];
  width?: number; height?: number; color?: string;
}> = ({nodes, edges, width = 900, height = 700, color = '#BC623D', startFrame, durationFrames}) => {
  const p = progress(useCurrentFrame(), startFrame, durationFrames);
  const positions = new Map(nodes.map(node => [node.id, node]));
  return <svg width={width} height={height} viewBox={'0 0 '+width+' '+height}>
    {edges.map((edge, index) => {
      const a = positions.get(edge.from), b = positions.get(edge.to);
      if (!a || !b) throw Error('Model edge references an unknown node.');
      const step = Math.min(1, Math.max(0, p * edges.length - index));
      return <g key={index}>
        <path d={'M'+a.x+' '+a.y+' L'+b.x+' '+b.y} stroke={color} strokeWidth={6} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - step}/>
        {step > 0 && step < 1 && <circle cx={a.x + (b.x - a.x) * step} cy={a.y + (b.y - a.y) * step} r={10} fill={color}/>}
      </g>;
    })}
    {nodes.map(node => <g key={node.id}>
      <rect x={node.x - 105} y={node.y - 45} width={210} height={90} rx={18} fill="#FFFDF8" stroke="#25352E" strokeWidth={3}/>
      <text x={node.x} y={node.y + 10} textAnchor="middle" fontSize={28} fill="#25352E">{node.label}</text>
    </g>)}
  </svg>;
};
