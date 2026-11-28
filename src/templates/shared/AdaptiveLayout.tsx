/**
 * Lightweight shared adaptive layout utilities for vertical (1080x1920) and
 * multi-aspect continuous-canvas videos.
 *
 * Design principles:
 * - No heavy constraint solver or new layout engine; pure deterministic math.
 * - Dynamically expands primary visual space into unused vertical regions.
 * - Reclaims supporting/footer space smoothly when not needed.
 * - Strictly protects title and subtitle safe areas.
 * - Preserves uniform 1:1 SVG aspect ratio (never uses preserveAspectRatio="none").
 * - Backward-compatible with templates that explicitly choose fixed regions.
 */

export interface LayoutRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type AdaptiveLayoutMode = 'adaptive' | 'fixed';

export interface AdaptiveLayoutInput {
  canvasWidth?: number;
  canvasHeight?: number;
  horizontalMargin?: number;
  hasTitle?: boolean;
  titleBottomY?: number;
  topSafeMargin?: number;
  subtitleTopY?: number;
  bottomSafeMargin?: number;
  hasSupportingContent?: boolean;
  supportingHeight?: number;
  sectionGap?: number;
  mode?: AdaptiveLayoutMode;
  fixedHeight?: number;
  legacyBaselineHeight?: number;
}

export interface AdaptiveLayoutPlan {
  mode: AdaptiveLayoutMode;
  canvas: {width: number; height: number};
  contentRegion: LayoutRect;
  primaryRegion: LayoutRect;
  supportingRegion: LayoutRect | null;
  subtitleSafeTopY: number;
  reclaimedHeightPx: number;
  utilizationRatio: number;
  viewBox: string;
  preserveAspectRatio: 'xMidYMid meet';
}

export const DEFAULT_VERTICAL_CANVAS = {
  width: 1080,
  height: 1920,
  horizontalMargin: 64,
  titleBottomY: 224,
  topSafeMargin: 96,
  subtitleTopY: 1524,
  bottomSafeMargin: 120,
  sectionGap: 24,
  legacyBaselineHeight: 820,
} as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothEaseInOut = (t: number) => {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

/**
 * Compute adaptive content, primary visual, and optional supporting regions
 * inside the active canvas while strictly protecting title and subtitle safe areas.
 */
export function computeAdaptiveContentRegion(input: AdaptiveLayoutInput = {}): AdaptiveLayoutPlan {
  const canvasWidth = input.canvasWidth ?? DEFAULT_VERTICAL_CANVAS.width;
  const canvasHeight = input.canvasHeight ?? DEFAULT_VERTICAL_CANVAS.height;
  const horizontalMargin = input.horizontalMargin ?? DEFAULT_VERTICAL_CANVAS.horizontalMargin;
  const hasTitle = input.hasTitle ?? true;
  const topSafeMargin = input.topSafeMargin ?? DEFAULT_VERTICAL_CANVAS.topSafeMargin;
  const titleBottomY = hasTitle
    ? (input.titleBottomY ?? DEFAULT_VERTICAL_CANVAS.titleBottomY)
    : topSafeMargin;
  const subtitleSafeTopY = input.subtitleTopY ?? DEFAULT_VERTICAL_CANVAS.subtitleTopY;
  const sectionGap = input.sectionGap ?? DEFAULT_VERTICAL_CANVAS.sectionGap;
  const mode: AdaptiveLayoutMode = input.mode ?? 'adaptive';
  const legacyBaselineHeight = input.legacyBaselineHeight ?? DEFAULT_VERTICAL_CANVAS.legacyBaselineHeight;

  const contentWidth = Math.max(240, canvasWidth - horizontalMargin * 2);
  const availableHeight = Math.max(240, subtitleSafeTopY - titleBottomY);

  const hasSupporting = Boolean(input.hasSupportingContent && (input.supportingHeight ?? 0) > 0);
  const supportingHeight = hasSupporting
    ? Math.min(Math.round(availableHeight * 0.34), Math.max(0, Math.round(input.supportingHeight ?? 0)))
    : 0;

  let contentHeight = availableHeight;
  let contentY = titleBottomY;

  if (mode === 'fixed' && input.fixedHeight && input.fixedHeight > 0) {
    contentHeight = Math.min(availableHeight, input.fixedHeight);
    contentY = titleBottomY + Math.round((availableHeight - contentHeight) * 0.5);
  }

  const contentRegion: LayoutRect = {
    x: horizontalMargin,
    y: contentY,
    width: contentWidth,
    height: contentHeight,
  };

  const primaryHeight = hasSupporting
    ? Math.max(200, contentHeight - supportingHeight - sectionGap)
    : contentHeight;

  const primaryRegion: LayoutRect = {
    x: contentRegion.x,
    y: contentRegion.y,
    width: contentRegion.width,
    height: primaryHeight,
  };

  const supportingRegion: LayoutRect | null = hasSupporting
    ? {
        x: contentRegion.x,
        y: primaryRegion.y + primaryRegion.height + sectionGap,
        width: contentRegion.width,
        height: supportingHeight,
      }
    : null;

  const reclaimedHeightPx = Math.max(0, primaryRegion.height - legacyBaselineHeight);
  const utilizationRatio = Number((primaryRegion.height / availableHeight).toFixed(4));

  return {
    mode,
    canvas: {width: canvasWidth, height: canvasHeight},
    contentRegion,
    primaryRegion,
    supportingRegion,
    subtitleSafeTopY,
    reclaimedHeightPx,
    utilizationRatio,
    viewBox: `0 0 ${Math.round(contentRegion.width)} ${Math.round(contentRegion.height)}`,
    preserveAspectRatio: 'xMidYMid meet',
  };
}

/**
 * Smoothly interpolate between two layout rectangles (e.g., when supporting
 * annotations enter/exit and the primary visual expands or contracts).
 */
export function interpolateLayoutRegion(from: LayoutRect, to: LayoutRect, progress: number): LayoutRect {
  const t = smoothEaseInOut(progress);
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    width: from.width + (to.width - from.width) * t,
    height: from.height + (to.height - from.height) * t,
  };
}

/**
 * Build uniform-aspect SVG attributes matching an adaptive content region.
 * Never stretches geometry (preserveAspectRatio is strictly "xMidYMid meet").
 */
export function buildAdaptiveSvgProps(region: LayoutRect) {
  return {
    width: '100%',
    height: '100%',
    viewBox: `0 0 ${Math.round(region.width)} ${Math.round(region.height)}`,
    preserveAspectRatio: 'xMidYMid meet' as const,
  };
}

