import React from 'react';
import {CHART_STYLE as S, TEXT} from './design';
export type TextRole = keyof typeof TEXT;
export type TextMeasure = (text: string, font: string) => number;
let canvas: HTMLCanvasElement | undefined;
export function measureText(text: string, font: string) {
  if (typeof document === 'undefined') throw Error('Text layout requires a browser font measurement.');
  canvas ??= document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw Error('Canvas text measurement is unavailable.');
  context.font = font;
  return context.measureText(text).width;
}
export function wrapText(text: string, width: number, role: TextRole = 'label', measure: TextMeasure = measureText) {
  const style = TEXT[role];
  const font = style.weight + ' ' + style.size + 'px ' + S.font;
  if (width <= 0) throw Error('Text container must have positive width.');
  const lines: string[] = [];
  for (const paragraph of text.normalize('NFC').split(/\r?\n/)) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
      if (measure(word, font) > width) throw Error('TEXT_TOKEN_OVERFLOW: enlarge or split the region for ' + word);
      const next = line ? line + ' ' + word : word;
      if (line && measure(next, font) > width) { lines.push(line); line = word; }
      else line = next;
    }
    if (line) lines.push(line);
  }
  return {lines, height: lines.length * style.size * style.leading, width, font, ...style};
}
export const TextBlock: React.FC<{text: string; width: number; role?: TextRole; id?: string}> = ({text, width, role = 'theory', id}) => {
  const block = wrapText(text, width, role);
  return <div data-text={id ?? role} style={{fontFamily: S.font, fontSize: block.size, fontWeight: block.weight, lineHeight: block.leading, whiteSpace: 'pre', wordBreak: 'normal', overflowWrap: 'normal'}}>
    {block.lines.join('\n')}
  </div>;
};
export const SvgLabel: React.FC<{text: string; x: number; y: number; width: number; role?: TextRole; align?: 'start' | 'middle' | 'end'; color?: string; id?: string}> =
  ({text, x, y, width, role = 'label', align = 'middle', color = S.ink, id}) => {
    const block = wrapText(text, width, role);
    return <text data-text={id ?? text} x={x} y={y - block.height / 2 + block.size * .82} textAnchor={align} fill={color} fontFamily={S.font} fontWeight={block.weight} fontSize={block.size}>
      {block.lines.map((line, index) => <tspan key={index} x={x} dy={index ? block.size * block.leading : 0}>{line}</tspan>)}
    </text>;
  };
