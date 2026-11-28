export type VariableType =
  | 'independent'
  | 'dependent'
  | 'mediator'
  | 'moderator'
  | 'control'
  | 'latent'
  | 'indicator';

export type ModelLayoutMode =
  | 'left-to-right'
  | 'top-down'
  | 'central-dependent'
  | 'mediation'
  | 'moderation'
  | 'hierarchical'
  | 'large-progressive';

export type AnalysisMethod = 'spss' | 'smartpls' | 'both' | 'auto';
export type ModelStateKind = 'proposed' | 'measurement' | 'estimated';

export interface IndicatorSpec {
  id: string;
  code: string;
  label?: string;
  outerLoading?: number;
  revealAt?: number;
}

export interface ModelNodeSpec {
  id: string;
  code: string;
  name: string;
  type: VariableType;
  description?: string;
  group?: string;
  revealAt: number;
  indicators?: IndicatorSpec[];
  rSquared?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface ModelEdgeSpec {
  id: string;
  hypothesis?: string;
  source: string;
  target: string;
  moderatesEdgeId?: string;
  kind?: 'direct' | 'mediation' | 'moderation' | 'control';
  revealAt: number;
  beta?: number;
  pValue?: number;
  pLabel?: string;
  status?: 'proposed' | 'supported' | 'not-supported';
  note?: string;
}

export interface FocusCueSpec {
  id: string;
  start: number;
  end: number;
  edgeId?: string;
  nodeIds?: string[];
  callout: string;
}

export interface ResearchModelSpec {
  id: string;
  title: string;
  state: ModelStateKind;
  layoutMode?: ModelLayoutMode;
  dataProvenance?: 'empirical' | 'illustrative_fixture';
  provenanceNote?: string;
  nodes: ModelNodeSpec[];
  edges: ModelEdgeSpec[];
  focusCues?: FocusCueSpec[];
}

export interface StatTableColumn {
  id: string;
  label: string;
  align?: 'left' | 'right' | 'center';
}

export interface StatTableRow {
  id: string;
  cells: Record<string, string | number>;
  revealAt: number;
  highlightAt?: number;
  tone?: 'neutral' | 'ok' | 'warn';
}

export interface StatTableSpec {
  id: string;
  title: string;
  method: 'spss' | 'smartpls';
  dataProvenance: 'empirical' | 'illustrative_fixture';
  provenanceLabel?: string;
  columns: StatTableColumn[];
  rows: StatTableRow[];
  footnote?: string;
}

export interface StatCardSpec {
  id: string;
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'teal' | 'honey' | 'blue' | 'warning';
  revealAt: number;
}

export interface TickerSpec {
  text: string;
  start?: number;
  end?: number;
}

export interface StickerSpec {
  kind: 'clipboard' | 'survey' | 'magnifier' | 'folder' | 'notebook' | 'chart' | 'hypothesis' | 'check' | 'warning';
  label?: string;
  revealAt?: number;
}

export interface AnnotationSpec {
  id: string;
  text: string;
  start: number;
  end: number;
  tone?: 'teal' | 'honey' | 'warning';
}

export type SceneGrammarKind =
  | 'research-intro'
  | 'variable-intro'
  | 'model-build'
  | 'hypothesis-explain'
  | 'model-to-data'
  | 'spss-analysis'
  | 'smartpls-analysis'
  | 'hypothesis-result';

export interface ResearchSceneSpec {
  id: string;
  kind: SceneGrammarKind;
  start: number;
  duration: number;
  tag: string;
  title: string;
  subtitle?: string;
  analysisMethod?: AnalysisMethod;
  ticker?: TickerSpec;
  sticker?: StickerSpec;
  annotations?: AnnotationSpec[];
  model?: ResearchModelSpec;
  statTable?: StatTableSpec;
  statCards?: StatCardSpec[];
  transition?: {kind: string; duration: number};
  visuals: Array<{id: string; type: string; kind?: string}>;
}

export interface NodePorts {
  top: {x: number; y: number};
  bottom: {x: number; y: number};
  left: {x: number; y: number};
  right: {x: number; y: number};
}

export interface ComputedNodeBox {
  node: ModelNodeSpec;
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  ports: NodePorts;
  hasDedicatedR2Slot: boolean;
  orientation: 'horizontal' | 'vertical';
}

export interface ComputedEdgeGeometry {
  edge: ModelEdgeSpec;
  pathD: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  sourcePort: 'top' | 'bottom' | 'left' | 'right';
  targetPort: 'top' | 'bottom' | 'left' | 'right';
  labelX: number;
  labelY: number;
  badgeWidth: number;
  badgeHeight: number;
  pathLengthEstimate: number;
  routingKind: 'straight' | 'curved' | 'bypass-lane' | 'moderation';
}

export function resolveAnalysisMethod(plan: {analysisMethod?: AnalysisMethod; scenes?: ResearchSceneSpec[]; title?: string}): {
  method: 'spss' | 'smartpls' | 'both' | 'undetermined';
  reason: string;
} {
  const explicit = plan.analysisMethod;
  if (explicit === 'spss' || explicit === 'smartpls' || explicit === 'both') {
    return {method: explicit, reason: `explicit:${explicit}`};
  }
  const corpus = JSON.stringify({title: plan.title ?? '', scenes: plan.scenes ?? []}).toLowerCase();
  const hasSpss = /\bspss\b|\befa\b|\bkmo\b|\bbartlett\b|\banova\b|\bwelch\b|\bhồi quy\b/.test(corpus);
  const hasPls = /\bsmartpls\b|\bpls-sem\b|\bouter loading\b|\bhtmt\b|\bave\b|\bbootstrapping\b|\bcomposite reliability\b/.test(corpus);
  if (hasSpss && hasPls) return {method: 'both', reason: 'detected-spss-and-smartpls-terms'};
  if (hasPls) return {method: 'smartpls', reason: 'detected-smartpls-terms'};
  if (hasSpss) return {method: 'spss', reason: 'detected-spss-terms'};
  return {method: 'undetermined', reason: 'no-explicit-method-or-statistical-indicators'};
}

export function validateResearchModelPlan(plan: {scenes?: ResearchSceneSpec[]}): {
  valid: boolean;
  errors: Array<{sceneId: string; code: string; message: string}>;
  warnings: Array<{sceneId: string; code: string; message: string}>;
} {
  const errors: Array<{sceneId: string; code: string; message: string}> = [];
  const warnings: Array<{sceneId: string; code: string; message: string}> = [];

  for (const scene of plan.scenes ?? []) {
    const model = scene.model;
    if (model) {
      const nodeMap = new Map<string, ModelNodeSpec>();
      for (const n of model.nodes ?? []) {
        if (!n.id || !n.name) {
          errors.push({sceneId: scene.id, code: 'INVALID_NODE', message: 'Node missing id or name'});
          continue;
        }
        if (nodeMap.has(n.id)) {
          errors.push({sceneId: scene.id, code: 'DUPLICATE_NODE_ID', message: `Duplicate node id "${n.id}"`});
        }
        nodeMap.set(n.id, n);
        if (n.revealAt < 0 || n.revealAt > scene.duration) {
          errors.push({sceneId: scene.id, code: 'NODE_REVEAL_OUT_OF_RANGE', message: `Node "${n.id}" revealAt=${n.revealAt} exceeds scene duration ${scene.duration}`});
        }
      }

      const edgeMap = new Map<string, ModelEdgeSpec>();
      for (const e of model.edges ?? []) edgeMap.set(e.id, e);

      for (const e of model.edges ?? []) {
        if (!nodeMap.has(e.source)) {
          errors.push({sceneId: scene.id, code: 'UNKNOWN_EDGE_SOURCE', message: `Edge "${e.id}" references unknown source "${e.source}"`});
        }
        if (e.kind === 'moderation' && e.moderatesEdgeId) {
          if (!edgeMap.has(e.moderatesEdgeId)) {
            errors.push({sceneId: scene.id, code: 'UNKNOWN_MODERATED_EDGE', message: `Moderation edge "${e.id}" targets unknown edge "${e.moderatesEdgeId}"`});
          }
          const srcNode = nodeMap.get(e.source);
          if (srcNode && srcNode.type === 'mediator') {
            errors.push({sceneId: scene.id, code: 'MEDIATOR_MODERATOR_CONFUSION', message: `Node "${srcNode.id}" is mediator but used as moderator on "${e.id}"`});
          }
        } else if (!nodeMap.has(e.target)) {
          errors.push({sceneId: scene.id, code: 'UNKNOWN_EDGE_TARGET', message: `Edge "${e.id}" references unknown target "${e.target}"`});
        }

        if (model.state === 'proposed' && (e.status === 'supported' || e.status === 'not-supported')) {
          errors.push({sceneId: scene.id, code: 'PREMATURE_HYPOTHESIS_RESULT', message: `Proposed edge "${e.id}" cannot be marked "${e.status}" before estimation.`});
        }

        if (e.pValue !== undefined && (!Number.isFinite(e.pValue) || e.pValue < 0 || e.pValue > 1)) {
          errors.push({sceneId: scene.id, code: 'INVALID_P_VALUE', message: `Edge "${e.id}" has out-of-range pValue=${e.pValue}`});
        }
      }

      if (scene.kind === 'model-build' && (model.nodes?.length ?? 0) >= 3) {
        const distinctRevealTimes = new Set(model.nodes.map(n => Number(n.revealAt.toFixed(2))));
        if (distinctRevealTimes.size < 2) {
          errors.push({sceneId: scene.id, code: 'NON_SEQUENTIAL_NODE_REVEAL', message: `Scene "${scene.id}" reveals all nodes simultaneously.`});
        }
      }
      if (scene.kind === 'model-build' && (model.edges?.length ?? 0) >= 2) {
        const distinctEdgeTimes = new Set(model.edges.map(e => Number(e.revealAt.toFixed(2))));
        if (distinctEdgeTimes.size < 2) {
          errors.push({sceneId: scene.id, code: 'NON_SEQUENTIAL_EDGE_REVEAL', message: `Scene "${scene.id}" reveals all edges simultaneously.`});
        }
      }
    }

    if (scene.statTable) {
      const tableText = JSON.stringify(scene.statTable).toLowerCase();
      if (scene.statTable.method === 'spss' && /\bhtmt\b|\bouter loading\b|\binner vif\b/.test(tableText)) {
        errors.push({sceneId: scene.id, code: 'METHOD_METRIC_MISMATCH', message: `SPSS table "${scene.statTable.id}" contains SmartPLS-specific metrics.`});
      }
      if (!scene.statTable.dataProvenance) {
        errors.push({sceneId: scene.id, code: 'MISSING_DATA_PROVENANCE', message: `Stat table "${scene.statTable.id}" must declare dataProvenance.`});
      }
    }
  }

  return {valid: errors.length === 0, errors, warnings};
}

function makePorts(x: number, y: number, w: number, h: number): NodePorts {
  return {
    top: {x: Math.round(x + w / 2), y: Math.round(y)},
    bottom: {x: Math.round(x + w / 2), y: Math.round(y + h)},
    left: {x: Math.round(x), y: Math.round(y + h / 2)},
    right: {x: Math.round(x + w), y: Math.round(y + h / 2)},
  };
}

function computeAdaptiveNodeSize(
  node: ModelNodeSpec,
  state: ModelStateKind,
  baseW: number,
  maxW: number,
): {width: number; height: number; hasDedicatedR2Slot: boolean} {
  const nameLen = String(node.name ?? '').length;
  const estWidth = Math.min(maxW, Math.max(baseW, Math.round(nameLen * 11.2 + 56)));
  const charsPerLine = Math.max(12, Math.floor((estWidth - 36) / 11.5));
  const lines = Math.max(1, Math.min(3, Math.ceil(nameLen / charsPerLine)));
  const hasDedicatedR2Slot = state === 'estimated' && node.rSquared !== undefined;
  const baseH = 56 + lines * 26 + (hasDedicatedR2Slot ? 34 : 10);
  return {
    width: node.width ?? estWidth,
    height: node.height ?? Math.max(102, baseH),
    hasDedicatedR2Slot,
  };
}

export function computeModelLayout(model: ResearchModelSpec, stageWidth = 936, stageHeight = 760): Map<string, ComputedNodeBox> {
  const result = new Map<string, ComputedNodeBox>();
  const nodes = model.nodes ?? [];
  const edges = model.edges ?? [];
  const independents = nodes.filter(n => n.type === 'independent' || n.type === 'latent' || n.type === 'control');
  const mediators = nodes.filter(n => n.type === 'mediator');
  const moderators = nodes.filter(n => n.type === 'moderator');
  const dependents = nodes.filter(n => n.type === 'dependent');

  const isMeasurement = model.state === 'measurement';
  const hasMediation = mediators.length > 0;
  const isLarge = nodes.length >= 6;

  // Decide orientation automatically:
  // A 3-tier mediation model (IV -> MED -> DV) needs >= 148px horizontal gap between columns
  // for arrowheads + hypothesis/beta badges. On portrait 936px width, 3 * 260 + 2 * 148 = 1076px > 936px,
  // so automatically reflow into a clean Vertical Cascade with a dedicated side bypass lane!
  const minHorizontalGap = model.state === 'estimated' ? 185 : 148;
  const needsVerticalReflow =
    model.layoutMode === 'top-down' ||
    (hasMediation && (260 * 3 + minHorizontalGap * 2 > stageWidth - 48)) ||
    isMeasurement;

  if (needsVerticalReflow && (hasMediation || isMeasurement)) {
    // Vertical 3-tier cascade (or 2-tier when no mediator in measurement mode)
    const tiers: ModelNodeSpec[][] = hasMediation
      ? [independents, mediators, dependents].filter(t => t.length > 0)
      : [independents, dependents].filter(t => t.length > 0);

    // Reserve right-hand lane if there is a direct bypass edge (IV -> DV) or left/right rails for measurement indicators
    const hasBypassEdge = edges.some(e => {
      const s = nodes.find(n => n.id === e.source);
      const t = nodes.find(n => n.id === e.target);
      return hasMediation && s && t && (s.type === 'independent' || s.type === 'latent') && t.type === 'dependent';
    });

    const topBound = moderators.length > 0 ? 128 : 66;
    const bottomBound = stageHeight - (model.focusCues && model.focusCues.length > 0 ? 86 : 30);
    const availH = Math.max(420, bottomBound - topBound);

    const laneCenterX = isMeasurement
      ? Math.round(stageWidth * 0.50)
      : hasBypassEdge
        ? Math.round(stageWidth * 0.36)
        : Math.round(stageWidth * 0.50);

    const maxNodeW = isMeasurement ? 340 : hasBypassEdge ? 388 : 420;
    const baseNodeW = isMeasurement ? 290 : 320;

    // Precompute tier heights so vertical spacing between tiers is maximized & uniform
    const tierBoxes = tiers.map(tier =>
      tier.map(n => {
        const sz = computeAdaptiveNodeSize(n, model.state, tier.length > 1 ? 236 : baseNodeW, tier.length > 1 ? 276 : maxNodeW);
        return {node: n, ...sz};
      }),
    );
    const tierMaxHeights = tierBoxes.map(tb => Math.max(...tb.map(x => x.height)));
    const totalNodeH = tierMaxHeights.reduce((a, b) => a + b, 0);
    const gapY = tiers.length > 1 ? Math.max(76, Math.floor((availH - totalNodeH) / (tiers.length - 1))) : 0;

    let cursorY = topBound + Math.max(0, Math.round((availH - (totalNodeH + gapY * Math.max(0, tiers.length - 1))) / 2));
    tierBoxes.forEach((tb, tIdx) => {
      const tierH = tierMaxHeights[tIdx];
      const gapX = 28;
      const rowTotalW = tb.reduce((acc, item) => acc + item.width, 0) + gapX * Math.max(0, tb.length - 1);
      let cursorX = Math.max(24, Math.min(stageWidth - rowTotalW - 24, Math.round(laneCenterX - rowTotalW / 2)));

      tb.forEach(item => {
        const x = item.node.x ?? cursorX;
        const y = item.node.y ?? Math.round(cursorY + (tierH - item.height) / 2);
        result.set(item.node.id, {
          node: item.node,
          x,
          y,
          width: item.width,
          height: item.height,
          cx: Math.round(x + item.width / 2),
          cy: Math.round(y + item.height / 2),
          ports: makePorts(x, y, item.width, item.height),
          hasDedicatedR2Slot: item.hasDedicatedR2Slot,
          orientation: 'vertical',
        });
        cursorX += item.width + gapX;
      });
      cursorY += tierH + gapY;
    });

    if (moderators.length > 0) {
      moderators.forEach((n, idx) => {
        const sz = computeAdaptiveNodeSize(n, model.state, 240, 290);
        const x = n.x ?? Math.max(24, stageWidth - sz.width - 28 - idx * (sz.width + 20));
        const y = n.y ?? 62;
        result.set(n.id, {
          node: n,
          x,
          y,
          width: sz.width,
          height: Math.min(sz.height, 98),
          cx: Math.round(x + sz.width / 2),
          cy: Math.round(y + Math.min(sz.height, 98) / 2),
          ports: makePorts(x, y, sz.width, Math.min(sz.height, 98)),
          hasDedicatedR2Slot: sz.hasDedicatedR2Slot,
          orientation: 'vertical',
        });
      });
    }

    return result;
  }

  // Horizontal 2-column layout (IVs on left, DV on right, generous >= 220px middle gap for connectors & badges)
  const baseW = isLarge ? 256 : 292;
  const maxW = isLarge ? 286 : 326;
  const topPad = moderators.length > 0 ? 156 : 78;
  const bottomPad = stageHeight - (model.focusCues && model.focusCues.length > 0 ? 92 : 42);

  const placeColumn = (list: ModelNodeSpec[], colX: number, topY = topPad, bottomY = bottomPad) => {
    if (list.length === 0) return;
    const avail = Math.max(120, bottomY - topY);
    const minGap = list.length >= 5 ? 14 : 24;
    const maxItemH = list.length > 1 ? Math.floor((avail - minGap * (list.length - 1)) / list.length) : avail;
    const sized = list.map(n => {
      const sz = computeAdaptiveNodeSize(n, model.state, baseW, maxW);
      return {node: n, ...sz, height: Math.min(sz.height, Math.max(88, maxItemH))};
    });
    const totalH = sized.reduce((acc, s) => acc + s.height, 0);
    const gap = list.length === 1 ? 0 : Math.max(minGap, Math.floor((avail - totalH) / (list.length - 1)));
    let curY = list.length === 1 ? Math.round(topY + (avail - sized[0].height) / 2) : topY;

    sized.forEach(item => {
      const x = item.node.x ?? colX;
      const y = item.node.y ?? curY;
      result.set(item.node.id, {
        node: item.node,
        x,
        y,
        width: item.width,
        height: item.height,
        cx: Math.round(x + item.width / 2),
        cy: Math.round(y + item.height / 2),
        ports: makePorts(x, y, item.width, item.height),
        hasDedicatedR2Slot: item.hasDedicatedR2Slot,
        orientation: 'horizontal',
      });
      curY += item.height + gap;
    });
  };

  placeColumn(independents, 20, topPad, bottomPad);
  placeColumn(dependents, stageWidth - maxW - 20, topPad + 24, bottomPad - 24);

  if (moderators.length > 0) {
    const startX = Math.round((stageWidth - moderators.length * (280 + 24) + 24) / 2);
    moderators.forEach((n, idx) => {
      const sz = computeAdaptiveNodeSize(n, model.state, 260, 300);
      const x = n.x ?? startX + idx * (sz.width + 24);
      const y = n.y ?? 54;
      result.set(n.id, {
        node: n,
        x,
        y,
        width: sz.width,
        height: Math.min(sz.height, 96),
        cx: Math.round(x + sz.width / 2),
        cy: Math.round(y + Math.min(sz.height, 96) / 2),
        ports: makePorts(x, y, sz.width, Math.min(sz.height, 96)),
        hasDedicatedR2Slot: sz.hasDedicatedR2Slot,
        orientation: 'horizontal',
      });
    });
  }

  return result;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rectsOverlap(a: Rect, b: Rect, pad = 8): boolean {
  return (
    a.x - pad < b.x + b.w &&
    a.x + a.w + pad > b.x &&
    a.y - pad < b.y + b.h &&
    a.y + a.h + pad > b.y
  );
}

function estimateBadgeDimensions(edge: ModelEdgeSpec, state: ModelStateKind): {badgeWidth: number; badgeHeight: number} {
  const badgeText =
    state === 'estimated' && edge.beta !== undefined
      ? `${edge.hypothesis ? edge.hypothesis + ': ' : ''}β=${edge.beta.toFixed(2)}${edge.pLabel ? ` (${edge.pLabel})` : ''}`
      : edge.hypothesis ?? '';
  if (!badgeText) return {badgeWidth: 0, badgeHeight: 0};
  const badgeWidth = Math.max(66, Math.round(badgeText.length * 10.6 + 26));
  return {badgeWidth, badgeHeight: 34};
}

export function computeEdgeGeometries(
  edges: ModelEdgeSpec[],
  boxes: Map<string, ComputedNodeBox>,
  options: {stageWidth?: number; stageHeight?: number; modelState?: ModelStateKind} = {},
): ComputedEdgeGeometry[] {
  const stageWidth = options.stageWidth ?? 936;
  const stageHeight = options.stageHeight ?? 760;
  const modelState = options.modelState ?? 'proposed';

  const directGeoms = new Map<string, ComputedEdgeGeometry>();
  const output: ComputedEdgeGeometry[] = [];
  const nodeRects: Rect[] = [...boxes.values()].map(b => ({x: b.x, y: b.y, w: b.width, h: b.height}));
  const placedLabels: Rect[] = [];

  const pickCollisionFreeLabel = (candidates: Array<{x: number; y: number}>, bw: number, bh: number): {x: number; y: number} => {
    if (bw === 0 || bh === 0) return candidates[0] ?? {x: 0, y: 0};
    const clamp = (c: {x: number; y: number}) => ({
      x: Math.round(Math.max(bw / 2 + 10, Math.min(stageWidth - bw / 2 - 10, c.x))),
      y: Math.round(Math.max(54 + bh / 2, Math.min(stageHeight - bh / 2 - 14, c.y))),
    });
    for (const raw of candidates) {
      const c = clamp(raw);
      const r: Rect = {x: c.x - bw / 2, y: c.y - bh / 2, w: bw, h: bh};
      const hitsNode = nodeRects.some(nr => rectsOverlap(r, nr, 8));
      const hitsLabel = placedLabels.some(lr => rectsOverlap(r, lr, 8));
      if (!hitsNode && !hitsLabel) {
        placedLabels.push(r);
        return c;
      }
    }
    const fallback = clamp(candidates[0] ?? {x: stageWidth / 2, y: stageHeight / 2});
    placedLabels.push({x: fallback.x - bw / 2, y: fallback.y - bh / 2, w: bw, h: bh});
    return fallback;
  };

  const nonMod = edges.filter(e => e.kind !== 'moderation');
  let bypassIndex = 0;

  nonMod.forEach((edge, idx) => {
    const src = boxes.get(edge.source);
    const dst = boxes.get(edge.target);
    if (!src || !dst) return;

    const {badgeWidth, badgeHeight} = estimateBadgeDimensions(edge, modelState);
    const isVerticalFlow = src.orientation === 'vertical' || Math.abs(dst.cy - src.cy) > Math.abs(dst.cx - src.cx) * 1.15;

    let x1: number;
    let y1: number;
    let x2: number;
    let y2: number;
    let pathD: string;
    let sourcePort: 'top' | 'bottom' | 'left' | 'right';
    let targetPort: 'top' | 'bottom' | 'left' | 'right';
    let routingKind: ComputedEdgeGeometry['routingKind'] = 'curved';
    let candidates: Array<{x: number; y: number}> = [];
    let pathLengthEstimate: number;

    if (isVerticalFlow && dst.y > src.y) {
      // Check if another node sits directly between src and dst vertically (e.g. IV -> DV bypassing MED)
      const interveningNode = [...boxes.values()].find(
        b =>
          b.node.id !== src.node.id &&
          b.node.id !== dst.node.id &&
          b.y > src.y + src.height - 8 &&
          b.y + b.height < dst.y + 8 &&
          Math.abs(b.cx - (src.cx + dst.cx) / 2) < Math.max(src.width, dst.width) * 0.75,
      );

      if (interveningNode) {
        // Dedicated right-hand obstacle-avoiding bypass lane!
        routingKind = 'bypass-lane';
        sourcePort = 'right';
        targetPort = 'right';
        x1 = src.ports.right.x;
        y1 = src.ports.right.y;
        x2 = dst.ports.right.x;
        y2 = dst.ports.right.y;
        const maxRight = Math.max(src.x + src.width, interveningNode.x + interveningNode.width, dst.x + dst.width);
        const laneX = Math.min(stageWidth - Math.max(badgeWidth / 2 + 20, 68), maxRight + 115 + bypassIndex * 54);
        bypassIndex++;
        const r = 28;
        pathD = `M ${x1} ${y1} L ${laneX - r} ${y1} Q ${laneX} ${y1} ${laneX} ${y1 + r} L ${laneX} ${y2 - r} Q ${laneX} ${y2} ${laneX - r} ${y2} L ${x2} ${y2}`;
        const midY = Math.round((y1 + y2) / 2);
        candidates = [
          {x: Math.min(stageWidth - badgeWidth / 2 - 12, laneX + 12), y: midY},
          {x: Math.min(stageWidth - badgeWidth / 2 - 12, laneX), y: midY - 46},
          {x: Math.min(stageWidth - badgeWidth / 2 - 12, laneX), y: midY + 46},
        ];
        pathLengthEstimate = Math.round(Math.abs(laneX - x1) + Math.abs(y2 - y1) + Math.abs(laneX - x2));
      } else {
        // Clean vertical port-to-port connector (bottom -> top)
        routingKind = Math.abs(src.cx - dst.cx) < 12 ? 'straight' : 'curved';
        sourcePort = 'bottom';
        targetPort = 'top';
        x1 = src.ports.bottom.x;
        y1 = src.ports.bottom.y;
        x2 = dst.ports.top.x;
        y2 = dst.ports.top.y;
        const dy = Math.max(30, (y2 - y1) * 0.45);
        pathD =
          routingKind === 'straight'
            ? `M ${x1} ${y1} L ${x2} ${y2}`
            : `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;
        const midX = Math.round((x1 + x2) / 2);
        const midY = Math.round((y1 + y2) / 2);
        const offsetRight = Math.round(badgeWidth / 2 + 18);
        const offsetLeft = -Math.round(badgeWidth / 2 + 18);
        candidates = [
          {x: midX + offsetRight, y: midY},
          {x: midX + offsetLeft, y: midY},
          {x: midX, y: midY},
          {x: midX + offsetRight, y: midY - 20},
        ];
        pathLengthEstimate = Math.round(Math.hypot(x2 - x1, y2 - y1) * 1.08);
      }
    } else {
      // Clean horizontal port-to-port Bezier (right -> left) with generous staggered lane & label candidates
      routingKind = 'curved';
      sourcePort = 'right';
      targetPort = 'left';
      x1 = src.ports.right.x;
      y1 = src.ports.right.y;
      x2 = dst.ports.left.x;
      y2 = dst.ports.left.y;
      const dx = Math.max(54, (x2 - x1) * 0.46);
      const fanOffset = (idx - (nonMod.length - 1) / 2) * 16;
      const c1x = x1 + dx;
      const c1y = y1 + fanOffset * 0.25;
      const c2x = x2 - dx;
      const c2y = y2 + fanOffset * 0.55;
      pathD = `M ${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`;
      const evalBezier = (t: number) => {
        const mt = 1 - t;
        return {
          x: mt ** 3 * x1 + 3 * mt ** 2 * t * c1x + 3 * mt * t ** 2 * c2x + t ** 3 * x2,
          y: mt ** 3 * y1 + 3 * mt ** 2 * t * c1y + 3 * mt * t ** 2 * c2y + t ** 3 * y2,
        };
      };
      const pMid = evalBezier(0.48);
      const pEarly = evalBezier(0.36);
      const pLate = evalBezier(0.60);
      candidates = [
        {x: pMid.x, y: pMid.y - 24},
        {x: pMid.x, y: pMid.y + 24},
        {x: pEarly.x, y: pEarly.y - 24},
        {x: pLate.x, y: pLate.y - 24},
        {x: pEarly.x, y: pEarly.y + 24},
      ];
      pathLengthEstimate = Math.round(Math.hypot(x2 - x1, y2 - y1) * 1.12);
    }

    const labelPos = pickCollisionFreeLabel(candidates, badgeWidth, badgeHeight);
    const g: ComputedEdgeGeometry = {
      edge,
      pathD,
      x1: Math.round(x1),
      y1: Math.round(y1),
      x2: Math.round(x2),
      y2: Math.round(y2),
      sourcePort,
      targetPort,
      labelX: labelPos.x,
      labelY: labelPos.y,
      badgeWidth,
      badgeHeight,
      pathLengthEstimate,
      routingKind,
    };
    directGeoms.set(edge.id, g);
    output.push(g);
  });

  for (const edge of edges.filter(e => e.kind === 'moderation')) {
    const src = boxes.get(edge.source);
    const targetEdge = edge.moderatesEdgeId ? directGeoms.get(edge.moderatesEdgeId) : null;
    if (!src || !targetEdge) continue;

    const {badgeWidth, badgeHeight} = estimateBadgeDimensions(edge, modelState);
    const x1 = src.ports.bottom.x;
    const y1 = src.ports.bottom.y;
    const x2 = Math.round((targetEdge.x1 + targetEdge.x2) / 2);
    const y2 = Math.round((targetEdge.y1 + targetEdge.y2) / 2);
    const pathD = `M ${x1} ${y1} L ${x2} ${y2}`;
    const labelPos = pickCollisionFreeLabel(
      [
        {x: Math.round((x1 + x2) / 2 + badgeWidth / 2 + 14), y: Math.round((y1 + y2) / 2)},
        {x: Math.round((x1 + x2) / 2 - badgeWidth / 2 - 14), y: Math.round((y1 + y2) / 2)},
      ],
      badgeWidth,
      badgeHeight,
    );
    output.push({
      edge,
      pathD,
      x1,
      y1,
      x2,
      y2,
      sourcePort: 'bottom',
      targetPort: 'top',
      labelX: labelPos.x,
      labelY: labelPos.y,
      badgeWidth,
      badgeHeight,
      pathLengthEstimate: Math.round(Math.hypot(x2 - x1, y2 - y1)),
      routingKind: 'moderation',
    });
  }

  return output;
}

