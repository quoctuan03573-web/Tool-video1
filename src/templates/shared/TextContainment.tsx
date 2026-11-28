import React from 'react';

export type ContainmentRole = 'node' | 'badge' | 'callout' | 'annotation' | 'card' | 'chip';

export interface PaddingSpec {
  x: number;
  y: number;
  minWidth: number;
  minHeight: number;
  rx: number;
}

/**
 * Component-specific padding & sizing system (never one single padding for all roles).
 */
export const CONTAINMENT_ROLE_SPECS: Record<ContainmentRole, PaddingSpec> = {
  node: {x: 32, y: 20, minWidth: 180, minHeight: 82, rx: 16},
  badge: {x: 24, y: 11, minWidth: 96, minHeight: 44, rx: 12},
  callout: {x: 30, y: 14, minWidth: 160, minHeight: 52, rx: 14},
  annotation: {x: 22, y: 10, minWidth: 120, minHeight: 42, rx: 10},
  card: {x: 34, y: 22, minWidth: 220, minHeight: 96, rx: 18},
  chip: {x: 20, y: 8, minWidth: 84, minHeight: 38, rx: 19},
};

export interface TextMeasureOptions {
  fontSize: number;
  fontFamily?: string;
  fontWeight?: number | string;
}

const measureCache = new Map<string, number>();

/**
 * Proportional glyph-class width estimator calibrated for Times New Roman, Segoe UI,
 * Vietnamese diacritics, punctuation, digits, and arrows (→).
 * Never uses crude `text.length * fontSize * 0.5`.
 */
export function measureProportionalTextWidth(text: string, opts: TextMeasureOptions): number {
  const key = `${text}|${opts.fontSize}|${opts.fontFamily ?? ''}|${opts.fontWeight ?? 400}`;
  const cached = measureCache.get(key);
  if (cached !== undefined) return cached;

  const isBold = Number(opts.fontWeight ?? 400) >= 600 || opts.fontWeight === 'bold';
  const isSerif = /times|georgia|serif/i.test(opts.fontFamily ?? 'Times New Roman');
  const weightFactor = isBold ? 1.07 : 1.0;
  const familyFactor = isSerif ? 1.02 : 1.04;

  let units = 0;
  for (const ch of text) {
    if (ch === ' ') units += 0.28;
    else if (/[ilIjt1.,:;!'|íìỉĩị]/.test(ch)) units += 0.34;
    else if (/[f r\-–()]/.test(ch)) units += 0.42;
    else if (/[mwMWÆŒĐĂÂÔƠƯ]/.test(ch)) units += 0.84;
    else if (/[→←↔⇒—%]/.test(ch)) units += 0.96;
    else if (/[A-ZÀÁẢÃẠÈÉẺẼẸÌÍỈĨỊÒÓỎÕỌÙÚỦŨỤỲÝỶỸỴ]/.test(ch)) units += 0.72;
    else if (/[0-9]/.test(ch)) units += 0.56;
    else units += 0.54;
  }

  // +6% safety headroom for Vietnamese kerning/diacritic overshoot in Chromium
  const width = Math.ceil(units * opts.fontSize * weightFactor * familyFactor * 1.06);
  measureCache.set(key, width);
  return width;
}

export interface ContainedBoxInput {
  text: string;
  role?: ContainmentRole;
  fontSize: number;
  fontFamily?: string;
  fontWeight?: number | string;
  minWidth?: number;
  maxWidth?: number;
  paddingX?: number;
  paddingY?: number;
  strokeWidth?: number;
  lineHeightRatio?: number;
}

export interface ContainedBoxMetrics {
  width: number;
  height: number;
  lines: string[];
  lineHeight: number;
  paddingX: number;
  paddingY: number;
  measuredTextWidth: number;
  innerWidth: number;
  rx: number;
}

/**
 * Computes content-aware container bounds with semantic wrapping when maxWidth is exceeded.
 * Guarantees measuredTextWidth <= innerWidth with consistent role padding.
 */
export function computeContainedBox(input: ContainedBoxInput): ContainedBoxMetrics {
  const role = input.role ?? 'node';
  const spec = CONTAINMENT_ROLE_SPECS[role];
  const padX = input.paddingX ?? spec.x;
  const padY = input.paddingY ?? spec.y;
  const stroke = input.strokeWidth ?? 3;
  const lineHeight = Math.ceil(input.fontSize * (input.lineHeightRatio ?? 1.24));
  const maxInner = input.maxWidth ? Math.max(80, input.maxWidth - 2 * padX - stroke) : Infinity;

  const fullW = measureProportionalTextWidth(input.text, input);
  let lines: string[] = [input.text];

  if (fullW > maxInner && input.text.includes(' ')) {
    const words = input.text.split(/\s+/);
    const wrapped: string[] = [];
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (current && measureProportionalTextWidth(candidate, input) > maxInner) {
        wrapped.push(current);
        current = w;
      } else {
        current = candidate;
      }
    }
    if (current) wrapped.push(current);
    lines = wrapped;
  }

  const maxLineW = Math.max(...lines.map(l => measureProportionalTextWidth(l, input)));
  const rawW = maxLineW + 2 * padX + stroke;
  const width = Math.ceil(Math.max(input.minWidth ?? spec.minWidth, rawW));
  const rawH = lines.length * lineHeight + 2 * padY + stroke;
  const height = Math.ceil(Math.max(spec.minHeight, rawH));

  return {
    width,
    height,
    lines,
    lineHeight,
    paddingX: padX,
    paddingY: padY,
    measuredTextWidth: maxLineW,
    innerWidth: width - 2 * padX - stroke,
    rx: spec.rx,
  };
}

export interface FittedSvgBoxProps {
  /** Center X coordinate in SVG viewBox */
  cx: number;
  /** Center Y coordinate in SVG viewBox */
  cy: number;
  text: string;
  role?: ContainmentRole;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number | string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  textColor?: string;
  minWidth?: number;
  maxWidth?: number;
  paddingX?: number;
  paddingY?: number;
  rx?: number;
  opacity?: number;
  transform?: string;
}

/**
 * Shared Pixel-Perfect SVG Container + Text Primitive.
 * Text and container share the exact same <g> transform and auto-sized bounds,
 * preventing node overflow, badge spill, and motion-time desynchronization.
 */
export const FittedSvgBox: React.FC<FittedSvgBoxProps> = ({
  cx,
  cy,
  text,
  role = 'node',
  fontSize = 30,
  fontFamily = 'Times New Roman',
  fontWeight = 700,
  fill = '#FFFBF0',
  stroke = '#236B63',
  strokeWidth = 3.5,
  textColor = '#1E2E35',
  minWidth,
  maxWidth,
  paddingX,
  paddingY,
  rx,
  opacity = 1,
  transform,
}) => {
  const m = computeContainedBox({
    text,
    role,
    fontSize,
    fontFamily,
    fontWeight,
    minWidth,
    maxWidth,
    paddingX,
    paddingY,
    strokeWidth,
  });

  const x = cx - m.width / 2;
  const y = cy - m.height / 2;
  const totalTextH = m.lines.length * m.lineHeight;
  const firstBaselineY = cy - totalTextH / 2 + fontSize * 0.86;

  return (
    <g
      opacity={opacity}
      transform={transform}
      data-containment-role={role}
      data-containment-label={text}
    >
      <rect
        data-containment-box="true"
        x={x}
        y={y}
        width={m.width}
        height={m.height}
        rx={rx ?? m.rx}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
      <text
        data-containment-text="true"
        x={cx}
        y={firstBaselineY}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontWeight={fontWeight}
        fontSize={fontSize}
        fill={textColor}
      >
        {m.lines.map((line, i) => (
          <tspan key={i} x={cx} dy={i === 0 ? 0 : m.lineHeight}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
};

