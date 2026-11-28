import React from 'react';
import type {ChartScene, SyntheticTransition, SyntheticTransitionKind} from './types';
import type {Fact, GeneratedAssetMap} from './storyTypes';
import {SYNTHETIC_STYLE as S} from './design';
import {ease} from './dataMotion';
import {sceneLayout} from './sceneLayout';
import {solveNodes} from './freeLayout';
import {wrapText} from './typography';
import {ConcreteObject} from './objectCatalog';
import {interpolateSvgPath, resolveSilhouettePath} from './morphGeometry';

const clamp = (p: number) => Math.max(0, Math.min(1, p));

export interface SceneAnchor {
  id: string;
  semanticId: string;
  cx: number;
  cy: number;
  width: number;
  height: number;
  objectKind?: string;
  assetId?: string;
  label: string;
  color: string;
  factRef?: string;
  silhouettePath: string;
}

/**
 * Computes deterministic 1080x1920 bounding anchors for every interactive/free/chart object
 * in a scene so SceneTransitionStage can perform genuine Shared Element Flight,
 * Geometric Object Morphing, and Object<->Chart Component Migration.
 */
export function extractSceneAnchors(scene: ChartScene | undefined, facts: Fact[] = []): SceneAnchor[] {
  if (!scene) return [];
  const out: SceneAnchor[] = [];
  let layout;
  try {
    layout = sceneLayout(scene);
  } catch {
    return out;
  }

  scene.visuals.forEach((visual, vIdx) => {
    const box = layout.visuals[vIdx];
    if (!box) return;
    const headingOffset = visual.title ? wrapText(visual.title, box.width, 'section').height + 24 : 0;
    const innerTop = box.y + headingOffset;
    const innerHeight = Math.max(120, box.height - headingOffset);

    if (visual.type === 'composition' && visual.stage) {
      try {
        const slots = solveNodes(visual.stage.nodes, box.width, innerHeight, facts, visual.stage.flow ?? 'free', visual.stage.gap ?? 32);
        for (const slot of slots) {
          const n = slot.node;
          if (['connector', 'arrow', 'line'].includes(n.kind) && n.from) continue;
          const kindHint = n.assetId ?? n.objectKind ?? n.fromPath ?? n.kind;
          out.push({
            id: n.id,
            semanticId: n.semanticId ?? n.id,
            cx: box.x + slot.box.x + slot.box.width / 2,
            cy: innerTop + slot.box.y + slot.box.height / 2,
            width: slot.box.width,
            height: slot.box.height,
            objectKind: n.objectKind,
            assetId: n.assetId,
            label: n.text ?? n.id,
            color: n.stroke ?? S.teal,
            factRef: n.factRef,
            silhouettePath: resolveSilhouettePath(kindHint),
          });
        }
      } catch {
        /* ignore unsolvable edge case in anchor extraction */
      }
      return;
    }

    if (['scene-story', 'interaction', 'simulation'].includes(visual.type)) {
      const items = visual.items ?? [];
      const count = items.length;
      if (!count) return;
      const cols = count === 1 ? 1 : count <= 4 ? 2 : 3;
      const rows = Math.ceil(count / cols);
      const summaryReserve = visual.summary ? 108 : 16;
      const topPad = 44;
      const usableH = Math.max(260, innerHeight - summaryReserve - topPad);
      const cellW = box.width / cols;
      const cellH = usableH / rows;
      items.forEach((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const inRow = row === rows - 1 ? count - row * cols : cols;
        const rowOffset = ((cols - inRow) * cellW) / 2;
        const cx = box.x + (item.x !== undefined ? item.x : rowOffset + (col + 0.5) * cellW);
        const cy = innerTop + (item.y !== undefined ? item.y : topPad + (row + 0.5) * cellH);
        const kindHint = item.assetId ?? item.objectKind ?? item.label;
        out.push({
          id: item.id,
          semanticId: item.semanticId ?? item.id,
          cx,
          cy,
          width: Math.min(260, cellW - 24),
          height: Math.min(260, cellH - 24),
          objectKind: item.objectKind ?? item.label,
          assetId: item.assetId,
          label: item.label,
          color: item.color ?? S.colors[idx % S.colors.length],
          factRef: item.factRef,
          silhouettePath: resolveSilhouettePath(kindHint),
        });
      });
      return;
    }

    if (visual.type === 'table') {
      (visual.rows ?? []).forEach((row, rIdx) => {
        const totalRows = Math.max(2, (visual.rows?.length ?? 0) + 1);
        const rowH = innerHeight / totalRows;
        out.push({
          id: row.id,
          semanticId: (row as {semanticId?: string}).semanticId ?? row.id,
          cx: box.x + box.width * 0.45,
          cy: innerTop + (rIdx + 1.5) * rowH,
          width: box.width * 0.8,
          height: rowH * 0.8,
          objectKind: 'document',
          label: row.label,
          color: S.teal,
          factRef: row.cells.find(c => c.factRef)?.factRef,
          silhouettePath: resolveSilhouettePath('table'),
        });
      });
      return;
    }

    (visual.items ?? []).forEach((item, idx) => {
      const n = Math.max(1, visual.items.length);
      const slotCx =
        visual.type === 'bars' && visual.orientation === 'vertical'
          ? box.x + ((idx + 0.5) * box.width) / n
          : box.x + box.width * 0.5;
      const slotCy =
        visual.type === 'bars' && visual.orientation === 'vertical'
          ? innerTop + innerHeight * 0.52
          : innerTop + ((idx + 0.5) * innerHeight) / n;
      out.push({
        id: item.id,
        semanticId: item.semanticId ?? item.id,
        cx: slotCx,
        cy: slotCy,
        width: 220,
        height: 160,
        objectKind: item.objectKind ?? (visual.type === 'bars' ? 'chart-bar' : visual.type === 'number' ? 'kpi' : 'target'),
        assetId: item.assetId,
        label: item.label,
        color: item.color ?? S.colors[idx % S.colors.length],
        factRef: item.factRef,
        silhouettePath: resolveSilhouettePath(
          item.assetId ?? item.objectKind ?? (visual.type === 'bars' ? 'chart-bar' : visual.type === 'number' ? 'kpi' : 'node'),
        ),
      });
    });
  });

  return out;
}

export function peelPolygon(direction: 'top-right' | 'bottom-left', progress: number): string {
  const p = clamp(progress);
  const threshold = direction === 'top-right' ? 100 - 200 * p : -100 + 200 * p;
  const input = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ];
  const out: number[][] = [];
  const side = (a: number[]) => (direction === 'top-right' ? threshold - a[0] + a[1] : a[0] - a[1] - threshold);
  for (let i = 0; i < input.length; i++) {
    const a = input[i];
    const b = input[(i + 1) % input.length];
    const sa = side(a);
    const sb = side(b);
    if (sa >= 0) out.push(a);
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return `polygon(${(out.length ? out : [[0, 0], [0, 0], [0, 0]]).map(([x, y]) => `${x}% ${y}%`).join(',')})`;
}

export function resolveSceneTransition(
  previousScene: ChartScene | undefined,
  currentScene: ChartScene,
  sceneIndex: number,
): SyntheticTransition | undefined {
  if (!previousScene || sceneIndex <= 0) return undefined;
  if (currentScene.transition) {
    return {
      duration: 0.62,
      direction: 'left',
      ...currentScene.transition,
    };
  }
  const hasCarry = currentScene.visuals.some(
    v => v.carryFrom && previousScene.visuals.some(p => p.id === v.carryFrom),
  );
  const prevTypes = previousScene.visuals.map(v => v.type);
  const currTypes = currentScene.visuals.map(v => v.type);
  const isObjectType = (t: string) => ['scene-story', 'interaction', 'simulation', 'composition', 'artwork'].includes(t);
  const isChartType = (t: string) => ['bars', 'line', 'donut', 'table', 'number', 'grouping', 'process', 'model'].includes(t);

  if (prevTypes.some(isChartType) && currTypes.some(isObjectType)) {
    return {kind: 'chart-to-object', duration: 0.62, reason: 'Chuyển từ bảng/biểu đồ sang mô phỏng vật thể trực quan'};
  }
  if (prevTypes.some(isObjectType) && currTypes.some(isChartType)) {
    return {kind: 'object-to-chart', duration: 0.62, reason: 'Tổ chức các vật thể minh họa thành cấu trúc biểu đồ/bảng số liệu'};
  }
  if (hasCarry) {
    return {kind: 'shared-element', duration: 0.62, reason: 'Duy trì và biến đổi đối tượng chung giữa hai phân cảnh'};
  }
  const fallbackCycle: SyntheticTransitionKind[] = [
    'paper-slide',
    'camera-pan',
    'page-turn',
    'iris-reveal',
    'page-peel',
    'continuous-canvas',
    'directional-wipe',
  ];
  return {
    kind: fallbackCycle[sceneIndex % fallbackCycle.length],
    duration: 0.62,
    direction: sceneIndex % 2 === 0 ? 'left' : 'up',
    reason: 'Chuyển cảnh liên tục trên nền giấy ấm',
  };
}

export function computeTransitionParallax(transition: SyntheticTransition | undefined, time: number) {
  if (!transition) return {x: 0, y: 0};
  const dur = transition.duration ?? 0.62;
  if (time >= dur) return {x: 0, y: 0};
  const p = ease(clamp(time / dur));
  if (transition.kind === 'camera-pan' || transition.kind === 'continuous-canvas') {
    const dir = transition.direction ?? 'left';
    const dx = dir === 'left' ? -180 * (1 - p) : dir === 'right' ? 180 * (1 - p) : 0;
    const dy = dir === 'up' ? -180 * (1 - p) : dir === 'down' ? 180 * (1 - p) : 0;
    return {x: dx, y: dy};
  }
  return {x: 0, y: 0};
}

function matchAnchorPairs(
  fromAnchors: SceneAnchor[],
  toAnchors: SceneAnchor[],
  sharedIds: string[] = [],
  allowPositionalFallback = false,
): {from: SceneAnchor; to: SceneAnchor}[] {
  const pairs: {from: SceneAnchor; to: SceneAnchor}[] = [];
  const usedTo = new Set<string>();
  const explicitSet = new Set(sharedIds);

  // 1. Exact semanticId match or explicit sharedIds match
  for (const fa of fromAnchors) {
    const match = toAnchors.find(
      ta =>
        !usedTo.has(ta.id) &&
        (fa.semanticId === ta.semanticId || (explicitSet.has(fa.id) && explicitSet.has(ta.id))),
    );
    if (match) {
      pairs.push({from: fa, to: match});
      usedTo.add(match.id);
    }
  }
  // 2. FactRef match
  for (const fa of fromAnchors) {
    if (!fa.factRef || pairs.some(p => p.from.id === fa.id)) continue;
    const match = toAnchors.find(ta => !usedTo.has(ta.id) && ta.factRef === fa.factRef);
    if (match) {
      pairs.push({from: fa, to: match});
      usedTo.add(match.id);
    }
  }
  // 3. Positional migration pairs for object-to-chart / chart-to-object / table-to-kpi / object-morph
  if (allowPositionalFallback && !pairs.length && fromAnchors.length && toAnchors.length) {
    const n = Math.min(4, fromAnchors.length, toAnchors.length);
    for (let i = 0; i < n; i++) {
      pairs.push({from: fromAnchors[i], to: toAnchors[i]});
    }
  }
  return pairs;
}

export const SceneTransitionStage: React.FC<{
  transition?: SyntheticTransition;
  time: number;
  outgoing?: React.ReactNode;
  incoming: React.ReactNode;
  outgoingScene?: ChartScene;
  incomingScene?: ChartScene;
  facts?: Fact[];
  generatedAssets?: GeneratedAssetMap;
}> = ({transition, time, outgoing, incoming, outgoingScene, incomingScene, facts = [], generatedAssets}) => {
  const dur = transition?.duration ?? 0.62;
  const active = Boolean(transition && outgoing && time < dur);
  if (!active || !transition) {
    return <div style={{position: 'absolute', inset: 0}}>{incoming}</div>;
  }

  const rawP = clamp(time / dur);
  const p = ease(rawP);
  const kind = transition.kind;
  const dir = transition.direction ?? 'left';

  if (kind === 'shared-element') {
    const fromAnchors = extractSceneAnchors(outgoingScene, facts);
    const toAnchors = extractSceneAnchors(incomingScene, facts);
    const flights = matchAnchorPairs(fromAnchors, toAnchors, transition.sharedIds ?? [], false);
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          data-shared-flight-count={flights.length}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: Math.max(0, 1 - p * 2.1),
            transform: `translateY(${-12 * p}px) scale(${1 - 0.03 * p})`,
            transformOrigin: '50% 48%',
            pointerEvents: 'none',
          }}
        >
          {outgoing}
        </div>
        <div
          data-transition-incoming="true"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: Math.max(0, Math.min(1, (p - 0.42) / 0.58)),
            transform: `translateY(${12 * (1 - p)}px)`,
          }}
        >
          {incoming}
        </div>
        {flights.length > 0 && (
          <div data-shared-flight="true" style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
            {flights.map(({from, to}) => {
              const cx = from.cx + (to.cx - from.cx) * p;
              const cy = from.cy + (to.cy - from.cy) * p - Math.sin(p * Math.PI) * 28;
              const size = (from.width + (to.width - from.width) * p) * 0.55;
              const visOpacity = rawP < 0.9 ? 1 : Math.max(0, 1 - (rawP - 0.9) * 10);
              return (
                <div
                  key={`flight-${from.id}-${to.id}`}
                  style={{
                    position: 'absolute',
                    left: cx - size / 2,
                    top: cy - size / 2,
                    width: size,
                    height: size,
                    opacity: visOpacity,
                  }}
                >
                  <ConcreteObject
                    kind={p < 0.5 ? from.objectKind : to.objectKind ?? from.objectKind}
                    assetId={p < 0.5 ? from.assetId : to.assetId ?? from.assetId}
                    query={from.label}
                    width={size}
                    height={size}
                    color={from.color}
                    highlight={Math.sin(p * Math.PI) * 0.9}
                    generatedAssets={generatedAssets}
                    time={time}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (kind === 'object-morph') {
    const fromAnchors = extractSceneAnchors(outgoingScene, facts);
    const toAnchors = extractSceneAnchors(incomingScene, facts);
    const pairs = matchAnchorPairs(fromAnchors, toAnchors, transition.sharedIds ?? [], true);
    const primary = pairs[0];
    const hasGeometric = Boolean(primary?.from.silhouettePath && primary?.to.silhouettePath);
    const modeLabel = hasGeometric ? 'geometric-path' : 'staged-fallback';
    const morphPath = hasGeometric
      ? interpolateSvgPath(primary.from.silhouettePath, primary.to.silhouettePath, p)
      : '';
    const cx = primary ? primary.from.cx + (primary.to.cx - primary.from.cx) * p : 540;
    const cy = primary ? primary.from.cy + (primary.to.cy - primary.from.cy) * p : 760;
    const size = primary ? 160 + Math.sin(p * Math.PI) * 24 : 160;
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          data-transition-morph-mode={modeLabel}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: hasGeometric ? Math.max(0, 1 - p * 1.4) : 1 - p,
            transform: `scale(${1 + 0.08 * p})`,
            transformOrigin: `${cx}px ${cy}px`,
            pointerEvents: 'none',
          }}
        >
          {outgoing}
        </div>
        <div
          data-transition-incoming="true"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: hasGeometric ? Math.max(0, Math.min(1, (p - 0.35) / 0.65)) : p,
            transform: `scale(${0.92 + 0.08 * p})`,
            transformOrigin: `${cx}px ${cy}px`,
          }}
        >
          {incoming}
        </div>
        {hasGeometric && (
          <svg
            data-object-morph="true"
            width={1080}
            height={1920}
            style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
          >
            <g transform={`translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 180})`}>
              <path
                d={morphPath}
                fill="#F3D99B"
                fillOpacity={0.9 * Math.sin(p * Math.PI)}
                stroke={S.ink}
                strokeWidth={3.2}
                strokeLinejoin="round"
                opacity={Math.sin(p * Math.PI) * 0.95}
              />
            </g>
          </svg>
        )}
      </div>
    );
  }

  if (kind === 'object-to-chart' || kind === 'chart-to-object' || kind === 'table-to-kpi') {
    const fromAnchors = extractSceneAnchors(outgoingScene, facts);
    const toAnchors = extractSceneAnchors(incomingScene, facts);
    const pairs = matchAnchorPairs(fromAnchors, toAnchors, transition.sharedIds ?? [], true);
    const outScale = kind === 'chart-to-object' ? 1 - 0.14 * p : 1 + 0.1 * p;
    const inScale = kind === 'chart-to-object' ? 0.88 + 0.12 * p : 0.92 + 0.08 * p;
    const shiftY = kind === 'chart-to-object' ? -32 : 32;
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          data-component-migration={pairs.length}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: Math.max(0, 1 - p * 2.1),
            transform: `translateY(${shiftY * p}px) scale(${outScale})`,
            transformOrigin: '50% 48%',
            pointerEvents: 'none',
          }}
        >
          {outgoing}
        </div>
        <div
          data-transition-incoming="true"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: Math.max(0, Math.min(1, (p - 0.42) / 0.58)),
            transform: `translateY(${-shiftY * (1 - p)}px) scale(${inScale})`,
            transformOrigin: '50% 48%',
          }}
        >
          {incoming}
        </div>
        {pairs.length > 0 && (
          <svg
            data-component-migration={pairs.length}
            width={1080}
            height={1920}
            style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
          >
            {pairs.map(({from, to}, i) => {
              const mx = (from.cx + to.cx) / 2;
              const my = (from.cy + to.cy) / 2 - 48;
              const bx = (1 - p) * (1 - p) * from.cx + 2 * (1 - p) * p * mx + p * p * to.cx;
              const by = (1 - p) * (1 - p) * from.cy + 2 * (1 - p) * p * my + p * p * to.cy;
              const arcAlpha = Math.sin(p * Math.PI) * 0.88;
              return (
                <g key={`mig-${i}`} opacity={arcAlpha}>
                  <path
                    d={`M ${from.cx} ${from.cy} Q ${mx} ${my} ${to.cx} ${to.cy}`}
                    fill="none"
                    stroke={from.color}
                    strokeWidth={4}
                    strokeDasharray="10 8"
                  />
                  <circle cx={bx} cy={by} r={14} fill="#F3D99B" stroke={from.color} strokeWidth={3.5} />
                </g>
              );
            })}
          </svg>
        )}
      </div>
    );
  }

  if (kind === 'camera-zoom') {
    const anchors = extractSceneAnchors(outgoingScene, facts);
    const focus = anchors.find(a => a.id === transition.focusId || a.semanticId === transition.focusId) ?? anchors[0];
    const originX = focus ? focus.cx : 540;
    const originY = focus ? focus.cy : 780;
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: Math.max(0, 1 - p * 1.15),
            transform: `scale(${1 + 0.42 * p})`,
            transformOrigin: `${originX}px ${originY}px`,
            pointerEvents: 'none',
          }}
        >
          {outgoing}
        </div>
        <div
          data-transition-incoming="true"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: Math.min(1, p * 1.1),
            transform: `scale(${0.82 + 0.18 * p})`,
            transformOrigin: '50% 48%',
          }}
        >
          {incoming}
        </div>
      </div>
    );
  }

  if (kind === 'camera-pan' || kind === 'continuous-canvas') {
    const spanX = dir === 'left' ? 1080 : dir === 'right' ? -1080 : 0;
    const spanY = dir === 'up' ? 1420 : dir === 'down' ? -1420 : 0;
    const zoom = 1 - Math.sin(p * Math.PI) * 0.045;
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translate(${-spanX * p}px, ${-spanY * p}px) scale(${zoom})`,
            opacity: 1 - p * 0.15,
            pointerEvents: 'none',
          }}
        >
          {outgoing}
        </div>
        <div
          data-transition-incoming="true"
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translate(${spanX * (1 - p)}px, ${spanY * (1 - p)}px) scale(${zoom})`,
          }}
        >
          {incoming}
        </div>
      </div>
    );
  }

  if (kind === 'paper-slide') {
    const tx = dir === 'left' ? 100 * (1 - p) : dir === 'right' ? -100 * (1 - p) : 0;
    const ty = dir === 'up' ? 100 * (1 - p) : dir === 'down' ? -100 * (1 - p) : 0;
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translate(${-tx * 0.28}%, ${-ty * 0.28}%) scale(${1 - 0.04 * p})`,
            opacity: 1 - 0.35 * p,
            pointerEvents: 'none',
          }}
        >
          {outgoing}
        </div>
        <div
          data-transition-incoming="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: S.paper,
            transform: `translate(${tx}%, ${ty}%)`,
            boxShadow: '-18px 0 44px rgba(34, 49, 43, 0.18)',
          }}
        >
          {incoming}
        </div>
      </div>
    );
  }

  if (kind === 'page-turn') {
    const isRight = dir === 'right';
    return (
      <div style={{position: 'absolute', inset: 0, perspective: 2200, overflow: 'hidden'}}>
        <div data-transition-incoming="true" style={{position: 'absolute', inset: 0}}>
          {incoming}
        </div>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: S.paper,
            transformOrigin: isRight ? 'right center' : 'left center',
            transform: `rotateY(${(isRight ? 1 : -1) * 102 * p}deg)`,
            backfaceVisibility: 'hidden',
            boxShadow: `${isRight ? -20 : 20}px 0 48px rgba(34, 49, 43, ${Math.sin(p * Math.PI) * 0.22})`,
            pointerEvents: 'none',
          }}
        >
          {outgoing}
        </div>
      </div>
    );
  }

  if (kind === 'page-roll') {
    const band = 96;
    const edge = 1920 * (1 - p) - band / 2;
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
        <div data-transition-incoming="true" style={{position: 'absolute', inset: 0}}>
          {incoming}
        </div>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: S.paper,
            clipPath: `inset(0 0 ${100 * p}% 0)`,
            pointerEvents: 'none',
          }}
        >
          {outgoing}
        </div>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: edge,
            width: '100%',
            height: band,
            borderRadius: '50% / 14%',
            background: `linear-gradient(to bottom, ${S.paper}, #DFD5BE 28%, ${S.paperLight} 56%, #CFC2A6)`,
            boxShadow: '0 10px 24px rgba(34, 49, 43, 0.16)',
            pointerEvents: 'none',
          }}
        />
      </div>
    );
  }

  if (kind === 'page-peel') {
    const corner = dir === 'right' ? 'bottom-left' : 'top-right';
    const t = corner === 'top-right' ? 100 - 200 * p : -100 + 200 * p;
    const endpoints =
      t >= 0
        ? [
            [t, 0],
            [100, 100 - t],
          ]
        : [
            [0, -t],
            [100 + t, 100],
          ];
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
        <div data-transition-incoming="true" style={{position: 'absolute', inset: 0}}>
          {incoming}
        </div>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: S.paper,
            clipPath: peelPolygon(corner, p),
            pointerEvents: 'none',
          }}
        >
          {outgoing}
        </div>
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
          <line
            x1={endpoints[0][0] * 10.8}
            y1={endpoints[0][1] * 19.2}
            x2={endpoints[1][0] * 10.8}
            y2={endpoints[1][1] * 19.2}
            stroke="#D5C7A9"
            strokeWidth={12}
          />
        </svg>
      </div>
    );
  }

  if (kind === 'mask-reveal' || kind === 'iris-reveal') {
    const radiusPct = 8 + 108 * p;
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 1 - p * 0.45,
            transform: `scale(${1 - 0.03 * p})`,
            pointerEvents: 'none',
          }}
        >
          {outgoing}
        </div>
        <div
          data-transition-incoming="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: S.paper,
            clipPath: `circle(${radiusPct}% at 50% 48%)`,
          }}
        >
          {incoming}
        </div>
      </div>
    );
  }

  if (kind === 'directional-wipe') {
    const clip =
      dir === 'right'
        ? `inset(0 0 0 ${100 * (1 - p)}%)`
        : dir === 'up'
          ? `inset(${100 * (1 - p)}% 0 0 0)`
          : dir === 'down'
            ? `inset(0 0 ${100 * (1 - p)}% 0)`
            : `inset(0 ${100 * (1 - p)}% 0 0)`;
    return (
      <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
        <div
          data-transition-outgoing="true"
          data-transition-kind={kind}
          style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
        >
          {outgoing}
        </div>
        <div
          data-transition-incoming="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: S.paper,
            clipPath: clip,
          }}
        >
          {incoming}
        </div>
      </div>
    );
  }

  // 'layered-dissolve'
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
      <div
        data-transition-outgoing="true"
        data-transition-kind={kind}
        style={{
          position: 'absolute',
          inset: 0,
          opacity: Math.max(0, 1 - p * 1.15),
          transform: `scale(${1 - 0.035 * p})`,
          transformOrigin: '50% 48%',
          pointerEvents: 'none',
        }}
      >
        {outgoing}
      </div>
      <div
        data-transition-incoming="true"
        style={{
          position: 'absolute',
          inset: 0,
          opacity: p,
        }}
      >
        {incoming}
      </div>
    </div>
  );
};
