import React, {useId} from 'react';
import type {FreeVisualProps, ObjectStateKind} from './storyTypes';
import {SYNTHETIC_STYLE as S, selectSyntheticSurface} from './design';
import {progress, stateAt} from './timing.mjs';
import {DataNumber, ease, focusAmount, numberTransition} from './dataMotion';
import {SvgLabel} from './typography';
import {ConcreteObject} from './objectCatalog';
import {interpolateSvgPath, resolveSilhouettePath} from './morphGeometry';

function samplePolyline(pts: {x: number; y: number}[], t: number) {
  if (!pts.length) return {x: 0, y: 0};
  if (pts.length === 1 || t <= 0) return pts[0];
  if (t >= 1) return pts[pts.length - 1];
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    segs.push(len);
    total += len;
  }
  const target = t * Math.max(1e-6, total);
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (acc + s >= target || i === segs.length - 1) {
      const local = s > 1e-6 ? (target - acc) / s : 0;
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * local,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * local,
      };
    }
    acc += s;
  }
  return pts[pts.length - 1];
}

export const InteractiveRig: React.FC<FreeVisualProps> = ({visual, time, width, height, generatedAssets}) => {
  const uid = useId().replace(/:/g, '');
  const items = visual.items ?? [];
  const interactions = visual.interactions ?? [];
  if (!items.length) throw Error(`INTERACTIVE_RIG_EMPTY: ${visual.id} requires at least one item.`);

  const count = items.length;
  const cols = count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 2 : 3;
  const rows = Math.ceil(count / cols);
  const summaryReserve = visual.summary ? 108 : 16;
  const topPad = 44;
  const usableHeight = Math.max(260, height - summaryReserve - topPad);
  const cellW = width / cols;
  const cellH = usableHeight / rows;
  const cardW = Math.min(cols === 1 ? 520 : cols === 2 ? 410 : 284, cellW - 28);
  const cardH = Math.min(rows === 1 ? 344 : rows === 2 ? 286 : 232, cellH - 20);
  const defaultFramed = visual.presentation === 'framed';

  // Apply reorder interactions sequentially if any
  let activeOrder = items.map(it => it.id);
  for (const act of interactions) {
    if (act.kind === 'reorder' && act.order?.length && time >= act.at) {
      activeOrder = act.order;
    }
  }

  const slotCenter = (index: number) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const itemsInRow = row === rows - 1 ? count - row * cols : cols;
    const rowOffset = ((cols - itemsInRow) * cellW) / 2;
    return {
      x: rowOffset + (col + 0.5) * cellW,
      y: topPad + (row + 0.5) * cellH,
    };
  };

  // First pass: base coordinates before relative interactions
  const baseCenters = items.map((item, idx) => {
    const orderIdx = Math.max(0, activeOrder.indexOf(item.id));
    const base = slotCenter(orderIdx >= 0 ? orderIdx : idx);
    const st = stateAt(
      {
        ...item,
        x: item.x !== undefined ? item.x : base.x,
        y: item.y !== undefined ? item.y : base.y,
        ease: item.ease ?? 'smooth',
      },
      time,
    );
    return {id: item.id, x: st.x, y: st.y, state: st};
  });
  const baseById = new Map(baseCenters.map(b => [b.id, b]));

  const positions = items.map((item, idx) => {
    const baseEntry = baseById.get(item.id)!;
    const st = baseEntry.state;
    let x = st.x;
    let y = st.y;
    let scaleX = 1;
    let scaleY = 1;
    let opacityMul = 1;
    let extraHighlight = 0;
    let overrideKind = item.objectKind;
    let overrideAssetId = item.assetId;
    let objectState: ObjectStateKind = item.objectState ?? 'default';
    let activeBadge = item.badge;
    let revealNote = '';
    const overlapWith: string[] = [];
    let overlapReason = '';
    let morphInfo: {active: boolean; fromD: string; toD: string; p: number; mode: string} | null = null;

    for (const act of interactions) {
      if (time < act.at) continue;
      const dur = act.duration ?? 0.6;
      const rawP = progress(time, act.at, dur);
      const p = ease(rawP);
      const isSource = act.from === item.id;
      const isTarget = act.to === item.id;
      const isListed = act.targets?.includes(item.id);

      if (act.kind === 'pick-up' && (isSource || isListed)) {
        y -= 20 * p;
        scaleX *= 1 + 0.06 * p;
        scaleY *= 1 + 0.06 * p;
        extraHighlight = Math.max(extraHighlight, 0.45 * p);
      }
      if (act.kind === 'drop' && (isSource || isListed)) {
        const bounce = rawP < 0.7 ? (1 - rawP / 0.7) * -28 : Math.sin(((rawP - 0.7) / 0.3) * Math.PI) * -7;
        y += bounce;
      }
      if (act.kind === 'move-into' && isSource && act.to) {
        const dest = baseById.get(act.to);
        if (dest) {
          // Real trajectory ALL THE WAY into target container center
          const arcLift = Math.sin(p * Math.PI) * -32;
          x = st.x + (dest.x - st.x) * p;
          y = st.y + (dest.y - st.y) * p + arcLift;
          const shrink = p < 0.45 ? 1 : 1 - 0.56 * ((p - 0.45) / 0.55);
          scaleX *= shrink;
          scaleY *= shrink;
          opacityMul *= p > 0.85 ? Math.max(0.14, 1 - (p - 0.85) * 5.6) : 1;
          extraHighlight = Math.max(extraHighlight, Math.sin(p * Math.PI));
          if (p > 0.08) {
            overlapWith.push(act.to);
            overlapReason = 'move-into-containment';
          }
        }
      }
      if (act.kind === 'move-into' && isTarget) {
        const absorb = rawP > 0.5 ? Math.sin(((rawP - 0.5) / 0.5) * Math.PI) * 0.09 : 0;
        scaleX *= 1 + absorb;
        scaleY *= 1 + absorb;
        extraHighlight = Math.max(extraHighlight, p * 0.85);
        if (act.label && p >= 0.85) activeBadge = act.label;
      }
      if (act.kind === 'move-out' && isSource && act.to) {
        const origin = baseById.get(act.to);
        if (origin) {
          const arcLift = Math.sin(p * Math.PI) * -28;
          x = origin.x + (st.x - origin.x) * p;
          y = origin.y + (st.y - origin.y) * p + arcLift;
          const grow = 0.45 + 0.55 * p;
          scaleX *= grow;
          scaleY *= grow;
          if (p < 0.55) {
            overlapWith.push(act.to);
            overlapReason = 'move-out-emergence';
          }
        }
      }
      if (act.kind === 'attach' && isSource && act.to) {
        const host = baseById.get(act.to);
        if (host) {
          x = st.x + (host.x - st.x) * 0.35 * p;
          y = st.y + (host.y - st.y) * 0.35 * p;
          extraHighlight = Math.max(extraHighlight, 0.5 * p);
        }
      }
      if (act.kind === 'detach' && isSource) {
        x += (idx % 2 === 0 ? -24 : 24) * p;
      }
      if ((act.kind === 'group' || act.kind === 'merge') && (isSource || isTarget || isListed)) {
        const cx = width / 2;
        x = x + (cx - x) * (act.kind === 'merge' ? 0.32 : 0.14) * p;
        extraHighlight = Math.max(extraHighlight, 0.55 * p);
        if (act.kind === 'merge' && p >= 0.7 && act.targets?.includes(item.id) && !isSource) {
          opacityMul *= Math.max(0.15, 1 - (p - 0.7) / 0.3);
          overlapWith.push(act.from);
          overlapReason = 'merge-containment';
        }
      }
      if ((act.kind === 'split' || act.kind === 'ungroup') && (isSource || isTarget || isListed)) {
        const dir = idx % 2 === 0 ? -1 : 1;
        x += dir * 22 * p;
      }
      if ((act.kind === 'open' || act.kind === 'expand') && (isSource || isListed)) {
        objectState = 'open';
        if (act.kind === 'expand') {
          scaleX *= 1 + 0.12 * p;
          scaleY *= 1 + 0.12 * p;
        }
        extraHighlight = Math.max(extraHighlight, 0.65 * p);
      }
      if ((act.kind === 'close' || act.kind === 'collapse') && (isSource || isListed)) {
        objectState = 'closed';
        if (act.kind === 'collapse') {
          scaleX *= 1 - 0.14 * p;
          scaleY *= 1 - 0.14 * p;
        }
      }
      if (act.kind === 'reveal-content' && (isSource || isListed)) {
        revealNote = act.revealText ?? act.label ?? '';
        extraHighlight = Math.max(extraHighlight, 0.75 * p);
      }
      if (act.kind === 'follow-path' && (isSource || isListed) && act.waypoints?.length) {
        const pos = samplePolyline(act.waypoints, p);
        x = pos.x;
        y = pos.y;
        extraHighlight = Math.max(extraHighlight, 0.55);
      }
      if (act.kind === 'filter' && act.keep?.length) {
        const kept = act.keep.includes(item.id);
        opacityMul *= kept ? 1 : Math.max(0.24, 1 - 0.76 * p);
        if (kept) extraHighlight = Math.max(extraHighlight, 0.75 * p);
        else if (p > 0.35) activeBadge = act.label ?? 'Loại';
      }
      if (
        (act.kind === 'scan-detect' ||
          act.kind === 'pulse-highlight' ||
          act.kind === 'grow-scale' ||
          act.kind === 'highlight') &&
        (isSource || isListed)
      ) {
        extraHighlight = Math.max(extraHighlight, Math.sin(p * Math.PI) * 0.9 + (p >= 1 ? 0.55 : 0));
        if (act.kind === 'grow-scale') {
          scaleX *= 1 + 0.14 * p;
          scaleY *= 1 + 0.14 * p;
        }
        if (act.label && p > 0.35) activeBadge = act.label;
      }
      if (act.kind === 'transform-into' && (isSource || isListed)) {
        const fromD = act.fromPath ?? resolveSilhouettePath(item.objectKind ?? item.assetId ?? item.label);
        const toD = act.toPath ?? resolveSilhouettePath(act.toObjectKind ?? act.toAssetId ?? act.to);
        const useGeometric = act.morphMode === 'geometric-morph' || (Boolean(act.fromPath) && Boolean(act.toPath));
        if (useGeometric && rawP < 0.98) {
          morphInfo = {
            active: true,
            fromD,
            toD,
            p,
            mode: 'geometric-morph',
          };
        } else {
          // Honest staged squash -> radial mask reveal -> elastic settle
          if (rawP < 0.35) {
            const s = rawP / 0.35;
            scaleX *= 1 + 0.12 * s;
            scaleY *= 1 - 0.14 * s;
          } else if (rawP < 0.72) {
            const m = (rawP - 0.35) / 0.37;
            scaleX *= 0.88 + 0.2 * m;
            scaleY *= 0.86 + 0.22 * m;
          }
          morphInfo = {active: rawP < 0.98, fromD, toD, p, mode: 'staged-transition'};
        }
        if (p >= 0.5) {
          if (act.toObjectKind) overrideKind = act.toObjectKind;
          if (act.toAssetId) overrideAssetId = act.toAssetId;
          if (act.label) activeBadge = act.label;
        }
        extraHighlight = Math.max(extraHighlight, Math.sin(p * Math.PI));
      }
      if (act.kind === 'weigh-compare' && (isSource || isTarget)) {
        const dir = isSource ? -1 : 1;
        y += dir * 16 * p;
        extraHighlight = Math.max(extraHighlight, p * 0.65);
      }
    }

    return {
      item,
      state: st,
      x,
      y,
      scaleX,
      scaleY,
      opacityMul,
      highlight: Math.min(1, st.highlight + extraHighlight),
      objectKind: overrideKind ?? item.objectKind ?? item.label,
      assetId: overrideAssetId ?? item.assetId,
      objectState,
      badge: activeBadge,
      revealNote,
      overlapWith,
      overlapReason,
      morphInfo,
    };
  });

  const byId = new Map(positions.map(p => [p.item.id, p]));

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{display: 'block', overflow: 'visible'}}>
      <defs>
        <marker
          id={`rig-arrow-${uid}`}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 Z" fill="context-stroke" />
        </marker>
      </defs>

      {/* Group enclosure rings for group/split-classify interactions */}
      {interactions.map((act, idx) => {
        if ((act.kind !== 'group' && act.kind !== 'split-classify') || time < act.at) return null;
        const p = ease(progress(time, act.at, act.duration ?? 0.55));
        const memberIds = [act.from, act.to, ...(act.targets ?? [])].filter(Boolean) as string[];
        const members = memberIds.map(id => byId.get(id)).filter(Boolean);
        if (!members.length) return null;
        const minX = Math.min(...members.map(m => m!.x)) - cardW * 0.48;
        const maxX = Math.max(...members.map(m => m!.x)) + cardW * 0.48;
        const minY = Math.min(...members.map(m => m!.y)) - cardH * 0.46;
        const maxY = Math.max(...members.map(m => m!.y)) + cardH * 0.46;
        return (
          <g key={`group-${idx}`} opacity={p * 0.9} data-graphic="true">
            <rect
              x={minX}
              y={minY}
              width={maxX - minX}
              height={maxY - minY}
              rx={24}
              fill="#EFE7D4"
              fillOpacity={0.35}
              stroke={S.teal}
              strokeWidth={3}
              strokeDasharray="10 8"
            />
          </g>
        );
      })}

      {/* Render interaction connectors, follow-path trails, transfer arcs, and balance beams */}
      {interactions.map((act, idx) => {
        if (time < act.at) return null;
        const p = ease(progress(time, act.at, act.duration ?? 0.55));
        const source = byId.get(act.from);
        const target = act.to ? byId.get(act.to) : undefined;
        if (!source || !source.state.visible) return null;

        if (act.kind === 'follow-path' && act.waypoints?.length) {
          const pathD = act.waypoints.map((pt, wi) => `${wi === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');
          return (
            <g key={`trail-${idx}`} data-graphic="true">
              <path
                d={pathD}
                fill="none"
                stroke={S.teal}
                strokeWidth={4}
                strokeDasharray="10 8"
                opacity={0.75 * p}
              />
            </g>
          );
        }

        if (
          (act.kind === 'connect-flow' ||
            act.kind === 'move-into' ||
            act.kind === 'move-out' ||
            act.kind === 'weigh-compare' ||
            act.kind === 'merge') &&
          target &&
          target.state.visible
        ) {
          const sx = act.kind === 'move-into' ? baseById.get(act.from)?.x ?? source.x : source.x;
          const sy = act.kind === 'move-into' ? baseById.get(act.from)?.y ?? source.y : source.y;
          const dx = target.x - sx;
          const dy = target.y - sy;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const ux = dx / dist;
          const uy = dy / dist;
          const startX = sx + ux * (cardW * 0.24);
          const startY = sy + uy * (cardH * 0.24);
          const endX = target.x - ux * (cardW * 0.28);
          const endY = target.y - uy * (cardH * 0.28);
          const midX = (startX + endX) / 2;
          const midY = (startY + endY) / 2 - (act.kind === 'move-into' || act.kind === 'move-out' ? 42 : 0);
          const strokeCol = act.status === 'error' ? S.accent : act.status === 'warn' ? S.amber : S.teal;
          const pathD = `M ${startX} ${startY} Q ${midX} ${midY} ${endX} ${endY}`;
          const dotX = (1 - p) * (1 - p) * startX + 2 * (1 - p) * p * midX + p * p * endX;
          const dotY = (1 - p) * (1 - p) * startY + 2 * (1 - p) * p * midY + p * p * endY;

          return (
            <g key={`act-${idx}`} data-graphic="true">
              <path
                d={pathD}
                fill="none"
                stroke={strokeCol}
                strokeWidth={4.5}
                strokeDasharray={act.kind === 'move-into' ? '8 6' : '1'}
                pathLength={1}
                strokeDashoffset={act.kind === 'move-into' ? 0 : 1 - p}
                markerEnd={p >= 0.9 ? `url(#rig-arrow-${uid})` : undefined}
              />
              {p > 0.05 && p < 0.96 && act.kind !== 'move-into' && (
                <circle cx={dotX} cy={dotY} r={10} fill={S.highlight} stroke={strokeCol} strokeWidth={3} />
              )}
            </g>
          );
        }
        return null;
      })}

      {/* Render concrete & dynamically generated objects (card-free by default on warm paper!) */}
      {positions.map(
        (
          {
            item,
            state,
            x,
            y,
            scaleX,
            scaleY,
            opacityMul,
            highlight,
            objectKind,
            assetId,
            objectState,
            badge,
            revealNote,
            overlapWith,
            overlapReason,
            morphInfo,
          },
          index,
        ) => {
          if (!state.visible) return null;
          const enterP = ease(state.progress);
          const color = item.color ?? S.colors[index % S.colors.length];
          const framed = item.framed ?? defaultFramed;
          const surface = selectSyntheticSurface(
            item.tone ?? (highlight > 0.45 ? 'note' : index % 2 === 0 ? 'plain' : 'soft'),
            item.id,
          );
          const hasValue = item.value !== undefined || item.keyframes?.some(k => k.value !== undefined);
          const iconSize = framed ? Math.min(cardW * 0.38, cardH * 0.42, 124) : Math.min(cardW * 0.46, cardH * 0.46, 138);
          const focusOp = focusAmount(visual, time, item.id);
          const hiMul = 1 + highlight * 0.04;
          const sx = state.scale * (0.9 + 0.1 * enterP) * hiMul * scaleX;
          const sy = state.scale * (0.9 + 0.1 * enterP) * hiMul * scaleY;

          return (
            <g
              key={item.id}
              data-object={item.id}
              data-semantic-id={item.semanticId ?? item.id}
              data-graphic="true"
              data-overlap-with={overlapWith.length ? overlapWith.join(' ') : undefined}
              data-overlap-reason={overlapReason || undefined}
              data-transform-mode={morphInfo?.mode}
              opacity={state.opacity * opacityMul * focusOp}
              transform={`translate(${x} ${y + (1 - enterP) * 20}) scale(${sx} ${sy})`}
            >
              {/* Backing card rendered ONLY when presentation='framed' or item.framed=true */}
              {framed && (
                <>
                  <rect
                    x={-cardW / 2}
                    y={-cardH / 2}
                    width={cardW}
                    height={cardH}
                    rx={22}
                    fill={highlight > 0.35 ? '#FBF0D4' : surface.background}
                    stroke={highlight > 0.2 ? color : surface.border}
                    strokeWidth={highlight > 0.2 ? 4.5 : 2.5}
                  />
                  <rect x={-cardW / 2 + 18} y={-cardH / 2 + 10} width={cardW - 36} height={6} rx={3} fill={color} opacity={0.75} />
                </>
              )}

              {/* Concrete or dynamically generated vector asset */}
              <g data-label-obstacle="true" transform={`translate(${-iconSize / 2} ${-cardH / 2 + (framed ? 20 : 6)})`}>
                {morphInfo?.active && morphInfo.mode === 'geometric-morph' ? (
                  <svg width={iconSize} height={iconSize} viewBox="0 0 180 180" style={{display: 'block', overflow: 'visible'}}>
                    <ellipse cx="90" cy="162" rx="46" ry="8" fill="rgba(34, 49, 43, 0.10)" />
                    <path
                      d={interpolateSvgPath(morphInfo.fromD, morphInfo.toD, morphInfo.p)}
                      fill={highlight > 0.2 ? '#F6E2B3' : '#CBEAD6'}
                      stroke={S.ink}
                      strokeWidth={3}
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <ConcreteObject
                    kind={objectKind}
                    assetId={assetId}
                    query={item.label}
                    width={iconSize}
                    height={iconSize}
                    color={color}
                    highlight={highlight}
                    progress={enterP}
                    pose={item.pose}
                    objectState={objectState}
                    screenMode={item.screenMode}
                    badge={badge}
                    framed={framed}
                    generatedAssets={generatedAssets}
                    time={time}
                  />
                )}
              </g>

              {/* Reveal-content floating callout */}
              {revealNote && (
                <g transform={`translate(0 ${-cardH / 2 - 22})`}>
                  <rect x={-120} y={-24} width={240} height={36} rx={12} fill="#F9E3A6" stroke={color} strokeWidth={2.5} />
                  <SvgLabel id={`${item.id}-reveal`} text={revealNote} x={0} y={-2} width={220} role="annotation" color={S.ink} />
                </g>
              )}

              <g data-place-label="bottom" data-label-anchor={item.id}>
              <SvgLabel
                id={`${item.id}-label`}
                text={item.label}
                x={0}
                y={cardH / 2 - (hasValue ? 86 : 44)}
                width={cardW - 24}
                role="label"
                color={S.ink}
              />

              </g>
              {/* Optional quantitative metric */}
              {hasValue && (
                <DataNumber
                  x={0}
                  y={cardH / 2 - 16}
                  anchor="middle"
                  size={34}
                  color={color}
                  text={state.value.toFixed(item.decimals ?? visual.decimals ?? 0) + (item.unit ?? visual.unit ?? '')}
                  time={time}
                  {...numberTransition(item, time, item.decimals ?? visual.decimals ?? 0, item.unit ?? visual.unit ?? '')}
                  effect={item.numberMotion ?? 'count'}
                  highlight={highlight}
                />
              )}
            </g>
          );
        },
      )}

      {/* Render active scanner sweep beam overlay when scan-detect interaction is active */}
      {interactions.map((act, idx) => {
        if (act.kind !== 'scan-detect' || time < act.at) return null;
        const dur = act.duration ?? 0.9;
        if (time > act.at + dur) return null;
        const p = ease(progress(time, act.at, dur));
        const target = byId.get(act.from) ?? (act.targets?.[0] ? byId.get(act.targets[0]) : undefined);
        if (!target) return null;
        const beamY = target.y - cardH / 2 + cardH * p;
        const col = act.status === 'error' ? S.accent : S.teal;
        return (
          <g key={`scan-overlay-${idx}`} pointerEvents="none">
            <rect
              x={target.x - cardW / 2 - 6}
              y={target.y - cardH / 2 - 6}
              width={cardW + 12}
              height={cardH + 12}
              rx={26}
              fill="none"
              stroke={col}
              strokeWidth={4}
              strokeDasharray="12 8"
            />
            <line x1={target.x - cardW / 2} y1={beamY} x2={target.x + cardW / 2} y2={beamY} stroke={col} strokeWidth={5} />
          </g>
        );
      })}

      {/* Optional bottom summary banner */}
      {visual.summary && time >= visual.summary.at && (() => {
        const sumP = ease(progress(time, visual.summary.at, visual.summary.duration ?? 0.35));
        const sumY = height - 92 + (1 - sumP) * 10;
        const sumColor = visual.summary.color ?? S.teal;
        const isWarn = sumColor.toLowerCase() === '#bc623d';
        const sumBg = isWarn ? '#FCEEE9' : '#E2F3EC';
        const sumVal = visual.summary.value !== undefined ? visual.summary.value * sumP : undefined;
        const labelW = sumVal !== undefined ? width - 240 : width - 48;
        const labelX = sumVal !== undefined ? (width - 200) / 2 : width / 2;
        return (
          <g data-object={`${visual.id}-summary`} opacity={sumP} transform={`translate(0 ${sumY})`}>
            <rect x={4} y={0} width={width - 8} height={82} rx={16} fill={sumBg} stroke={sumColor} strokeWidth={3} />
            <SvgLabel
              id={`${visual.id}-summary-label`}
              text={visual.summary.label}
              x={labelX}
              y={45}
              width={labelW}
              role="label"
              color={sumColor}
            />
            {sumVal !== undefined && (
              <DataNumber
                x={width - 28}
                y={52}
                anchor="end"
                size={34}
                color={sumColor}
                text={sumVal.toFixed(visual.summary.decimals ?? visual.decimals ?? 0) + (visual.summary.unit ?? visual.unit ?? '')}
                time={time}
                cue={visual.summary.at}
                duration={visual.summary.duration ?? 0.38}
                effect="emerge"
                highlight={0.4}
              />
            )}
          </g>
        );
      })()}
    </svg>
  );
};
