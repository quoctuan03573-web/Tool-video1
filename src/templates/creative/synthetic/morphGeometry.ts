export interface Point2D {
  x: number;
  y: number;
}

/**
 * Clean normalized silhouettes (0..180 coordinate space) for geometric path morphing
 * inside FreeComposition, InteractiveRig, and SceneTransitionStage.
 */
export const OBJECT_SILHOUETTES: Record<string, string> = {
  box: 'M 36 44 L 144 44 L 144 146 L 36 146 Z',
  'product-box': 'M 34 48 L 90 30 L 146 48 L 146 138 L 90 156 L 34 138 Z',
  circle: 'M 90 28 C 124 28 152 56 152 90 C 152 124 124 152 90 152 C 56 152 28 124 28 90 C 28 56 56 28 90 28 Z',
  document: 'M 42 26 L 116 26 L 138 48 L 138 154 L 42 154 Z',
  laptop: 'M 28 42 L 152 42 L 152 122 L 164 146 L 16 146 L 28 122 Z',
  phone: 'M 54 22 L 126 22 L 126 158 L 54 158 Z',
  'chart-bar': 'M 30 144 L 30 88 L 62 88 L 62 60 L 98 60 L 98 34 L 136 34 L 136 144 Z',
  funnel: 'M 28 36 L 152 36 L 108 98 L 108 148 L 72 148 L 72 98 Z',
  shield: 'M 90 26 L 144 46 L 144 96 C 144 128 90 156 90 156 C 90 156 36 128 36 96 L 36 46 Z',
  lightbulb: 'M 90 26 C 120 26 138 48 138 74 C 138 94 120 108 112 124 L 112 148 L 68 148 L 68 124 C 60 108 42 94 42 74 C 42 48 60 26 90 26 Z',
  battery: 'M 32 54 L 136 54 L 136 70 L 150 70 L 150 110 L 136 110 L 136 126 L 32 126 Z',
  cart: 'M 26 44 L 48 44 L 62 124 L 142 124 L 154 66 L 52 66 Z',
  cup: 'M 48 52 L 132 52 L 120 156 L 60 156 Z',
  gear: 'M 74 28 L 106 28 L 112 46 L 132 42 L 146 66 L 132 82 L 146 106 L 126 126 L 110 118 L 104 148 L 76 148 L 70 118 L 54 126 L 34 106 L 48 82 L 34 66 L 48 42 L 68 46 Z',
  droplet: 'M 90 24 C 90 24 140 82 140 114 C 140 140 118 158 90 158 C 62 158 40 140 40 114 C 40 82 90 24 90 24 Z',
  panel: 'M 26 62 L 62 34 L 154 34 L 118 144 L 26 144 Z',
  node: 'M 32 52 L 148 52 L 148 128 L 32 128 Z',
  kpi: 'M 26 40 L 154 40 L 154 140 L 26 140 Z',
  table: 'M 28 34 L 152 34 L 152 146 L 28 146 Z',
};

export function resolveSilhouettePath(kindOrPath?: string): string {
  if (!kindOrPath) return OBJECT_SILHOUETTES.box;
  const trimmed = kindOrPath.trim();
  if (/^[Mm]\s*[-0-9.]/.test(trimmed)) return trimmed;
  if (OBJECT_SILHOUETTES[trimmed]) return OBJECT_SILHOUETTES[trimmed];
  if (trimmed.includes('cart')) return OBJECT_SILHOUETTES.cart;
  if (trimmed.includes('tea') || trimmed.includes('cup')) return OBJECT_SILHOUETTES.cup;
  if (trimmed.includes('battery')) return OBJECT_SILHOUETTES.battery;
  if (trimmed.includes('panel') || trimmed.includes('solar')) return OBJECT_SILHOUETTES.panel;
  if (trimmed.includes('water') || trimmed.includes('tank') || trimmed.includes('membrane') || trimmed.includes('faucet')) {
    return OBJECT_SILHOUETTES.droplet;
  }
  if (trimmed.includes('bar') || trimmed.includes('chart')) return OBJECT_SILHOUETTES['chart-bar'];
  if (trimmed.includes('table')) return OBJECT_SILHOUETTES.table;
  if (trimmed.includes('bulb') || trimmed.includes('idea')) return OBJECT_SILHOUETTES.lightbulb;
  if (trimmed.includes('shield') || trimmed.includes('lock')) return OBJECT_SILHOUETTES.shield;
  if (trimmed.includes('doc') || trimmed.includes('book')) return OBJECT_SILHOUETTES.document;
  if (trimmed.includes('phone')) return OBJECT_SILHOUETTES.phone;
  if (trimmed.includes('laptop')) return OBJECT_SILHOUETTES.laptop;
  if (trimmed.includes('gear') || trimmed.includes('inverter') || trimmed.includes('pump')) return OBJECT_SILHOUETTES.gear;
  return OBJECT_SILHOUETTES.circle;
}

function tokenizeSvgPath(d: string): string[] {
  return d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) ?? [];
}

function cubicAt(p0: Point2D, p1: Point2D, p2: Point2D, p3: Point2D, t: number): Point2D {
  const mt = 1 - t;
  return {
    x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
    y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
  };
}

function quadAt(p0: Point2D, p1: Point2D, p2: Point2D, t: number): Point2D {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

/** Converts an SVG path string into an ordered polyline of vertex samples along its arc length. */
export function samplePathPoints(d: string, count = 48): Point2D[] {
  const tokens = tokenizeSvgPath(d);
  const dense: Point2D[] = [];
  let i = 0;
  let cmd = '';
  let cur: Point2D = {x: 0, y: 0};
  let start: Point2D = {x: 0, y: 0};

  const num = () => Number(tokens[i++]);
  const isCmd = (tok: string | undefined) => Boolean(tok && /^[a-zA-Z]$/.test(tok));

  while (i < tokens.length) {
    if (isCmd(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const op = cmd.toUpperCase();
    if (op === 'M') {
      const x = num() + (rel ? cur.x : 0);
      const y = num() + (rel ? cur.y : 0);
      cur = {x, y};
      start = {x, y};
      dense.push(cur);
      cmd = rel ? 'l' : 'L';
    } else if (op === 'L') {
      const x = num() + (rel ? cur.x : 0);
      const y = num() + (rel ? cur.y : 0);
      const p0 = cur;
      const p1 = {x, y};
      for (let s = 1; s <= 6; s++) dense.push({x: p0.x + ((p1.x - p0.x) * s) / 6, y: p0.y + ((p1.y - p0.y) * s) / 6});
      cur = p1;
    } else if (op === 'H') {
      const x = num() + (rel ? cur.x : 0);
      const p0 = cur;
      const p1 = {x, y: cur.y};
      for (let s = 1; s <= 4; s++) dense.push({x: p0.x + ((p1.x - p0.x) * s) / 4, y: p0.y});
      cur = p1;
    } else if (op === 'V') {
      const y = num() + (rel ? cur.y : 0);
      const p0 = cur;
      const p1 = {x: cur.x, y};
      for (let s = 1; s <= 4; s++) dense.push({x: p0.x, y: p0.y + ((p1.y - p0.y) * s) / 4});
      cur = p1;
    } else if (op === 'Q') {
      const p1 = {x: num() + (rel ? cur.x : 0), y: num() + (rel ? cur.y : 0)};
      const p2 = {x: num() + (rel ? cur.x : 0), y: num() + (rel ? cur.y : 0)};
      for (let s = 1; s <= 8; s++) dense.push(quadAt(cur, p1, p2, s / 8));
      cur = p2;
    } else if (op === 'C') {
      const p1 = {x: num() + (rel ? cur.x : 0), y: num() + (rel ? cur.y : 0)};
      const p2 = {x: num() + (rel ? cur.x : 0), y: num() + (rel ? cur.y : 0)};
      const p3 = {x: num() + (rel ? cur.x : 0), y: num() + (rel ? cur.y : 0)};
      for (let s = 1; s <= 10; s++) dense.push(cubicAt(cur, p1, p2, p3, s / 10));
      cur = p3;
    } else if (op === 'Z') {
      const p0 = cur;
      for (let s = 1; s <= 4; s++) dense.push({x: p0.x + ((start.x - p0.x) * s) / 4, y: p0.y + ((start.y - p0.y) * s) / 4});
      cur = start;
    } else {
      // Skip unsupported commands cleanly without crashing
      i++;
    }
  }

  if (dense.length < 2) {
    return Array.from({length: count}, () => ({x: 90, y: 90}));
  }

  const cum: number[] = [0];
  let totalLen = 0;
  for (let k = 1; k < dense.length; k++) {
    totalLen += Math.hypot(dense[k].x - dense[k - 1].x, dense[k].y - dense[k - 1].y);
    cum.push(totalLen);
  }
  if (totalLen < 1e-6) {
    return Array.from({length: count}, () => dense[0]);
  }

  const out: Point2D[] = [];
  let cursor = 0;
  for (let k = 0; k < count; k++) {
    const targetDist = (k / Math.max(1, count - 1)) * totalLen;
    while (cursor < cum.length - 2 && cum[cursor + 1] < targetDist) cursor++;
    const span = Math.max(1e-6, cum[cursor + 1] - cum[cursor]);
    const localT = Math.max(0, Math.min(1, (targetDist - cum[cursor]) / span));
    out.push({
      x: Number((dense[cursor].x + (dense[cursor + 1].x - dense[cursor].x) * localT).toFixed(2)),
      y: Number((dense[cursor].y + (dense[cursor + 1].y - dense[cursor].y) * localT).toFixed(2)),
    });
  }
  return out;
}

/**
 * Real geometric SVG path morphing via arc-length vertex resampling & interpolation.
 */
export function interpolateSvgPath(fromD: string, toD: string, progress: number, samples = 48): string {
  const t = Math.max(0, Math.min(1, progress));
  const a = samplePathPoints(fromD, samples);
  const b = samplePathPoints(toD, samples);
  const pts = a.map((p, idx) => ({
    x: Number((p.x + (b[idx].x - p.x) * t).toFixed(2)),
    y: Number((p.y + (b[idx].y - p.y) * t).toFixed(2)),
  }));
  return `M ${pts[0].x} ${pts[0].y} ` + pts.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ') + ' Z';
}

