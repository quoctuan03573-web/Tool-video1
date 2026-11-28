import React from 'react';
import {SYNTHETIC_STYLE as S, TEXT} from './design';

export type TextRole = keyof typeof TEXT;
export type TextMeasure = (text: string, font: string) => number;

let canvas: HTMLCanvasElement | undefined;

export function measureText(text: string, font: string) {
  if (typeof document === 'undefined') {
    return [...text.normalize('NFC')].reduce((acc, c) => acc + (/[iI1l.,' ]/.test(c) ? 9 : /[MW@]/.test(c) ? 26 : 17), 0);
  }
  canvas ??= document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw Error('Canvas text measurement is unavailable.');
  context.font = font;
  return context.measureText(text).width;
}

function splitCompoundToken(word: string, width: number, font: string, measure: TextMeasure): string[] {
  if (measure(word, font) <= width) return [word];
  if (word.includes('/')) {
    const parts = word.split('/').flatMap((p, i, arr) => (i < arr.length - 1 ? [p + '/', ''] : [p])).filter(Boolean);
    if (parts.every(p => measure(p, font) <= width)) return parts;
  }
  throw Error('TEXT_TOKEN_OVERFLOW: enlarge or split the region for ' + word);
}

export function wrapText(
  text: string,
  width: number,
  role: TextRole = 'label',
  measure: TextMeasure = measureText,
  handwritten = false,
) {
  const style = TEXT[role];
  const family = role === 'title' || role === 'section' ? S.titleFontFamily : handwritten ? S.handFont : S.font;
  const font = style.weight + ' ' + style.size + 'px ' + family;
  if (width <= 0) throw Error('Text container must have positive width.');
  const lines: string[] = [];
  for (const paragraph of String(text ?? '').normalize('NFC').split(/\r?\n/)) {
    let line = '';
    const rawWords = paragraph.trim().split(/\s+/).filter(Boolean);
    const words = rawWords.flatMap(w => splitCompoundToken(w, width, font, measure));
    for (const word of words) {
      const next = line ? line + ' ' + word : word;
      if (line && measure(next, font) > width) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
  }
  return {lines, height: lines.length * style.size * style.leading, width, font, family, ...style};
}

export const TextBlock: React.FC<{
  text: string;
  width: number;
  role?: TextRole;
  id?: string;
  color?: string;
  align?: 'left' | 'center' | 'right';
  revealProgress?: number;
  handwritten?: boolean;
}> = ({text, width, role = 'theory', id, color, align, revealProgress = 1, handwritten = false}) => {
  const block = wrapText(text, width, role, measureText, handwritten);
  const clamped = Math.max(0, Math.min(1, revealProgress));
  return (
    <div
      data-text={id ?? role} data-text-role={role}
      style={{
        fontFamily: block.family,
        fontSize: block.size,
        fontWeight: block.weight,
        lineHeight: block.leading,
        color: color ?? S.ink,
        textAlign: align,
        whiteSpace: 'pre',
        wordBreak: 'normal',
        overflowWrap: 'normal',
        clipPath: clamped < 1 ? `inset(0 ${(1 - clamped) * 100}% 0 0)` : undefined,
      }}
    >
      {block.lines.join('\n')}
    </div>
  );
};

export const SvgLabel: React.FC<{
  text: string;
  x: number;
  y: number;
  width: number;
  role?: TextRole;
  align?: 'start' | 'middle' | 'end';
  color?: string;
  id?: string;
}> = ({text, x, y, width, role = 'label', align = 'middle', color = S.ink, id}) => {
  const block = wrapText(text, width, role);
  return (
    <text
      data-text={id ?? text}
      x={x}
      y={y - block.height / 2 + block.size * 0.82}
      textAnchor={align}
      fill={color}
      fontFamily={block.family}
      fontWeight={block.weight}
      fontSize={block.size}
    >
      {block.lines.map((line, index) => (
        <tspan key={index} x={x} dy={index ? block.size * block.leading : 0}>
          {line}
        </tspan>
      ))}
    </text>
  );
};

