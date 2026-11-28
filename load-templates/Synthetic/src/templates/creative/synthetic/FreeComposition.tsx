import React, {useId} from 'react';
import {Img, staticFile} from 'remotion';
import {icons, type LucideIcon} from 'lucide-react';
import {ease, focusAmount} from './dataMotion';
import {progress} from './timing.mjs';
import {SYNTHETIC_STYLE as S, selectSyntheticSurface} from './design';
import {TextBlock} from './typography';
import {ConcreteObject} from './objectCatalog';
import {interpolateSvgPath, resolveSilhouettePath} from './morphGeometry';
import {
  length,
  primitiveState,
  primitiveText,
  solveNodes,
  transformedBox,
  identity,
  type Matrix,
  type Box,
  type Slot,
} from './freeLayout';
import type {Fact, FreeVisualProps, GeneratedAssetMap, ObjectStateKind, Primitive} from './storyTypes';

interface LiveSlot {
  node: Primitive;
  state: ReturnType<typeof primitiveState> & {
    objectState?: ObjectStateKind;
    overrideOverlapWith?: string[];
    overrideOverlapReason?: string;
    morphMode?: string;
  };
  box: Box;
  global: Box;
  children: LiveSlot[];
  effectiveOpacity: number;
}

function applyInteractionsToSlot(
  baseSlots: {id: string; state: ReturnType<typeof primitiveState>}[],
  slot: Slot,
  state: ReturnType<typeof primitiveState>,
  visual: FreeVisualProps['visual'],
  time: number,
): LiveSlot['state'] {
  let {x, y, scale, opacity, highlight} = state;
  let objectState = slot.node.objectState;
  const extraOverlapWith = [...(slot.node.overlapWith ?? [])];
  let extraOverlapReason = slot.node.overlapReason ?? '';
  let morphMode: string | undefined = slot.node.kind === 'morph' ? 'geometric-morph' : undefined;

  for (const act of visual.interactions ?? []) {
    if (time < act.at) continue;
    const rawP = progress(time, act.at, act.duration ?? 0.55);
    const p = ease(rawP);
    const isSource = act.from === slot.node.id;
    const isTarget = act.to === slot.node.id;
    const isListed = act.targets?.includes(slot.node.id);
    if (act.kind === 'pick-up' && (isSource || isListed)) {
      y -= 24 * p;
      scale *= 1 + 0.08 * p;
      highlight = Math.min(1, highlight + 0.4 * p);
    }
    if (act.kind === 'drop' && (isSource || isListed)) {
      const bounce = rawP < 0.7 ? (1 - rawP / 0.7) * -22 : Math.sin(((rawP - 0.7) / 0.3) * Math.PI) * -6;
      y += bounce;
    }
    if (act.kind === 'move-into' && isSource && act.to) {
      const dest = baseSlots.find(s => s.id === act.to);
      if (dest) {
        x = state.x + (dest.state.x - state.x) * p;
        y = state.y + (dest.state.y - state.y) * p - Math.sin(p * Math.PI) * 38;
        scale *= p < 0.45 ? 1 : 1 - 0.52 * ((p - 0.45) / 0.55);
        opacity *= p > 0.85 ? Math.max(0.15, 1 - (p - 0.85) * 5.4) : 1;
        if (p > 0.08) {
          extraOverlapWith.push(act.to);
          extraOverlapReason = 'move-into-containment';
        }
      }
    }
    if (act.kind === 'move-into' && isTarget) {
      const absorb = rawP > 0.5 ? Math.sin(((rawP - 0.5) / 0.5) * Math.PI) * 0.08 : 0;
      scale *= 1 + absorb;
      highlight = Math.min(1, highlight + p * 0.75);
    }
    if (act.kind === 'open' && (isSource || isListed)) {
      objectState = 'open';
      highlight = Math.min(1, highlight + 0.6 * p);
    }
    if (act.kind === 'close' && (isSource || isListed)) {
      objectState = 'closed';
    }
    if ((act.kind === 'highlight' || act.kind === 'pulse-highlight') && (isSource || isListed)) {
      highlight = Math.min(1, highlight + Math.sin(p * Math.PI) * 0.85 + (p >= 1 ? 0.5 : 0));
    }
    if (act.kind === 'transform-into' && (isSource || isListed)) {
      morphMode = act.morphMode ?? 'geometric-morph';
      highlight = Math.min(1, highlight + Math.sin(p * Math.PI));
    }
  }
  return {
    ...state,
    x,
    y,
    scale,
    opacity,
    highlight,
    objectState,
    overrideOverlapWith: extraOverlapWith.length ? extraOverlapWith : undefined,
    overrideOverlapReason: extraOverlapReason || undefined,
    morphMode,
  };
}

function liveTree(
  slots: Slot[],
  time: number,
  facts: Fact[],
  visual: FreeVisualProps['visual'],
  parent: Matrix = identity,
  parentVisible = true,
  parentOpacity = 1,
): LiveSlot[] {
  const preStates = slots.map(slot => ({
    id: slot.node.id,
    state: primitiveState(slot.node, slot.box, time, facts),
  }));
  return slots.map((slot, index) => {
    const rawState = preStates[index].state;
    if (slot.node.attachesTo) {
      const owner = slots.find(entry => entry.node.id === slot.node.attachesTo);
      if (owner) {
        const target = primitiveState(owner.node, owner.box, time, facts);
        rawState.x += target.x - owner.box.x;
        rawState.y += target.y - owner.box.y;
        rawState.visible = rawState.visible && target.visible;
      }
    }
    if (!slot.node.children?.length) {
      rawState.opacity *= focusAmount(visual, time, slot.node.attachesTo ?? slot.node.id);
    }
    const state = applyInteractionsToSlot(preStates, slot, rawState, visual, time);
    const box = {x: state.x, y: state.y, width: state.width, height: state.height};
    state.visible = state.visible && parentVisible;
    const transformed = transformedBox(parent, box, state.scale, state.rotate);
    const global = transformed.box;
    const effectiveOpacity = state.opacity * parentOpacity;
    const pad = slot.node.padding ?? 16;
    const resized = slot.node.children?.length
      ? solveNodes(
          slot.node.children,
          Math.max(1, state.width - 2 * pad),
          Math.max(1, state.height - 2 * pad),
          facts,
          slot.node.flow ?? 'free',
          slot.node.gap ?? 32,
        ).map(child => ({...child, box: {...child.box, x: child.box.x + pad, y: child.box.y + pad}}))
      : [];
    return {
      node: slot.node,
      state,
      box,
      global,
      effectiveOpacity,
      children: liveTree(resized, time, facts, visual, transformed.matrix, state.visible, effectiveOpacity),
    };
  });
}

const flatten = (slots: LiveSlot[]): LiveSlot[] => slots.flatMap(slot => [slot, ...flatten(slot.children)]);
const port = (b: Box, side: Primitive['fromPort']) => ({
  x: b.x + (side === 'left' ? 0 : side === 'right' ? b.width : b.width / 2),
  y: b.y + (side === 'top' ? 0 : side === 'bottom' ? b.height : b.height / 2),
});
type Point = {x: number; y: number};

function segmentHits(a: Point, b: Point, r: Box) {
  let lo = 0;
  let hi = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [p, q] of [
    [-dx, a.x - r.x],
    [dx, r.x + r.width - a.x],
    [-dy, a.y - r.y],
    [dy, r.y + r.height - a.y],
  ]) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) lo = Math.max(lo, t);
      else hi = Math.min(hi, t);
      if (lo > hi) return false;
    }
  }
  return true;
}

function route(from: LiveSlot, to: LiveSlot, node: Primitive, all: LiveSlot[], width: number, height: number) {
  const vertical = Math.abs(from.global.y - to.global.y) > Math.abs(from.global.x - to.global.x);
  const a = port(
    from.global,
    node.fromPort ?? (vertical ? (to.global.y > from.global.y ? 'bottom' : 'top') : to.global.x > from.global.x ? 'right' : 'left'),
  );
  const b = port(
    to.global,
    node.toPort ?? (vertical ? (to.global.y > from.global.y ? 'top' : 'bottom') : to.global.x > from.global.x ? 'left' : 'right'),
  );
  const middle = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
  const options = node.via?.length
    ? [[a, ...node.via.map(p => ({x: length(p.x, width, 0), y: length(p.y, height, 0)})), b]]
    : [
        [a, b],
        [a, {x: middle.x, y: a.y}, {x: middle.x, y: b.y}, b],
        [a, {x: a.x, y: middle.y}, {x: b.x, y: middle.y}, b],
        [a, {x: 16, y: a.y}, {x: 16, y: b.y}, b],
        [a, {x: width - 16, y: a.y}, {x: width - 16, y: b.y}, b],
      ];
  const endpointContent = new Set([...flatten([from]), ...flatten([to])].map(s => s.node.id));
  const obstacles = all.filter(
    s =>
      !endpointContent.has(s.node.id) &&
      s.state.visible &&
      s.effectiveOpacity > 0.02 &&
      !['group', 'container', 'mask', 'connector', 'arrow', 'line'].includes(s.node.kind),
  );
  const found = options.find(
    points =>
      points.every(p => p.x >= 0 && p.y >= 0 && p.x <= width && p.y <= height) &&
      points.slice(1).every((p, i) => obstacles.every(o => !segmentHits(points[i], p, o.global))),
  );
  if (!found) throw Error('FREE_CONNECTOR_ROUTE ' + node.id + ': change ports, waypoints or visual composition.');
  return found;
}

const NodeView: React.FC<{
  slot: LiveSlot;
  facts: Fact[];
  time: number;
  generatedAssets?: GeneratedAssetMap;
}> = ({slot, facts, time, generatedAssets}) => {
  const {node, state} = slot;
  const arrowId = 'primitive-arrow-' + useId().replace(/:/g, '');
  if (!state.visible) return null;
  if (['connector', 'arrow', 'line'].includes(node.kind) && node.from) return null;
  const w = state.width;
  const h = state.height;
  const color = node.stroke ?? S.ink;
  const fill = node.fill ?? 'none';
  const graphic = !['text', 'label', 'group', 'container', 'mask'].includes(node.kind);
  const Icon = node.icon ? (icons as Record<string, LucideIcon>)[node.icon] : undefined;
  if (node.kind === 'icon' && !Icon)
    throw Error('ICON_NOT_FOUND ' + node.icon + '. Supply an installed icon or your own SVG paths.');
  const viewBox = node.viewBox?.join(' ') ?? `0 0 ${w} ${h}`;
  const surface = selectSyntheticSurface(node.tone ?? 'plain', node.id);

  return (
    <div
      data-object={node.id}
      data-semantic-id={node.semanticId ?? node.id}
      data-primitive={node.kind}
      data-fact-ref={node.factRef}
      data-graphic={graphic ? 'true' : undefined}
      data-overlap-with={state.overrideOverlapWith?.join(' ')}
      data-overlap-reason={state.overrideOverlapReason}
      data-transform-mode={state.morphMode}
      style={{
        position: 'absolute',
        left: state.x,
        top: state.y,
        width: w,
        height: h,
        opacity: state.opacity,
        transform: `rotate(${state.rotate}deg) scale(${state.scale * (1 + state.highlight * 0.04)})`,
        transformOrigin: 'center',
        background:
          node.kind === 'card' || node.kind === 'badge'
            ? node.fill ?? (state.highlight > 0.2 ? '#FBF0D4' : surface.background)
            : ['container', 'group', 'mask'].includes(node.kind)
              ? node.fill
              : undefined,
        border:
          node.kind === 'card' || node.kind === 'badge'
            ? `${state.highlight > 0.2 ? 3.5 : 2}px solid ${node.stroke ?? surface.border}`
            : node.kind === 'container' && node.stroke
              ? `${node.strokeWidth ?? 2}px solid ${node.stroke}`
              : undefined,
        borderRadius: state.radius,
        boxSizing: 'border-box',
        clipPath:
          node.kind === 'mask'
            ? node.mask?.shape === 'circle'
              ? 'circle(50%)'
              : node.mask?.shape === 'ellipse'
                ? 'ellipse(50% 50%)'
                : `inset(${node.mask?.inset ?? 0}px)`
            : undefined,
      }}
    >
      {(node.kind === 'object' || node.kind === 'asset') && (
        <div
          style={{
            width: w,
            height: h,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <ConcreteObject
            kind={node.objectKind}
            assetId={node.assetId}
            query={node.text ?? node.id}
            width={Math.min(w - 12, node.text ? h * 0.68 : h - 12)}
            height={Math.min(w - 12, node.text ? h * 0.68 : h - 12)}
            color={node.stroke ?? S.teal}
            highlight={state.highlight}
            progress={state.progress}
            pose={node.pose}
            objectState={state.objectState ?? node.objectState}
            screenMode={node.screenMode}
            badge={node.badge}
            framed={node.framed}
            generatedAssets={generatedAssets}
            strictAsset={node.kind === 'asset'}
            time={time}
          />
          {node.text && (
            <div style={{width: w - 12, textAlign: 'center'}}>
              <TextBlock
                id={node.id + '-label'}
                text={primitiveText(node, facts, state.value)}
                width={w - 12}
                role={node.role ?? 'label'}
                align="center"
              />
            </div>
          )}
        </div>
      )}
      {node.kind === 'morph' && (() => {
        const fromD = resolveSilhouettePath(node.fromPath);
        const toD = resolveSilhouettePath(node.toPath);
        const mp = ease(progress(time, node.morphAt ?? node.at, node.morphDuration ?? 0.9));
        const d = interpolateSvgPath(fromD, toD, mp);
        const iconH = node.text ? Math.min(w - 12, h * 0.68) : Math.min(w - 8, h - 8);
        return (
          <div
            style={{
              width: w,
              height: h,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <svg width={iconH} height={iconH} viewBox="0 0 180 180" style={{display: 'block'}}>
              <ellipse cx="90" cy="162" rx="46" ry="8" fill="rgba(34, 49, 43, 0.10)" />
              <path
                d={d}
                fill={node.fill ?? '#CBEAD6'}
                stroke={node.stroke ?? S.ink}
                strokeWidth={node.strokeWidth ?? 3}
                strokeLinejoin="round"
              />
            </svg>
            {node.text && (
              <div style={{width: w - 12, textAlign: 'center'}}>
                <TextBlock
                  id={node.id + '-label'}
                  text={primitiveText(node, facts, state.value)}
                  width={w - 12}
                  role={node.role ?? 'label'}
                  align="center"
                />
              </div>
            )}
          </div>
        );
      })()}
      {['text', 'label', 'marker', 'card', 'badge'].includes(node.kind) && (
        <div
          style={{
            width: w,
            height: h,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: node.kind === 'card' ? 12 : 4,
            boxSizing: 'border-box',
            textAlign: node.align ?? 'center',
            color: node.stroke ?? S.ink,
          }}
        >
          <div style={{width: node.kind === 'card' ? w - 24 : w}}>
            <TextBlock
              id={node.id}
              text={primitiveText(node, facts, state.value)}
              width={node.kind === 'card' ? w - 24 : w}
              role={node.role ?? (node.kind === 'marker' ? 'value' : 'label')}
              align={node.align ?? 'center'}
              color={node.stroke ?? S.ink}
            />
          </div>
        </div>
      )}
      {node.kind === 'icon' && Icon && (
        <Icon width={w} height={h} color={color} strokeWidth={node.strokeWidth ?? 1.5} style={{display: 'block'}} />
      )}
      {node.kind === 'image' && node.src && (
        <Img src={staticFile(node.src)} alt={node.alt ?? ''} style={{width: w, height: h, objectFit: 'contain', display: 'block'}} />
      )}
      {['shape', 'path', 'line', 'arrow', 'svg'].includes(node.kind) && (
        <svg width={w} height={h} viewBox={viewBox} style={{display: 'block'}}>
          {node.kind === 'shape' && (node.shape === 'circle' || node.shape === 'ellipse') ? (
            <ellipse
              cx={w / 2}
              cy={h / 2}
              rx={Math.max(0, (node.shape === 'circle' ? Math.min(w, h) : w) / 2 - 3)}
              ry={Math.max(0, (node.shape === 'circle' ? Math.min(w, h) : h) / 2 - 3)}
              fill={fill}
              stroke={color}
              strokeWidth={node.strokeWidth ?? 3}
            />
          ) : node.kind === 'shape' && node.shape === 'polygon' ? (
            <polygon points={node.points} fill={fill} stroke={color} strokeWidth={node.strokeWidth ?? 3} />
          ) : node.kind === 'shape' ? (
            <rect
              x={3}
              y={3}
              width={Math.max(0, w - 6)}
              height={Math.max(0, h - 6)}
              rx={state.radius}
              fill={fill}
              stroke={color}
              strokeWidth={node.strokeWidth ?? 3}
            />
          ) : null}
          {node.kind === 'arrow' && (
            <defs>
              <marker id={arrowId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0 0 L10 5 L0 10 Z" fill={color} />
              </marker>
            </defs>
          )}
          {(node.kind === 'path' || node.kind === 'line' || node.kind === 'arrow') && (
            <path
              markerEnd={node.kind === 'arrow' && state.draw >= 1 ? `url(#${arrowId})` : undefined}
              d={node.d ?? `M3 ${h / 2} L${w - 3} ${h / 2}`}
              fill={fill}
              stroke={color}
              strokeWidth={node.strokeWidth ?? 3}
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - state.draw}
            />
          )}
          {node.kind === 'svg' &&
            (node.paths ?? []).map((p, index) => (
              <path
                key={index}
                d={p.d}
                fill={p.fill ?? fill}
                stroke={p.stroke ?? color}
                strokeWidth={p.strokeWidth ?? node.strokeWidth ?? 3}
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - state.draw}
              />
            ))}
        </svg>
      )}
      {slot.children.map(child => (
        <NodeView key={child.node.id} slot={child} facts={facts} time={time} generatedAssets={generatedAssets} />
      ))}
    </div>
  );
};

export const FreeComposition: React.FC<FreeVisualProps> = ({visual, time, width, height, facts, previous, generatedAssets}) => {
  const id = useId().replace(/:/g, '');
  if (!visual.stage) throw Error('FREE_STAGE_REQUIRED ' + visual.id);
  const stage = visual.stage;
  let slots = solveNodes(stage.nodes, width, height, facts, stage.flow ?? 'free', stage.gap ?? 32);
  if (previous?.visual.stage) {
    const old = solveNodes(previous.visual.stage.nodes, previous.width, previous.height, facts, previous.visual.stage.flow ?? 'free');
    const p = Math.max(0, Math.min(1, time / (visual.carryDuration ?? 0.65)));
    slots = slots.map(slot => {
      const source = old.find(s => s.node.id === slot.node.id);
      if (!source) return slot;
      const prior = primitiveState(source.node, source.box, previous.time, facts);
      if (!prior.visible) return slot;
      const e = p * p * (3 - 2 * p);
      return {
        ...slot,
        box: {
          x: prior.x + (slot.box.x - prior.x) * e,
          y: prior.y + (slot.box.y - prior.y) * e,
          width: prior.width + (slot.box.width - prior.width) * e,
          height: prior.height + (slot.box.height - prior.height) * e,
        },
      };
    });
  }
  const live = liveTree(slots, time, facts, visual);
  const all = flatten(live);
  const byId = new Map(all.map(s => [s.node.id, s]));
  return (
    <div data-free-stage={visual.id} style={{position: 'relative', width, height}}>
      {live.map(slot => (
        <NodeView key={slot.node.id} slot={slot} facts={facts} time={time} generatedAssets={generatedAssets} />
      ))}
      <svg width={width} height={height} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
        <defs>
          <marker
            id={'free-arrow-' + id}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 0 L10 5 L0 10 Z" fill="context-stroke" />
          </marker>
        </defs>
        {all
          .filter(s => ['connector', 'arrow', 'line'].includes(s.node.kind) && s.node.from)
          .map(slot => {
            const {node, state} = slot;
            const from = byId.get(node.from!);
            const to = byId.get(node.to!);
            if (
              !state.visible ||
              !from?.state.visible ||
              !to?.state.visible ||
              from.effectiveOpacity < 0.02 ||
              to.effectiveOpacity < 0.02
            )
              return null;
            const points = route(from, to, node, all, width, height);
            const arrow = node.kind === 'arrow' || (node.kind === 'connector' && node.relation !== 'association');
            return (
              <path
                key={node.id}
                data-graphic="true"
                data-connector={node.id}
                data-connector-targets={`${node.from} ${node.to}`}
                d={points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')}
                fill="none"
                stroke={node.stroke ?? S.accent}
                strokeWidth={node.strokeWidth ?? 4}
                opacity={state.opacity}
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - state.draw}
                markerEnd={arrow && state.draw >= 1 ? `url(#free-arrow-${id})` : undefined}
              />
            );
          })}
      </svg>
    </div>
  );
};
