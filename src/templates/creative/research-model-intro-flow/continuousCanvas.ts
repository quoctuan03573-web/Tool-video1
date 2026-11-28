import {motionValue, cueWeight, smooth} from '../../../motion/continuous-quality.mjs';
import {
  computeModelLayout,
  computeEdgeGeometries,
  type ModelNodeSpec,
  type ModelEdgeSpec,
  type ModelStateKind,
  type StatTableSpec,
  type StatCardSpec,
} from './modelSchema.ts';

export const CONTINUOUS_CANVAS_VERSION = '1.1.0';

export type SemanticEventKind =
  | 'OBJECT_CREATE'
  | 'OBJECT_REVEAL'
  | 'OBJECT_FOCUS'
  | 'OBJECT_DIM'
  | 'OBJECT_MOVE'
  | 'OBJECT_RESIZE'
  | 'EDGE_DRAW'
  | 'MODEL_CONDENSE'
  | 'MODEL_EXPAND'
  | 'MODEL_STATE_CHANGE'
  | 'ANALYSIS_PANEL_SHOW'
  | 'ANALYSIS_PANEL_CONDENSE_TO_CHIP'
  | 'OBJECT_RETIRE';

export interface WorkspacePhaseCue {
  id: string;
  start: number;
  end: number;
  tag: string;
  title: string;
  titleEmphasis?: import('../../../typography/title-quality.mjs').TitleEmphasis[];
  titleProtectedGroups?: string[];
  subtitle?: string;
  tickerText?: string;
  titleKind?: 'main'|'section'|'concept'|'hypothesis'|'analysis'|'summary';
  focusNodeIds?: string[];
  focusEdgeId?: string;
  annotation?: string;
}

export interface ModelTransformKeyframe {
  start: number;
  end: number;
  targetScale: number;
  targetOffsetY: number;
  targetState?: ModelStateKind;
  showIndicators?: boolean;
  dimIndicators?: boolean;
}

export interface PersistentFocusCue {
  id: string;
  start: number;
  end: number;
  edgeId?: string;
  nodeIds?: string[];
  callout?: string;
}

export interface PersistentAnalysisPanel {
  id: string;
  chipLabel: string;
  chipTone?: 'teal' | 'honey' | 'blue';
  showAt: number;
  condenseToChipAt?: number;
  retireAt?: number;
  cards?: StatCardSpec[];
  table: StatTableSpec;
}

export interface PersistentWorkspaceSpec {
  schemaVersion: 3;
  continuousCanvas: true;
  id: string;
  title: string;
  analysisMethod: 'spss' | 'smartpls' | 'both';
  duration: number;
  fps: number;
  width: number;
  height: number;
  logicalClips: Array<{id: string; start: number; duration: number}>;
  phases: WorkspacePhaseCue[];
  model: {
    id: string;
    initialState: ModelStateKind;
    layoutMode?: 'left-to-right' | 'mediation' | 'top-down';
    dataProvenance: 'empirical' | 'illustrative_fixture';
    nodes: ModelNodeSpec[];
    edges: ModelEdgeSpec[];
    transforms: ModelTransformKeyframe[];
    focusCues?: PersistentFocusCue[];
  };
  analysisPanels: PersistentAnalysisPanel[];
  motionQuality?: {enabled:boolean;version?:string};
  layoutEvents?: Array<{id:string;start:number;end:number;nodes:Record<string,{x:number;y:number;width:number;height:number}>}>;
}

export interface EvaluatedNodeState {
  id: string;
  node: ModelNodeSpec;
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  opacity: number;
  scale: number;
  visible: boolean;
  focused: boolean;
  highlighted: boolean;
  focusWeight?: number;
  showR2: boolean;
  hasDedicatedR2Slot: boolean;
  lifecycle: 'unborn' | 'entering' | 'active' | 'retired';
}

export interface EvaluatedEdgeState {
  id: string;
  edge: ModelEdgeSpec;
  pathD: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  labelX: number;
  labelY: number;
  badgeWidth: number;
  badgeHeight: number;
  pathLengthEstimate: number;
  drawProgress: number;
  opacity: number;
  visible: boolean;
  focused: boolean;
  showBeta: boolean;
  focusWeight?: number;
}

export interface EvaluatedPanelState {
  id: string;
  panel: PersistentAnalysisPanel;
  mode: 'hidden' | 'active' | 'chip' | 'retired';
  opacity: number;
  translateY: number;
  localTime: number;
}

export interface EvaluatedWorkspaceState {
  time: number;
  phase: WorkspacePhaseCue;
  phaseIndex: number;
  modelState: ModelStateKind;
  modelScale: number;
  modelOffsetY: number;
  showIndicators: boolean;
  indicatorOpacity: number;
  nodes: EvaluatedNodeState[];
  edges: EvaluatedEdgeState[];
  activeFocus: PersistentFocusCue | null;
  panels: EvaluatedPanelState[];
  chips: Array<{id: string; label: string; tone: 'teal' | 'honey' | 'blue'; opacity: number}>;
  backgroundPhase: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function validateWorkspaceSpec(spec: PersistentWorkspaceSpec): {valid: boolean; errors: string[]} {
  const errors: string[] = [];
  if (!spec || spec.continuousCanvas !== true) errors.push('Workspace must declare continuousCanvas=true');
  const nodeIds = new Set<string>();
  for (const n of spec?.model?.nodes ?? []) {
    if (!n.id) errors.push('Node missing stable id');
    else if (nodeIds.has(n.id)) errors.push(`Duplicate persistent node id "${n.id}"`);
    else nodeIds.add(n.id);
  }
  const edgeIds = new Set<string>();
  for (const e of spec?.model?.edges ?? []) {
    if (!e.id) errors.push('Edge missing stable id');
    else if (edgeIds.has(e.id)) errors.push(`Duplicate persistent edge id "${e.id}"`);
    else edgeIds.add(e.id);
    if (!nodeIds.has(e.source)) errors.push(`Edge "${e.id}" references unknown source "${e.source}"`);
    if (!nodeIds.has(e.target)) errors.push(`Edge "${e.id}" references unknown target "${e.target}"`);
  }
  const panelIds = new Set<string>();
  for (const p of spec?.analysisPanels ?? []) {
    if (!p.id) errors.push('Analysis panel missing stable id');
    else if (panelIds.has(p.id)) errors.push(`Duplicate panel id "${p.id}"`);
    else panelIds.add(p.id);
    if (p.condenseToChipAt !== undefined && p.condenseToChipAt < p.showAt) {
      errors.push(`Panel "${p.id}" condenseToChipAt < showAt`);
    }
  }
  return {valid: errors.length === 0, errors};
}

export function evaluateWorkspaceAtTime(
  spec: PersistentWorkspaceSpec,
  globalTime: number,
  stageWidth = 936,
  stageHeight = 700,
): EvaluatedWorkspaceState {
  const t = Math.max(0, globalTime);
  const quality=spec.motionQuality?.enabled===true;

  let phaseIndex = 0;
  for (let i = 0; i < spec.phases.length; i++) {
    if (t >= spec.phases[i].start) phaseIndex = i;
  }
  const phase = spec.phases[phaseIndex] ?? {
    id: 'phase-0',
    start: 0,
    end: spec.duration,
    tag: 'RESEARCH WORKSPACE',
    title: spec.title,
  };

  let modelScale = 1.0;
  let modelOffsetY = 0;
  let modelState: ModelStateKind = spec.model.initialState;
  let showIndicators = spec.model.initialState === 'measurement';
  let indicatorOpacity = showIndicators ? 1 : 0;

  const sortedTransforms = [...(spec.model.transforms ?? [])].sort((a, b) => a.start - b.start);
  for (const kf of sortedTransforms) {
    if (t < kf.start) break;
    const p = kf.end > kf.start ? easeInOutCubic((t - kf.start) / (kf.end - kf.start)) : 1;
    modelScale = lerp(modelScale, kf.targetScale, p);
    modelOffsetY = lerp(modelOffsetY, kf.targetOffsetY, p);
    if (kf.targetState && p >= 0.45) modelState = kf.targetState;
    if (kf.showIndicators === true) {
      showIndicators = true;
      indicatorOpacity = lerp(indicatorOpacity, 1, p);
    } else if (kf.dimIndicators === true) {
      indicatorOpacity = lerp(indicatorOpacity, 0.18, p);
    } else if (kf.showIndicators === false) {
      indicatorOpacity = lerp(indicatorOpacity, 0, p);
      if (p >= 0.98) showIndicators = false;
    }
  }

  if(quality){
    modelScale=motionValue(1,sortedTransforms.map(k=>({start:k.start,end:k.end,to:k.targetScale})),t);
    modelOffsetY=motionValue(0,sortedTransforms.map(k=>({start:k.start,end:k.end,to:k.targetOffsetY})),t);
  }
  const baseBoxes = computeModelLayout(
    {
      id: spec.model.id,
      title: spec.title,
      state: quality?spec.model.initialState:modelState,
      layoutMode: spec.model.layoutMode,
      dataProvenance: spec.model.dataProvenance,
      nodes: spec.model.nodes,
      edges: spec.model.edges,
    },
    stageWidth,
    stageHeight,
  );

  const layoutEvents=[...(spec.layoutEvents??[])];
  if(quality)for(const kf of sortedTransforms){
    if(!kf.targetState)continue;
    const boxes=computeModelLayout({id:spec.model.id,title:spec.title,state:kf.targetState,layoutMode:spec.model.layoutMode,nodes:spec.model.nodes,edges:spec.model.edges},stageWidth,stageHeight);
    layoutEvents.push({id:'state-'+kf.start,start:kf.start,end:kf.end,nodes:Object.fromEntries([...boxes].map(([id,b])=>[id,{x:b.x,y:b.y,width:b.width,height:b.height}]))});
  }
  const anchorX = stageWidth / 2;
  const anchorY = 18;
  const liveBoxes = new Map<string, any>();
  for (const [id, b] of baseBoxes.entries()) {
    const axis=(key:'x'|'y'|'width'|'height')=>quality?motionValue(b[key],layoutEvents.filter(e=>e.nodes[id]).map(e=>({start:e.start,end:e.end,to:e.nodes[id][key]})),t):b[key];
    const round=(v:number)=>quality?v:Math.round(v);
    const w = round(axis('width') * modelScale);
    const h = round(axis('height') * modelScale);
    const x = round(anchorX + (axis('x') - anchorX) * modelScale);
    const y = round(anchorY + (axis('y') - anchorY) * modelScale + modelOffsetY);
    liveBoxes.set(id, {
      ...b,
      x,
      y,
      width: w,
      height: h,
      cx: (quality?x+w/2:Math.round(x+w/2)),
      cy: (quality?y+h/2:Math.round(y+h/2)),
      ports: {
        top: {x: (quality?x+w/2:Math.round(x+w/2)), y},
        bottom: {x: (quality?x+w/2:Math.round(x+w/2)), y: y + h},
        left: {x, y: (quality?y+h/2:Math.round(y+h/2))},
        right: {x: x + w, y: (quality?y+h/2:Math.round(y+h/2))},
      },
    });
  }

  const activeFocus = (spec.model.focusCues ?? []).find(c => t >= c.start && t <= c.end) ?? null;
  const focusedNodeSet = new Set<string>(activeFocus?.nodeIds ?? []);
  if (activeFocus?.edgeId) {
    const fe = spec.model.edges.find(e => e.id === activeFocus.edgeId);
    if (fe) {
      focusedNodeSet.add(fe.source);
      focusedNodeSet.add(fe.target);
    }
  }

  const focusFor=(id:string,isEdge=false)=>{
    let dim=0,highlight=0;
    for(const c of spec.model.focusCues??[]){
      const weight=cueWeight(c,t,.65),edge=spec.model.edges.find(e=>e.id===c.edgeId);
      const included=isEdge?c.edgeId===id:(c.nodeIds??[]).includes(id)||edge?.source===id||edge?.target===id;
      if(included)highlight=Math.max(highlight,weight);else dim=Math.max(dim,weight);
    }
    return {opacity:1-(isEdge?.5:.46)*dim,weight:highlight};
  };
  const nodes: EvaluatedNodeState[] = [];
  for (const n of spec.model.nodes) {
    const box = liveBoxes.get(n.id);
    if (!box) continue;
    const enterDur = 0.55;
    const visible = t >= n.revealAt;
    let lifecycle: EvaluatedNodeState['lifecycle'] = 'unborn';
    let enterP = 0;
    if (visible) {
      enterP = easeInOutCubic((t - n.revealAt) / enterDur);
      lifecycle = enterP < 1 ? 'entering' : 'active';
    }
    const isFocused = !activeFocus || focusedNodeSet.size === 0 || focusedNodeSet.has(n.id);
    const isHighlighted = Boolean(activeFocus && focusedNodeSet.has(n.id));
    nodes.push({
      id: n.id,
      node: n,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      cx: box.cx,
      cy: box.cy,
      opacity: visible ? (quality?enterP*focusFor(n.id).opacity:Number((enterP * (isFocused ? 1 : 0.36)).toFixed(3))) : 0,
      focusWeight:quality?focusFor(n.id).weight:undefined,
      scale: Number(lerp(0.86, 1.0, enterP).toFixed(4)),
      visible,
      focused: isFocused,
      highlighted: isHighlighted,
      showR2: modelState === 'estimated' && n.rSquared !== undefined,
      hasDedicatedR2Slot: box.hasDedicatedR2Slot,
      lifecycle,
    });
  }

  const liveEdgeGeoms = computeEdgeGeometries(spec.model.edges, liveBoxes, {
    stageWidth,
    stageHeight,
    modelState,
  });
  const edges: EvaluatedEdgeState[] = liveEdgeGeoms.map(g => {
    if(quality){
      const a=liveBoxes.get(g.edge.source),b=liveBoxes.get(g.edge.target);
      if(a&&b){
        const x1=a.x+a.width,y1=a.cy,x2=b.x,y2=b.cy,dx=Math.max(55,(x2-x1)*.5);
        const c1=x1+dx,c2=x2-dx;
        g={...g,x1,y1,x2,y2,pathD:`M ${x1} ${y1} C ${c1} ${y1}, ${c2} ${y2}, ${x2} ${y2}`,labelX:(x1+3*c1+3*c2+x2)/8,labelY:(y1+y2)/2,pathLengthEstimate:Math.hypot(x2-x1,y2-y1)*1.2};
      }
    }
    const e = g.edge;
    const visible = t >= e.revealAt;
    const drawProgress = visible ? easeInOutCubic((t - e.revealAt) / 0.72) : 0;
    const isFocused = !activeFocus || activeFocus.edgeId === e.id;
    return {
      id: e.id,
      edge: e,
      pathD: g.pathD,
      x1: g.x1,
      y1: g.y1,
      x2: g.x2,
      y2: g.y2,
      labelX: g.labelX,
      labelY: g.labelY,
      badgeWidth: g.badgeWidth,
      badgeHeight: g.badgeHeight,
      pathLengthEstimate: g.pathLengthEstimate,
      drawProgress: Number(drawProgress.toFixed(4)),
      opacity: visible ? (quality?smooth((t-e.revealAt)/.25)*focusFor(e.id,true).opacity:Number((isFocused ? 1 : 0.32).toFixed(3))) : 0,
      focusWeight:quality?focusFor(e.id,true).weight:undefined,
      visible,
      focused: isFocused,
      showBeta: modelState === 'estimated' && e.beta !== undefined,
    };
  });

  const panels: EvaluatedPanelState[] = [];
  const chips: EvaluatedWorkspaceState['chips'] = [];

  for (const panel of spec.analysisPanels ?? []) {
    if (t < panel.showAt) {
      panels.push({id: panel.id, panel, mode: 'hidden', opacity: 0, translateY: 28, localTime: 0});
      continue;
    }
    if (panel.retireAt !== undefined && t >= panel.retireAt) {
      panels.push({id: panel.id, panel, mode: quality&&t<panel.retireAt+.45?'active':'retired', opacity: quality?1-smooth((t-panel.retireAt)/.45):0, translateY: quality?-12*smooth((t-panel.retireAt)/.45):-12, localTime: t - panel.showAt});
      continue;
    }
    if (panel.condenseToChipAt !== undefined && t >= panel.condenseToChipAt) {
      const chipP = easeInOutCubic((t - panel.condenseToChipAt) / 0.45);
      panels.push({
        id: panel.id,
        panel,
        mode: chipP < 0.99 ? 'active' : 'chip',
        opacity: Number((1 - chipP).toFixed(3)),
        translateY: Math.round(-22 * chipP),
        localTime: t - panel.showAt,
      });
      chips.push({
        id: `chip.${panel.id}`,
        label: panel.chipLabel,
        tone: panel.chipTone ?? 'teal',
        opacity: Number(chipP.toFixed(3)),
      });
      continue;
    }

    const enterP = (quality?smooth:easeInOutCubic)((t - panel.showAt) / 0.55);
    panels.push({
      id: panel.id,
      panel,
      mode: 'active',
      opacity: Number(enterP.toFixed(3)),
      translateY: Math.round(lerp(24, 0, enterP)),
      localTime: Number((t - panel.showAt).toFixed(3)),
    });
  }

  return {
    time: Number(t.toFixed(4)),
    phase,
    phaseIndex,
    modelState,
    modelScale: Number(modelScale.toFixed(4)),
    modelOffsetY: quality?modelOffsetY:Math.round(modelOffsetY),
    showIndicators,
    indicatorOpacity: Number(indicatorOpacity.toFixed(3)),
    nodes,
    edges,
    activeFocus,
    panels,
    chips,
    backgroundPhase: Number(t.toFixed(4)),
  };
}

export function buildClipCheckpointDependency(spec: PersistentWorkspaceSpec, clipId: string) {
  const clip = spec.logicalClips.find(c => c.id === clipId);
  if (!clip) throw new Error(`Unknown logical clip "${clipId}"`);
  const clipStart = clip.start;
  const clipEnd = clip.start + clip.duration;

  const startState = evaluateWorkspaceAtTime(spec, clipStart);
  const activeOrFutureNodes = spec.model.nodes.filter(n => n.revealAt <= clipEnd);
  const activeOrFutureEdges = spec.model.edges.filter(e => e.revealAt <= clipEnd);
  const relevantTransforms = (spec.model.transforms ?? []).filter(k => k.start <= clipEnd);
  const relevantPanels = (spec.analysisPanels ?? []).filter(p => p.showAt <= clipEnd && (p.retireAt === undefined || p.retireAt >= clipStart));
  const relevantPhases = spec.phases.filter(p => p.end >= clipStart && p.start <= clipEnd);

  return {
    clipId,
    clipStart,
    clipEnd,
    checkpointStartState: {
      modelState: startState.modelState,
      modelScale: startState.modelScale,
      modelOffsetY: startState.modelOffsetY,
      visibleNodeIds: startState.nodes.filter(n => n.visible).map(n => n.id),
      visibleEdgeIds: startState.edges.filter(e => e.visible).map(e => e.id),
      activeChipIds: startState.chips.map(c => c.id),
    },
    dependencies: {
      nodes: activeOrFutureNodes,
      edges: activeOrFutureEdges,
      transforms: relevantTransforms,
      panels: relevantPanels,
      phases: relevantPhases,
      ...(spec.motionQuality?.enabled?{motionQuality:spec.motionQuality,layoutEvents:(spec.layoutEvents??[]).filter(e=>e.start<=clipEnd),focusCues:(spec.model.focusCues??[]).filter(e=>e.start<=clipEnd&&e.end>=clipStart-.7)}:{}),
    },
  };
}

