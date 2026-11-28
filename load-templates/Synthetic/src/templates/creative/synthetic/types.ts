import type {MotionIntent} from '../../../motion/behaviors.mjs';
import type {FilterReflowIntent, FilterProgram} from '../../../motion/filter-reflow.mjs';
import type {Fact, FreeStage, VisualDirection, CharacterPose, ObjectStateKind} from './storyTypes';
import type {SyntheticSurfaceTone} from './design';

export type CueRef = number | {phrase: string; occurrence?: number; edge?: 'start' | 'end'; offset?: number};
export interface Moment {at: number; duration?: number}

export interface Keyframe extends Moment {
  ease?: 'linear' | 'smooth';
  factRef?: string;
  value?: number;
  x?: number;
  y?: number;
  opacity?: number;
  scale?: number;
  rotate?: number;
  highlight?: number;
  group?: string;
  rank?: number;
  objectKind?: string;
  assetId?: string;
  objectState?: ObjectStateKind;
  pose?: CharacterPose;
  badge?: string;
}

export type NumberMotion = 'count' | 'static' | 'roll' | 'morph' | 'pulse' | 'emerge';

export interface Item {
  ease?: 'linear' | 'smooth';
  factRef?: string;
  numberMotion?: NumberMotion;
  badge?: string;
  sublabel?: string;
  objectKind?: string;
  assetId?: string;
  semanticId?: string;
  framed?: boolean;
  objectState?: ObjectStateKind;
  screenMode?: 'data' | 'chart' | 'warning' | 'clean';
  pose?: CharacterPose;
  tone?: SyntheticSurfaceTone;
  id: string;
  label: string;
  value?: number;
  fromValue?: number;
  color?: string;
  at: number;
  duration?: number;
  end?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  group?: string;
  series?: string;
  unit?: string;
  decimals?: number;
  keyframes?: Keyframe[];
}

export type VisualKind =
  | 'composition'
  | 'scene-story'
  | 'interaction'
  | 'simulation'
  | 'custom'
  | 'bars'
  | 'line'
  | 'donut'
  | 'model'
  | 'table'
  | 'grouping'
  | 'process'
  | 'number'
  | 'illustration'
  | 'artwork';

export interface VisualSummary {
  at: number;
  duration?: number;
  label: string;
  text?: string;
  value?: number;
  decimals?: number;
  unit?: string;
  factRef?: string;
  color?: string;
}

export type ObjectInteractionKind =
  | 'pick-up'
  | 'drop'
  | 'move-into'
  | 'move-out'
  | 'attach'
  | 'detach'
  | 'group'
  | 'ungroup'
  | 'split'
  | 'merge'
  | 'transform-into'
  | 'open'
  | 'close'
  | 'expand'
  | 'collapse'
  | 'reveal-content'
  | 'follow-path'
  | 'connect-flow'
  | 'reorder'
  | 'filter'
  | 'highlight'
  | 'scan-detect'
  | 'weigh-compare'
  | 'split-classify'
  | 'grow-scale'
  | 'pulse-highlight';

export interface ObjectInteraction extends Moment {
  id?: string;
  kind: ObjectInteractionKind;
  from: string;
  to?: string;
  targets?: string[];
  label?: string;
  status?: 'ok' | 'warn' | 'error';
  toObjectKind?: string;
  toAssetId?: string;
  fromPath?: string;
  toPath?: string;
  morphMode?: 'geometric-morph' | 'staged-transition';
  waypoints?: {x: number; y: number}[];
  revealText?: string;
  order?: string[];
  keep?: string[];
  groupLabel?: string;
  factRef?: string;
  value?: number;
}

export type SyntheticTransitionKind =
  | 'shared-element'
  | 'camera-pan'
  | 'camera-zoom'
  | 'continuous-canvas'
  | 'paper-slide'
  | 'page-turn'
  | 'page-roll'
  | 'page-peel'
  | 'mask-reveal'
  | 'iris-reveal'
  | 'object-morph'
  | 'chart-to-object'
  | 'object-to-chart'
  | 'table-to-kpi'
  | 'layered-dissolve'
  | 'directional-wipe';

export interface SyntheticTransition {
  kind: SyntheticTransitionKind;
  duration?: number;
  direction?: 'left' | 'right' | 'up' | 'down';
  sharedIds?: string[];
  focusId?: string;
  reason?: string;
}

export interface Visual {
  classifyMotion?: any;
  focusCamera?: {at:number;duration:number;zoom:number;pan:number[];style:string}[];
  connectionFlow?: boolean;
  filterReflow?: FilterProgram;
  stage?: FreeStage;
  interactions?: ObjectInteraction[];
  presentation?: 'free' | 'framed' | 'auto';
  mode?: 'free' | 'scanner' | 'balance' | 'cart-flow' | 'decision' | 'pipeline' | 'comparison' | 'growth';
  thresholdAt?: number;
  axesAt?: number;
  focus?: (Moment & {targets: string[]})[];
  zoomFocus?: (Moment & {targets: string[]; scale?: number})[];
  scan?: (Moment & {row: string; label?: string; status?: 'ok' | 'warn' | 'error'})[];
  tableSteps?: (Moment & {rows: string[]})[];
  columnSteps?: (Moment & {columns: string[]})[];
  summary?: VisualSummary;
  actions?: (Moment & {purpose: string; duration: number})[];
  camera?: (Moment & {scale: number; x?: number; y?: number})[];

  renderer?: string;
  description?: string;
  preferredHeight?: number;
  id: string;
  type: VisualKind;
  at: number;
  duration?: number;
  end?: number;
  src?: string;
  alt?: string;
  title?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  carryFrom?: string;
  carryDuration?: number;
  items: Item[];
  groups?: Item[];
  columns?: {id: string; label: string; at: number; duration?: number}[];
  edges?: {id: string; from: string; to: string; at: number; duration?: number; label?: string; labelAt?: number; color?: string}[];
  rows?: {
    id: string;
    semanticId?: string;
    label: string;
    at: number;
    duration?: number;
    cells: {
      column: string;
      numberMotion?: NumberMotion;
      text?: string;
      value?: number;
      at: number;
      duration?: number;
      decimals?: number;
      keyframes?: Keyframe[];
      factRef?: string;
    }[];
  }[];
  maxValue?: number;
  minValue?: number;
  orientation?: 'horizontal' | 'vertical';
  unit?: string;
  decimals?: number;
  threshold?: number;
}

export interface Theory {
  id: string;
  text: string;
  at: number;
  end: number;
}

export interface ChartScene {
  behaviors?: MotionIntent[];
  narration?: {text: string; kind?: 'approved' | 'authored-demo'};
  director?: VisualDirection;
  transition?: SyntheticTransition;
  regions?: {visual: string; x: number; y: number; width: number; height: number}[];
  id: string;
  start: number;
  duration: number;
  title?: string;
  showTitle?: boolean;
  titleStyle?: 'editorial' | 'handwritten' | 'none';
  titleAt?: number;
  evidence: 'illustrative' | 'source' | 'conceptual' | 'synthetic';
  source?: string;
  visuals: Visual[];
  theory?: Theory[];
}

export interface ChartPlan {
  orchestrationMode?: 'scene-based'|'continuous-canvas';
  workspace?: any;
  duration?: number;
  subtitles?: import('./subtitles.mjs').SubtitleOptions;
  schemaVersion?: 1 | 2;
  facts?: Fact[];
  publication?: {
    audience: 'demo' | 'internal' | 'public';
    syntheticContext?: {channel: 'narration' | 'scene' | 'description'; text: string};
  };
  template: 'creative/synthetic' | 'Synthetic' | 'creative/template-chart';
  fps: number;
  width: number;
  height: number;
  scenes: ChartScene[];
  captionWords?: number;
}
