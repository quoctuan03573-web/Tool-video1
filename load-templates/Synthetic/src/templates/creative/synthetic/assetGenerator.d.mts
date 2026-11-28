export interface SafeSvgAstNode {
  tag: string;
  attrs: Record<string, string>;
  children: SafeSvgAstNode[];
  text?: string;
}

export interface SvgValidationResult {
  valid: boolean;
  issues: string[];
  viewBox: [number, number, number, number];
  elementCount: number;
  parts: string[];
}

export interface SvgSpecShape {
  tag: 'path' | 'rect' | 'circle' | 'ellipse' | 'line' | 'polygon' | 'text';
  d?: string;
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  cx?: number;
  cy?: number;
  r?: number;
  rx?: number;
  ry?: number;
  width?: number;
  height?: number;
  points?: string;
  text?: string;
  anchor?: 'start' | 'middle' | 'end';
  fontSize?: number;
  fontWeight?: number | string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  dash?: string;
  opacity?: number;
  transform?: string;
}

export interface SvgSpecLayer {
  part?: string;
  motion?: 'bob' | 'pulse' | 'spin' | 'swing' | 'flow' | 'level' | 'none';
  transform?: string;
  shapes: SvgSpecShape[];
}

export interface SvgSpec {
  id: string;
  name?: string;
  description?: string;
  viewBox?: [number, number, number, number];
  layers: SvgSpecLayer[];
}

export function validateSvgAsset(svgMarkup: string, options?: {maxBytes?: number; maxElements?: number}): SvgValidationResult;
export function parseSafeSvgNodes(svgMarkup: string): {
  viewBox: [number, number, number, number];
  parts: string[];
  nodes: SafeSvgAstNode[];
};
export function buildSvgFromSpec(spec: SvgSpec): {
  id: string;
  name: string;
  description: string;
  svg: string;
  viewBox: [number, number, number, number];
  parts: string[];
  nodes: SafeSvgAstNode[];
};

