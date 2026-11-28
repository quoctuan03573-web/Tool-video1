import type {MotionIntent} from '../../../motion/behaviors.mjs';
import type {FilterReflowIntent, FilterProgram} from '../../../motion/filter-reflow.mjs';
import type {Fact, FreeStage, VisualDirection} from './storyTypes';
/** Times use local scene seconds; cue resolution writes these before rendering. */
export type CueRef = number | {phrase: string; occurrence?: number; edge?: 'start' | 'end'; offset?: number};
export interface Moment {at: number; duration?: number}
export interface Keyframe extends Moment {
  ease?: 'linear'|'smooth';
  factRef?: string;
  value?: number; x?: number; y?: number; opacity?: number; scale?: number;
  highlight?: number; group?: string; rank?: number;
}
export type NumberMotion = 'count' | 'static' | 'roll' | 'morph' | 'pulse' | 'emerge';
export interface Item {
  ease?: 'linear'|'smooth';
  factRef?: string;
  numberMotion?: NumberMotion;
  badge?: string;
  id: string; label: string; value?: number; fromValue?: number; color?: string;
  at: number; duration?: number; end?: number; x?: number; y?: number;
  group?: string; series?: string; unit?: string; decimals?: number;
  keyframes?: Keyframe[];
}
export type VisualKind = 'composition' | 'custom' | 'bars' | 'line' | 'donut' | 'model' | 'table' | 'grouping' | 'process' | 'number' | 'illustration' | 'artwork';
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
export interface Visual {
  classifyMotion?: any;
  focusCamera?: {at:number;duration:number;zoom:number;pan:number[];style:string}[];
  connectionFlow?: boolean;
  filterReflow?: FilterProgram;
  stage?: FreeStage;
  thresholdAt?: number;
  axesAt?: number;
  focus?: (Moment & {targets: string[]})[];
  scan?: (Moment & {row: string; label?: string; status?: 'ok' | 'warn' | 'error'})[];
  tableSteps?: (Moment & {rows: string[]})[];
  summary?: VisualSummary;
  actions?: (Moment & {purpose: string; duration: number})[];
  camera?: (Moment & {scale: number; x?: number; y?: number})[];

  renderer?: string;
  description?: string;
  preferredHeight?: number;
  id: string; type: VisualKind; at: number; duration?: number; end?: number;
  src?: string; alt?: string; title?: string; x?: number; y?: number; width?: number; height?: number;
  carryFrom?: string; carryDuration?: number;
  items: Item[]; groups?: Item[]; columns?: {id: string; label: string; at: number; duration?: number}[];
  edges?: {id: string; from: string; to: string; at: number; duration?: number; label?: string; labelAt?: number; color?: string}[];
  rows?: {id: string; label: string; at: number; duration?:number; cells: {column: string; numberMotion?: NumberMotion; text?: string; value?: number; at: number; duration?:number; decimals?: number; keyframes?: Keyframe[]; factRef?: string}[]}[];
  maxValue?: number; minValue?: number; orientation?: 'horizontal' | 'vertical';
  unit?: string; decimals?: number; threshold?: number;
}
export interface Theory {id: string; text: string; at: number; end: number}
export interface ChartScene {
  behaviors?: MotionIntent[];
  transition?: {kind:'reveal'|'dissolve'; duration:number};
  narration?: {text: string; kind?: 'approved' | 'authored-demo'};
  director?: VisualDirection;
  /** Optional region proposals; free inner composition is the normal v2 route. */
  regions?: {visual: string; x: number; y: number; width: number; height: number}[];
  id: string; start: number; duration: number; title: string; titleAt?: number;
  evidence: 'illustrative' | 'source' | 'conceptual' | 'synthetic'; source?: string;
  visuals: Visual[]; theory?: Theory[];
}
export interface ChartPlan {
  orchestrationMode?: 'scene-based'|'continuous-canvas';
  workspace?: any;
  duration?: number;
  subtitles?: import('./subtitles.mjs').SubtitleOptions;
  schemaVersion?: 1 | 2;
  facts?: Fact[];
  publication?: {audience: 'demo' | 'internal' | 'public'; syntheticContext?: {channel: 'narration' | 'scene' | 'description'; text: string}};
  template: 'creative/template-chart'; fps: number; width: number; height: number;
  scenes: ChartScene[]; captionWords?: number;
}
