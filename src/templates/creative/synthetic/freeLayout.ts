import {wrapText} from './typography';
import {factValue, formatFact} from './director.mjs';
import type {Fact, FreeStage, Length, Primitive, PrimitiveTrack, TrackProperty} from './storyTypes';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Slot {
  node: Primitive;
  box: Box;
  children: Slot[];
  reflowed: boolean;
}
export type Matrix = [number, number, number, number, number, number];
export const identity: Matrix = [1, 0, 0, 1, 0, 0];

export function multiply(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

export function transformedBox(parent: Matrix, box: Box, scale: number, rotate: number) {
  const angle = (rotate * Math.PI) / 180;
  const c = Math.cos(angle) * scale;
  const s = Math.sin(angle) * scale;
  const cx = box.width / 2;
  const cy = box.height / 2;
  const matrix = multiply(parent, [c, s, -s, c, box.x + cx - c * cx + s * cy, box.y + cy - s * cx - c * cy]);
  const points = [
    [0, 0],
    [box.width, 0],
    [0, box.height],
    [box.width, box.height],
  ].map(([x, y]) => ({x: matrix[0] * x + matrix[2] * y + matrix[4], y: matrix[1] * x + matrix[3] * y + matrix[5]}));
  const x = Math.min(...points.map(p => p.x));
  const y = Math.min(...points.map(p => p.y));
  return {
    matrix,
    box: {
      x,
      y,
      width: Math.max(...points.map(p => p.x)) - x,
      height: Math.max(...points.map(p => p.y)) - y,
    },
  };
}

export const length = (value: Length | undefined, span: number, fallback: number) =>
  value === undefined ? fallback : typeof value === 'number' ? value : value.fraction * span;

export const overlaps = (a: Box, b: Box, gap = 0) =>
  a.x < b.x + b.width + gap && b.x < a.x + a.width + gap && a.y < b.y + b.height + gap && b.y < a.y + a.height + gap;

const together = (a: Primitive, b: Primitive) => Math.max(a.at, b.at) < Math.min(a.end ?? Infinity, b.end ?? Infinity);
export const intentional = (a: Primitive, b: Primitive) =>
  Boolean(
    (a.overlapReason?.trim() && a.overlapWith?.includes(b.id)) ||
      (b.overlapReason?.trim() && b.overlapWith?.includes(a.id)),
  );
const isLink = (node: Primitive) => ['connector', 'line', 'arrow'].includes(node.kind) && node.from && node.to;

export function primitiveText(node: Primitive, facts: Fact[], value?: number) {
  if (!node.factRef) return node.text ?? '';
  const fact = facts.find(f => f.id === node.factRef);
  if (!fact) throw Error('FACT_REFERENCE ' + node.factRef);
  return node.kind === 'marker' ? formatFact(fact, value) : node.text ?? fact.label;
}

function initialSize(node: Primitive, width: number, height: number, facts: Fact[]): Box {
  const p = node.layout ?? {};
  const defaultW = ['text', 'label', 'marker', 'card', 'badge'].includes(node.kind)
    ? 320
    : node.kind === 'object' || node.kind === 'asset'
      ? 240
      : node.kind === 'morph'
        ? 220
        : 180;
  const w = length(p.width, width, Math.min(width, defaultW));
  let h = length(
    p.height,
    height,
    node.children ? 240 : node.kind === 'object' || node.kind === 'asset' ? 250 : node.kind === 'morph' ? 220 : 160,
  );
  if (['text', 'label', 'marker', 'card', 'badge'].includes(node.kind)) {
    const text = primitiveText(node, facts);
    const role = node.role ?? (node.kind === 'marker' ? 'value' : 'label');
    const pad = node.kind === 'card' ? 36 : 16;
    h = Math.max(h === 160 ? 0 : h, wrapText(text, Math.max(60, w - pad), role).height + pad);
  }
  return {x: length(p.x, width, 0), y: length(p.y, height, 0), width: w, height: h};
}

export function solveNodes(
  nodes: Primitive[],
  width: number,
  height: number,
  facts: Fact[],
  flow: FreeStage['flow'] = 'free',
  gap = 32,
): Slot[] {
  const placed: Slot[] = [];
  const pending = [...nodes];
  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;
  while (pending.length) {
    let advanced = false;
    for (let i = 0; i < pending.length; i++) {
      const node = pending[i];
      const p = node.layout ?? {};
      const refs = [p.rightOf, p.leftOf, p.below, p.above, p.alignX, p.alignY, node.attachesTo].filter(Boolean);
      if (refs.some(id => !placed.some(s => s.node.id === id))) continue;
      const box = initialSize(node, width, height, facts);
      const original = {...box};
      if (isLink(node)) {
        placed.push({node, box: {x: 0, y: 0, width, height}, children: [], reflowed: false});
        pending.splice(i--, 1);
        advanced = true;
        continue;
      }
      if (p.x === undefined && p.y === undefined && flow !== 'free') {
        if (flow === 'wrap' && cursorX + box.width > width) {
          cursorX = 0;
          cursorY += rowHeight + gap;
          rowHeight = 0;
        }
        box.x = flow === 'column' ? 0 : cursorX;
        box.y = flow === 'row' ? 0 : cursorY;
        if (flow === 'column') cursorY += box.height + gap;
        else {
          cursorX += box.width + gap;
          rowHeight = Math.max(rowHeight, box.height);
        }
      }
      const anchor = p.anchor ?? 'top-left';
      if (anchor === 'center') {
        box.x -= box.width / 2;
        box.y -= box.height / 2;
      }
      if (anchor.includes('right')) box.x -= box.width;
      if (anchor.includes('bottom')) box.y -= box.height;
      const ref = (id: string) => placed.find(s => s.node.id === id)!.box;
      const spacing = p.gap ?? gap;
      if (node.attachesTo) {
        const target = ref(node.attachesTo);
        if (p.x === undefined) box.x = target.x + (target.width - box.width) / 2;
        if (p.y === undefined) box.y = target.y + target.height + spacing;
      }
      if (p.rightOf) {
        const b = ref(p.rightOf);
        box.x = b.x + b.width + spacing;
      }
      if (p.leftOf) box.x = ref(p.leftOf).x - box.width - spacing;
      if (p.below) {
        const b = ref(p.below);
        box.y = b.y + b.height + spacing;
      }
      if (p.above) box.y = ref(p.above).y - box.height - spacing;
      if (p.alignX) {
        const b = ref(p.alignX);
        box.x = b.x + (b.width - box.width) / 2;
      }
      if (p.alignY) {
        const b = ref(p.alignY);
        box.y = b.y + (b.height - box.height) / 2;
      }
      const obstacles = placed.filter(s => !isLink(s.node) && together(node, s.node) && !intentional(node, s.node));
      const valid = (b: Box) =>
        b.width > 0 &&
        b.height > 0 &&
        b.x >= -0.01 &&
        b.y >= -0.01 &&
        b.x + b.width <= width + 0.01 &&
        b.y + b.height <= height + 0.01 &&
        !obstacles.some(s => overlaps(b, s.box, 8));
      if (!valid(box)) {
        const xLocked = Boolean(p.rightOf || p.leftOf || p.alignX);
        const yLocked = Boolean(p.above || p.below || p.alignY);
        const xs = xLocked
          ? [box.x]
          : [
              Math.max(0, Math.min(width - box.width, box.x)),
              0,
              width - box.width,
              ...obstacles.flatMap(s => [s.box.x + s.box.width + spacing, s.box.x - box.width - spacing]),
            ];
        const ys = yLocked
          ? [box.y]
          : [
              Math.max(0, Math.min(height - box.height, box.y)),
              0,
              height - box.height,
              ...obstacles.flatMap(s => [s.box.y + s.box.height + spacing, s.box.y - box.height - spacing]),
            ];
        const candidates = xs
          .flatMap(x => ys.map(y => ({...box, x, y})))
          .filter(valid)
          .sort((a, b) => Math.hypot(a.x - box.x, a.y - box.y) - Math.hypot(b.x - box.x, b.y - box.y));
        if (!candidates.length)
          throw Error(
            'FREE_LAYOUT_CAPACITY ' +
              node.id +
              ': proposals/relationships cannot fit. Split beats, enlarge the stage, or change visual intent; do not shrink the text.',
          );
        Object.assign(box, candidates[0]);
      }
      const padding = node.padding ?? 16;
      const children = node.children?.length
        ? solveNodes(
            node.children,
            box.width - 2 * padding,
            box.height - 2 * padding,
            facts,
            node.flow ?? 'free',
            node.gap ?? gap,
          ).map(child => ({...child, box: {...child.box, x: child.box.x + padding, y: child.box.y + padding}}))
        : [];
      placed.push({node, box, children, reflowed: box.x !== original.x || box.y !== original.y});
      pending.splice(i--, 1);
      advanced = true;
    }
    if (!advanced)
      throw Error('FREE_LAYOUT_DEPENDENCY: unknown or cyclic sibling constraint: ' + pending.map(n => n.id).join(', '));
  }
  return nodes.map(node => placed.find(s => s.node.id === node.id)!);
}

export function sampleTrack(base: number, tracks: PrimitiveTrack[], time: number, facts: Fact[]) {
  let value = base;
  for (let i = 0; i < tracks.length; i++) {
    const step = tracks[i];
    if (time < step.at) break;
    const stop = Math.min(time, tracks[i + 1]?.at ?? time);
    const duration = step.duration ?? 0.42;
    let p = duration === 0 ? 1 : Math.min(1, Math.max(0, (stop - step.at) / duration));
    if (step.ease !== 'linear') p = p * p * (3 - 2 * p);
    const target = typeof step.to === 'number' ? step.to : factValue(facts, step.to.factRef);
    value += (target - value) * p;
  }
  return value;
}

export function primitiveState(node: Primitive, box: Box, time: number, facts: Fact[]) {
  const defaults = {
    ...box,
    scale: 1,
    opacity: 1,
    rotate: 0,
    draw: 1,
    highlight: 0,
    radius: node.radius ?? 16,
    value: node.factRef ? factValue(facts, node.factRef) : 0,
  };
  const state = {...defaults};
  for (const property of Object.keys(defaults) as TrackProperty[]) {
    state[property] = sampleTrack(
      defaults[property],
      (node.tracks ?? []).filter(t => t.property === property),
      time,
      facts,
    );
  }
  if (node.binding) {
    const {property, domain, range, factRef} = node.binding;
    const value = node.factRef === factRef ? state.value : factValue(facts, factRef);
    if (value < domain[0] - 1e-9 || value > domain[1] + 1e-9) throw Error('DATA_SCALE_DOMAIN ' + node.id);
    state[property] = range[0] + ((value - domain[0]) / (domain[1] - domain[0])) * (range[1] - range[0]);
  }
  const p = node.duration === 0 ? (time >= node.at ? 1 : 0) : Math.max(0, Math.min(1, (time - node.at) / (node.duration ?? 0.42)));
  const easedP = p * p * (3 - 2 * p);
  const enter = node.enter ?? 'fade';
  if (enter === 'fade') state.opacity *= easedP;
  if (enter === 'draw') state.draw *= easedP;
  if (enter === 'pop') {
    state.scale *= 0.86 + 0.14 * easedP;
    state.opacity *= easedP;
  }
  if (enter === 'slide-up') {
    state.y += (1 - easedP) * 24;
    state.opacity *= easedP;
  }
  if (enter === 'slide-right') {
    state.x -= (1 - easedP) * 24;
    state.opacity *= easedP;
  }
  return {...state, progress: easedP, visible: time >= node.at && (node.end === undefined || time < node.end)};
}

