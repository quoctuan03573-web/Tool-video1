import type {ComponentType} from 'react';
import type {ChartScene, Visual} from './types';

export interface Fact {
  id: string;
  label: string;
  value: number;
  unit?: string;
  decimals?: number;
  kind: 'measurement' | 'correlation' | 'causal' | 'hypothesis' | 'synthetic';
  synthetic?: boolean;
  source: string;
  quote?: string;
}
export interface VisualDirection {
  coreMeaning: string;
  visualIntent: string;
  rationale: string;
  exampleFirst?: {situation: string; transformation: string; takeaway?: string};
  beats: {at: number; end?: number; action?: 'reveal' | 'highlight' | 'transform' | 'compare' | 'resolve'; reveal: string[]; why: string; focus?: {visual:string;targets:string[];duration?:number}}[];
  holds?: {at:number;end:number;why:string}[];
  textOnly?: {purpose: 'opening' | 'question' | 'emphasis' | 'breath'; reason: string};
  textExceptions?: {target: string; reason: string; kind: 'formula' | 'quotation' | 'terminology'}[];
}
export type Length = number | {fraction: number};
/** Proposals and relationships, not an unchecked absolute-position API. */
export interface Placement {
  x?: Length; y?: Length; width?: Length; height?: Length;
  anchor?: 'top-left' | 'center' | 'top-right' | 'bottom-left' | 'bottom-right';
  rightOf?: string; leftOf?: string; below?: string; above?: string;
  alignX?: string; alignY?: string; gap?: number;
}
export type PrimitiveKind = 'text' | 'label' | 'marker' | 'shape' | 'path' | 'line' | 'arrow' | 'connector' | 'icon' | 'image' | 'svg' | 'group' | 'container' | 'mask';
export type TrackProperty = 'x' | 'y' | 'width' | 'height' | 'scale' | 'opacity' | 'rotate' | 'draw' | 'radius' | 'value';
export interface PrimitiveTrack {
  property: TrackProperty;
  at: number; duration?: number;
  to: number | {factRef: string};
  ease?: 'linear' | 'smooth';
}
export interface Primitive {
  id: string;
  kind: PrimitiveKind;
  at: number; end?: number; duration?: number;
  layout?: Placement;
  children?: Primitive[];
  flow?: 'row' | 'column' | 'wrap' | 'free';
  gap?: number; padding?: number;
  text?: string;
  role?: 'title' | 'section' | 'theory' | 'label' | 'value' | 'caption' | 'annotation';
  align?: 'left' | 'center' | 'right';
  factRef?: string;
  attachesTo?: string;
  textPurpose?: 'section' | 'object' | 'data' | 'annotation' | 'conclusion' | 'keyword';
  shape?: 'rect' | 'circle' | 'ellipse' | 'polygon';
  points?: string;
  d?: string;
  viewBox?: [number, number, number, number];
  paths?: {d: string; fill?: string; stroke?: string; strokeWidth?: number}[];
  icon?: string; src?: string; alt?: string;
  fill?: string; stroke?: string; strokeWidth?: number; radius?: number;
  from?: string; to?: string;
  fromPort?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  toPort?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  via?: {x: Length; y: Length}[];
  relation?: 'sequence' | 'association' | 'hypothesis' | 'causal';
  binding?: {property: 'width' | 'height'; factRef: string; domain: [number, number]; range: [number, number]};
  enter?: 'fade' | 'draw' | 'pop' | 'none';
  tracks?: PrimitiveTrack[];
  mask?: {shape: 'circle' | 'ellipse' | 'inset'; inset?: number};
  overlapWith?: string[];
  overlapReason?: string;
}
export interface FreeStage {
  height: number;
  flow?: 'row' | 'column' | 'wrap' | 'free';
  gap?: number;
  nodes: Primitive[];
}
export interface FreeVisualProps {
  visual: Visual;
  scene: ChartScene;
  time: number;
  width: number;
  height: number;
  facts: Fact[];
  previous?: {visual: Visual; time: number; width: number; height: number};
}
/** Each video can supply arbitrary components; it is not a preset catalog. */
export type CustomVisuals = Record<string, ComponentType<FreeVisualProps>>;
