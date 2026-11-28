import type {ComponentType} from 'react';
import type {ChartScene, Visual, SyntheticTransition} from './types';
import type {SafeSvgAstNode} from './assetGenerator.mjs';

export interface GeneratedSvgAssetRuntime {
  id: string;
  name: string;
  kind: 'svg';
  viewBox: [number, number, number, number];
  parts: string[];
  nodes: SafeSvgAstNode[];
}

export interface GeneratedRasterAssetRuntime {
  id: string;
  name: string;
  kind: 'raster-image';
  path: string;
  width: number;
  height: number;
}

export type GeneratedAssetMap = Record<string, GeneratedSvgAssetRuntime | GeneratedRasterAssetRuntime>;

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

export interface StoryboardSpec {
  meaning?: string;
  visualGoal?: string;
  visualConcept?: string;
  mainObjects?: string[];
  supportingObjects?: string[];
  objectRelationships?: string[];
  transitionFromPrevious?: string;
  transitionToNext?: string;
}

export interface VisualDirection {
  coreMeaning: string;
  visualIntent: string;
  rationale: string;
  storyboard?: StoryboardSpec;
  exampleFirst?: {situation: string; transformation: string; takeaway?: string};
  beats: {
    at: number;
    end?: number;
    action?: 'reveal' | 'highlight' | 'transform' | 'compare' | 'resolve' | 'interact' | 'scan' | 'classify' | 'follow-path' | 'open';
    motionKind?: 'meaningful' | 'attention' | 'transitional' | 'decorative';
    reveal: string[];
    why: string;
    focus?: {visual: string; targets: string[]; duration?: number};
  }[];
  holds?: {at: number; end: number; why: string}[];
  textOnly?: {purpose: 'opening' | 'question' | 'emphasis' | 'breath'; reason: string};
  textExceptions?: {target: string; reason: string; kind: 'formula' | 'quotation' | 'terminology'}[];
}

export type Length = number | {fraction: number};

export interface Placement {
  x?: Length;
  y?: Length;
  width?: Length;
  height?: Length;
  anchor?: 'top-left' | 'center' | 'top-right' | 'bottom-left' | 'bottom-right';
  rightOf?: string;
  leftOf?: string;
  below?: string;
  above?: string;
  alignX?: string;
  alignY?: string;
  gap?: number;
}

export type PrimitiveKind =
  | 'object'
  | 'asset'
  | 'morph'
  | 'card'
  | 'badge'
  | 'text'
  | 'label'
  | 'marker'
  | 'shape'
  | 'path'
  | 'line'
  | 'arrow'
  | 'connector'
  | 'icon'
  | 'image'
  | 'svg'
  | 'group'
  | 'container'
  | 'mask';

export type TrackProperty =
  | 'x'
  | 'y'
  | 'width'
  | 'height'
  | 'scale'
  | 'opacity'
  | 'rotate'
  | 'draw'
  | 'radius'
  | 'value'
  | 'highlight';

export interface PrimitiveTrack {
  property: TrackProperty;
  at: number;
  duration?: number;
  to: number | {factRef: string};
  ease?: 'linear' | 'smooth';
}

export type CharacterPose =
  | 'neutral'
  | 'thinking'
  | 'choosing'
  | 'happy'
  | 'confused'
  | 'presenting'
  | 'warning';

export type ObjectStateKind = 'default' | 'open' | 'closed' | 'active' | 'warning' | 'expanded';

export interface Primitive {
  id: string;
  semanticId?: string;
  kind: PrimitiveKind;
  /** Semantic concrete object identifier or search query */
  objectKind?: string;
  /** Dynamic SVG / Raster asset ID resolved from Asset Registry */
  assetId?: string;
  /** Geometric path morphing properties for kind='morph' */
  fromPath?: string;
  toPath?: string;
  morphAt?: number;
  morphDuration?: number;
  objectState?: ObjectStateKind;
  screenMode?: 'data' | 'chart' | 'warning' | 'clean';
  framed?: boolean;
  pose?: CharacterPose;
  badge?: string;
  sublabel?: string;
  tone?: 'plain' | 'soft' | 'info' | 'note' | 'warning' | 'danger' | 'success' | 'quote' | 'data';
  at: number;
  end?: number;
  duration?: number;
  layout?: Placement;
  children?: Primitive[];
  flow?: 'row' | 'column' | 'wrap' | 'free';
  gap?: number;
  padding?: number;
  text?: string;
  role?: 'title' | 'section' | 'theory' | 'label' | 'value' | 'caption' | 'annotation';
  align?: 'left' | 'center' | 'right';
  factRef?: string;
  unit?: string;
  decimals?: number;
  attachesTo?: string;
  textPurpose?: 'section' | 'object' | 'data' | 'annotation' | 'conclusion' | 'keyword';
  shape?: 'rect' | 'circle' | 'ellipse' | 'polygon';
  points?: string;
  d?: string;
  viewBox?: [number, number, number, number];
  paths?: {d: string; fill?: string; stroke?: string; strokeWidth?: number}[];
  icon?: string;
  src?: string;
  alt?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  from?: string;
  to?: string;
  fromPort?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  toPort?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  via?: {x: Length; y: Length}[];
  relation?: 'sequence' | 'association' | 'hypothesis' | 'causal';
  binding?: {property: 'width' | 'height'; factRef: string; domain: [number, number]; range: [number, number]};
  enter?: 'fade' | 'draw' | 'pop' | 'slide-up' | 'slide-right' | 'none';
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
  generatedAssets?: GeneratedAssetMap;
  previous?: {visual: Visual; time: number; width: number; height: number};
  transition?: SyntheticTransition;
}

export type CustomVisuals = Record<string, ComponentType<FreeVisualProps>>;
