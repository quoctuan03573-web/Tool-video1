import {classifyPosition} from '../../../motion/behaviors.mjs';
import {filterRowState} from '../../../motion/filter-reflow.mjs';
import {DataNumber, numberTransition, ease, focusAmount, tableRows} from './dataMotion';
import React, {useId} from 'react';
import type {Item, Visual} from './types';
import {progress, stateAt} from './motion';
import {wrapText, SvgLabel, measureText} from './typography';
import {groupingMetrics, tableMetrics, graphMetrics} from './sceneLayout';
import {SYNTHETIC_STYLE as S} from './design';

type Props = {visual: Visual; time: number; width: number; height: number};
type Point = {x: number; y: number};
const ink = S.ink;
const paper = S.paperCard;
const palette = ['#1E7A72', '#4365B0', '#BC623D', '#7C549E'];

const Label: React.FC<{text: string; x: number; y: number; width: number; color?: string; size?: number}> = ({
  text,
  x,
  y,
  width,
  color = ink,
}) => <SvgLabel text={text} x={x} y={y} width={width} color={color} />;

function rectBoundary(a: Point, b: Point, halfWidth: number, halfHeight: number): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const amount = Math.min(halfWidth / (Math.abs(dx) || 1e-9), halfHeight / (Math.abs(dy) || 1e-9));
  return {x: a.x + dx * amount, y: a.y + dy * amount};
}

function segmentHits(a: Point, b: Point, r: {x: number; y: number; width: number; height: number}) {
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

function boxOverlap(
  a: {x: number; y: number; width: number; height: number},
  b: {x: number; y: number; width: number; height: number},
) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export const PathModel: React.FC<Props> = ({visual, time, width, height}) => {
  const marker = 'chart-arrow-' + useId().replace(/:/g, '');
  const edges = visual.edges ?? [];
  const {positions, nodeWidth, nodeHeight, height: requiredHeight} = graphMetrics(visual, width);
  if (requiredHeight > height + 1) throw Error('MODEL_CAPACITY: split model into timed panels.');
  const nodes = visual.items.map((item, index) => stateAt({...item, ...positions[index]}, time));
  const indices = new Map(visual.items.map((item, index) => [item.id, index]));
  const nodeBoxes = nodes.map(n => ({
    x: n.x - (nodeWidth * n.scale) / 2 - 8,
    y: n.y - (nodeHeight * n.scale) / 2 - 8,
    width: nodeWidth * n.scale + 16,
    height: nodeHeight * n.scale + 16,
  }));
  const labelBoxes: {x: number; y: number; width: number; height: number}[] = [];
  const usedSegments: {a: Point; b: Point}[] = [];
  const routes = edges.map(edge => {
    const si = indices.get(edge.from)!;
    const ti = indices.get(edge.to)!;
    const source = nodes[si];
    const target = nodes[ti];
    if (!source || !target) throw Error('Unknown edge ' + edge.id);
    const a = rectBoundary(source, target, (nodeWidth * source.scale) / 2 + 12, (nodeHeight * source.scale) / 2 + 12);
    const b = rectBoundary(target, source, (nodeWidth * target.scale) / 2 + 16, (nodeHeight * target.scale) / 2 + 16);
    const middle = (a.y + b.y) / 2;
    const candidates = [
      [a, b],
      [a, {x: 28, y: a.y}, {x: 28, y: b.y}, b],
      [a, {x: width - 28, y: a.y}, {x: width - 28, y: b.y}, b],
      [a, {x: a.x, y: middle}, {x: b.x, y: middle}, b],
    ];
    const points = candidates.find(pts =>
      pts
        .slice(1)
        .every(
          (p, i) =>
            nodeBoxes.every((box, j) => j === si || j === ti || !segmentHits(pts[i], p, box)) &&
            labelBoxes.every(box => !segmentHits(pts[i], p, box)),
        ),
    );
    if (!points) throw Error('EDGE_ROUTE_CAPACITY: split model ' + edge.id);
    let label = {x: (a.x + b.x) / 2, y: middle - 25};
    if (edge.label) {
      const measured = wrapText(edge.label, 220, 'annotation');
      const w = Math.max(...measured.lines.map(line => measureText(line, measured.font))) + 20;
      const slots = points
        .slice(1)
        .flatMap((p, i) =>
          [0.5, 0.25, 0.75].flatMap(f =>
            [-28, 28, -65, 65].map(offset => ({
              x: points[i].x + (p.x - points[i].x) * f,
              y: points[i].y + (p.y - points[i].y) * f + offset,
            })),
          ),
        );
      slots.unshift(
        ...points
          .slice(1)
          .flatMap((p, i) =>
            [0.5, 0.25, 0.75].flatMap(f =>
              [-1, 1].map(sign => ({
                x: points[i].x + (p.x - points[i].x) * f + sign * (w / 2 + 24),
                y: points[i].y + (p.y - points[i].y) * f,
              })),
            ),
          ),
      );
      slots.push(...[140, width - 140].flatMap(x => [middle, a.y, b.y].map(y => ({x, y}))));
      const found = slots.find(pos => {
        const box = {x: pos.x - w / 2, y: pos.y - measured.height / 2, width: w, height: measured.height};
        return (
          box.x >= 0 &&
          box.y >= 0 &&
          box.x + box.width <= width &&
          box.y + box.height <= height &&
          !nodeBoxes.some(n => boxOverlap(box, n)) &&
          !labelBoxes.some(n => boxOverlap(box, n)) &&
          !points.slice(1).some((p, i) => segmentHits(points[i], p, box)) &&
          !usedSegments.some(s => segmentHits(s.a, s.b, box))
        );
      });
      if (!found) throw Error('EDGE_LABEL_CAPACITY: split model ' + edge.id);
      label = found;
      labelBoxes.push({x: label.x - w / 2, y: label.y - measured.height / 2, width: w, height: measured.height});
    }
    points.slice(1).forEach((p, i) => usedSegments.push({a: points[i], b: p}));
    return {points, label};
  });
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <marker
          id={marker}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="8"
          markerHeight="8"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 Z" fill="context-stroke" />
        </marker>
      </defs>
      {edges.map((edge, edgeIndex) => {
        const sourceIndex = indices.get(edge.from);
        const targetIndex = indices.get(edge.to);
        if (sourceIndex === undefined || targetIndex === undefined) throw Error(`Unknown model edge ${edge.id}`);
        const source = nodes[sourceIndex];
        const target = nodes[targetIndex];
        if (time < edge.at || !source.visible || !target.visible) return null;
        const p = ease(progress(time, edge.at, edge.duration ?? 0.42));
        const color = edge.color ?? palette[sourceIndex % palette.length];
        const self = sourceIndex === targetIndex;
        const route = routes[edgeIndex];
        const path = self
          ? `M${source.x - 40} ${source.y - nodeHeight / 2} C${source.x - 110} ${source.y - nodeHeight / 2 - 80} ${source.x + 110} ${source.y - nodeHeight / 2 - 80} ${source.x + 40} ${source.y - nodeHeight / 2}`
          : route.points.map((pt, i) => `${i ? 'L' : 'M'}${pt.x} ${pt.y}`).join(' ');
        const labelAt = edge.labelAt ?? edge.at + (edge.duration ?? 0.42);
        const {x: labelX, y: labelY} = route.label;
        return (
          <g key={edge.id} opacity={focusAmount(visual, time, edge.id)}>
            <path
              data-edge-path={edge.id}
              d={path}
              fill="none"
              stroke={color}
              strokeWidth={
                focusAmount(visual, time, edge.id) === 1 &&
                visual.focus?.some(step => step.at <= time && step.targets.includes(edge.id))
                  ? 7
                  : 5
              }
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - p}
              markerEnd={p >= 1 ? `url(#${marker})` : undefined}
            />
            {visual.connectionFlow && p>=1 && (()=>{const points=route.points,lengths=points.slice(1).map((b,i)=>Math.hypot(b.x-points[i].x,b.y-points[i].y)),total=lengths.reduce((a,b)=>a+b,0);let distance=((time-edge.at)%1.4)/1.4*total,n=0;while(n<lengths.length-1&&distance>lengths[n])distance-=lengths[n++];const q=distance/(lengths[n]||1),a=points[n],b=points[n+1];return <circle data-edge-flow={edge.id} cx={a.x+(b.x-a.x)*q} cy={a.y+(b.y-a.y)*q} r={6} fill={color}/>;})()}
            {edge.label && time >= labelAt && (
              <g data-edge-label={edge.id}>
                <SvgLabel text={edge.label} x={labelX} y={labelY} width={220} role="annotation" color={color} />
              </g>
            )}
          </g>
        );
      })}
      {visual.items.map((item, index) => {
        const state = nodes[index];
        if (!state.visible) return null;
        const color = item.color ?? palette[index % palette.length];
        if (
          state.x - nodeWidth / 2 < 0 ||
          state.x + nodeWidth / 2 > width ||
          state.y - nodeHeight / 2 < 0 ||
          state.y + nodeHeight / 2 > height
        ) {
          throw Error(`Model node ${item.id} lies outside its visual bounds.`);
        }
        const enterEased = ease(state.progress);
        return (
          <g
            data-object={item.id}
            data-semantic-id={item.semanticId ?? item.id}
            key={item.id}
            transform={`translate(${state.x} ${state.y + (1 - enterEased) * 22}) scale(${state.scale * (0.92 + 0.08 * enterEased) * (1 + state.highlight * 0.045)})`}
            opacity={state.opacity * focusAmount(visual, time, item.id)}
          >
            <rect
              x={-nodeWidth / 2}
              y={-nodeHeight / 2}
              width={nodeWidth}
              height={nodeHeight}
              rx={22}
              fill={state.highlight > 0 ? '#DDF2EB' : paper}
              stroke={color}
              strokeWidth={3 + state.highlight * 3.5}
            />
            <Label text={item.label} x={0} y={0} width={nodeWidth - 40} />
          </g>
        );
      })}
    </svg>
  );
};

export const Grouping: React.FC<Props> = ({visual, time, width, height}) => {
  const groups = visual.groups ?? [];
  if (!groups.length || groups.length > 6 || visual.items.length > 18)
    throw Error('Split grouping beyond six groups or eighteen cards.');
  const {
    columns,
    groupWidth,
    cardWidth,
    cardHeight,
    headerHeight,
    staging: binTop,
    groupHeights,
    rowOffsets,
    height: requiredHeight,
  } = groupingMetrics(visual, width);
  if (cardWidth < 200 || requiredHeight > height + 2) throw Error('GROUP_CAPACITY: split grouping into timed panels.');
  const members = groups.map(group =>
    visual.items.filter(item => item.group === group.id || item.keyframes?.some(frame => frame.group === group.id)),
  );
  const unassigned = visual.items.filter(item => {
    const state = stateAt(item, time);
      const filtered = filterRowState(visual,time,item.id);
      if (filtered) state.opacity *= filtered.opacity;
    return state.visible && !state.group;
  });
  if (unassigned.length > 6) throw Error('Reveal at most six ungrouped cards together, then move them into groups.');
  const stagingPosition = (index: number): Point => ({
    x: (((index % 3) + 0.5) * width) / 3,
    y: 62 + Math.floor((index % 6) / 3) * 96,
  });
  const destination = (item: Item, index: number, groupId?: string): Point => {
    if (!groupId) return stagingPosition(index);
    const groupIndex = groups.findIndex(group => group.id === groupId);
    if (groupIndex < 0) throw Error(`Unknown target group ${groupId}`);
    const slot = filterRowState(visual,time,item.id)?.rank ?? members[groupIndex].findIndex(member => member.id === item.id);
    return {
      x: ((groupIndex % columns) + 0.5) * groupWidth,
      y: binTop + rowOffsets[Math.floor(groupIndex / columns)] + headerHeight + cardHeight / 2 + slot * (cardHeight + 16),
    };
  };
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {groups.map((group, index) => {
        const state = stateAt(group, time);
        if (!state.visible) return null;
        const color = group.color ?? palette[index % palette.length];
        return (
          <g key={group.id} opacity={state.opacity * (visual.classifyMotion ? Math.max(0,Math.min(1,(time-visual.classifyMotion.end+.2)/.2,((visual.classifyMotion.releaseAt??Infinity)-time)/.2)) : 1)}>
            <rect
              x={(index % columns) * groupWidth + 8}
              y={binTop + rowOffsets[Math.floor(index / columns)]}
              width={groupWidth - 16}
              height={groupHeights[index]}
              rx={22}
              fill={state.highlight > 0 ? '#DCF0E8' : '#EFE7D4'}
              stroke={color}
              strokeWidth={state.highlight > 0 ? 5 : 2.5}
            />
            <Label
              text={group.label}
              x={((index % columns) + 0.5) * groupWidth}
              y={binTop + rowOffsets[Math.floor(index / columns)] + headerHeight / 2}
              width={groupWidth - 32}
              color={color}
              size={30}
            />
          </g>
        );
      })}
      {visual.items.map((item, index) => {
        const state = stateAt(item, time);
      const filtered = filterRowState(visual,time,item.id);
      if (filtered) state.opacity *= filtered.opacity;
        if (!state.visible) return null;
        const to = destination(item, index, state.group);
        const from = destination(item, index, state.previousGroup);
        const explicitX = item.x !== undefined || item.keyframes?.some(frame => frame.x !== undefined);
        const explicitY = item.y !== undefined || item.keyframes?.some(frame => frame.y !== undefined);
        const moving = state.previousGroup !== state.group && state.groupProgress < 1;
        const t = ease(state.groupProgress);
        const position = moving
          ? t < 0.5
            ? {x: from.x, y: from.y + t * 20}
            : {x: to.x, y: to.y - (1 - t) * 20}
          : to;
        const reflowOpacity = moving ? Math.max(0, Math.abs(t - 0.5) * 2.2 - 0.1) : 1;
        const classified=visual.classifyMotion?classifyPosition(visual.classifyMotion,item.id,time,{columns,groupWidth,cardHeight,headerHeight,rowOffsets,staging:binTop,groupIds:groups.map(g=>g.id),itemIds:visual.items.map(i=>i.id)}):null;
        const x = classified?.x ?? (explicitX ? state.x : position.x);
        const y = classified?.y ?? (explicitY ? state.y : position.y);
        const groupIndex = groups.findIndex(group => group.id === state.group);
        const color = item.color ?? palette[Math.max(0, groupIndex) % palette.length];
        const hasValue = item.value !== undefined || item.keyframes?.some(frame => frame.value !== undefined);
        const enterEased = ease(state.progress);
        return (
          <g
            data-object={item.id}
            data-semantic-id={item.semanticId ?? item.id}
            key={item.id}
            transform={`translate(${x} ${y + (1 - enterEased) * 16}) scale(${state.scale * (0.92 + 0.08 * enterEased) * (1 + state.highlight * 0.045)})`}
            opacity={state.opacity * (classified?1:reflowOpacity) * focusAmount(visual, time, item.id)}
          >
            <rect
              x={-cardWidth / 2}
              y={-cardHeight / 2}
              width={cardWidth}
              height={cardHeight}
              rx={14}
              fill={state.highlight > 0 ? '#F3D99B' : paper}
              stroke={color}
              strokeWidth={state.highlight > 0 ? 5 : 2}
            />
            <Label
              text={item.label}
              x={hasValue ? -56 : 0}
              y={0}
              width={hasValue ? cardWidth - 144 : cardWidth - 32}
              size={27}
            />
            {hasValue && (
              <DataNumber
                x={cardWidth / 2 - 16}
                y={10}
                anchor="end"
                size={32}
                color={color}
                text={state.value.toFixed(item.decimals ?? 2) + (item.unit ?? visual.unit ?? '')}
                time={time}
                {...numberTransition(item, time, item.decimals ?? 2, item.unit ?? visual.unit ?? '')}
                effect={item.numberMotion ?? 'count'}
                highlight={state.highlight}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
};

export const DataTable: React.FC<Props> = ({visual, time, width, height}) => {
  const columns = visual.columns ?? [];
  const rows = visual.rows ?? [];
  if (!columns.length || columns.length > 4 || rows.length > 8)
    throw Error('Tables support 1–4 data columns and up to 8 rows. Split larger tables.');
  const {
    labelWidth,
    cellWidth,
    rowHeight,
    width: tableWidth,
    sorting,
  } = tableMetrics(visual, width - (visual.scan?.length ? 86 : 0));
  const laneX = sorting ? (width - tableWidth) / 2 : 0;
  const scanIndex = visual.scan?.findIndex(step => time >= step.at && time < step.at + (step.duration ?? 0.48)) ?? -1;
  const scanStep = scanIndex >= 0 ? visual.scan?.[scanIndex] : undefined;
  const liveRows = tableRows(visual, time);
  const scanProgress = scanStep ? ease(progress(time, scanStep.at, scanStep.duration ?? 0.48)) : 0;
  const rankOf = (id: string | undefined) => liveRows.find(entry => entry.row.id === id)?.rank ?? 0;
  const priorRank = rankOf(visual.scan?.[scanIndex - 1]?.row);
  const targetRank = rankOf(scanStep?.row);
  const scanY = rowHeight * (1.5 + priorRank + (targetRank - priorRank) * scanProgress);
  if (rowHeight * (rows.length + 1) + (visual.summary ? rowHeight + 18 : 0) > height)
    throw Error('TABLE_CAPACITY: split the table into timed panels.');
  if (rowHeight < 76 || cellWidth < 120)
    throw Error('Table cells need more space. Split the table into multiple scenes.');
  const activeColumnStep = visual.columnSteps?.filter(step => time >= step.at).slice(-1)[0];
  const activeColSet = activeColumnStep ? new Set(activeColumnStep.columns) : null;
  const activeRowCount = liveRows.filter(entry => time >= entry.row.at && entry.opacity > 0.05).length;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <g transform={`translate(${laneX} 0)`}>
        {columns.map((column, index) => {
          if (time < column.at) return null;
          const colP = ease(progress(time, column.at, column.duration ?? 0.24));
          const colFilteredOut = activeColSet !== null && !activeColSet.has(column.id);
          return (
            <g key={column.id} opacity={colP * (colFilteredOut ? 0.26 : 1)} transform={`translate(0 ${(1 - colP) * -10})`}>
              <rect
                x={labelWidth + index * cellWidth}
                y={0}
                width={cellWidth - 2}
                height={rowHeight - 2}
                rx={8}
                fill={colFilteredOut ? '#EFE7D4' : '#D9EBE4'}
                stroke={colFilteredOut ? '#C8B99C' : '#B2CEC3'}
                strokeWidth={1.5}
              />
              <Label
                text={column.label}
                x={labelWidth + (index + 0.5) * cellWidth}
                y={rowHeight / 2 + 8}
                width={cellWidth - 20}
                size={27}
              />
            </g>
          );
        })}
        {liveRows.map(({row, rank, lateral, opacity, removed}, rowIndex) => {
          if (time < row.at || opacity <= 0.001) return null;
          const entrance = ease(progress(time, row.at, row.duration ?? 0.26));
          const exiting = visual.tableSteps?.find(
            cue => time >= cue.at && time < cue.at + (cue.duration ?? 0.45) && !cue.rows.includes(row.id),
          );
          const collapse = exiting ? Math.max(0.15, opacity) : 1;
          const rowFocus = visual.focus?.some(step => step.targets.some(id => rows.some(entry => entry.id === id)))
            ? focusAmount(visual, time, row.id)
            : 1;
          const isScanned = scanStep?.row === row.id;
          const rowY = (rank + 1) * rowHeight + (rowHeight * (1 - collapse)) / 2 + (1 - entrance) * 16;
          return (
            <g
              key={row.id}
              data-object={row.id}
              data-semantic-id={row.id}
              opacity={entrance * opacity * rowFocus}
              transform={`translate(${lateral * (sorting ? laneX : 180)} ${rowY}) scale(1 ${collapse})`}
            >
              <rect
                x={0}
                y={0}
                width={labelWidth - 2}
                height={rowHeight - 3}
                rx={9}
                fill={removed ? '#F9DDD4' : isScanned ? '#E2F3EC' : rowIndex % 2 ? '#EBE3D0' : '#EFE8D8'}
                stroke={removed ? '#BC623D' : isScanned ? '#17665D' : '#D5C7A9'}
                strokeWidth={removed || isScanned ? 2.5 : 1}
              />
              <Label
                text={row.label}
                x={labelWidth / 2}
                y={rowHeight / 2 + 5}
                width={labelWidth - 24}
                color={removed ? '#8E3B20' : ink}
              />
              {columns.map((column, index) => {
                const cell = row.cells.find(entry => entry.column === column.id);
                if (!cell || time < Math.max(cell.at, column.at)) return null;
                const cellAt = Math.max(cell.at, column.at);
                const cellEnter = ease(progress(time, cellAt, cell.duration ?? 0.22));
                const state = stateAt(
                  {at: cellAt, duration: cell.duration ?? 0.34, value: cell.value, keyframes: cell.keyframes, ease: 'smooth'},
                  time,
                );
                if (cell.numberMotion === 'static')
                  state.value =
                    cell.keyframes?.filter(f => f.at <= time && f.value !== undefined).slice(-1)[0]?.value ??
                    cell.value ??
                    0;
                const numeric = cell.value !== undefined || cell.keyframes?.some(frame => frame.value !== undefined);
                const x = labelWidth + index * cellWidth;
                const colFilteredOut = activeColSet !== null && !activeColSet.has(column.id);
                const spotlight = visual.focus?.filter(cue => cue.at <= time).pop();
                const highlighted =
                  spotlight?.targets.includes(column.id) || spotlight?.targets.includes(row.id) || isScanned;
                const activeHi = Math.max(state.highlight, highlighted ? 0.6 : 0);
                return (
                  <g key={column.id} opacity={cellEnter * (colFilteredOut ? 0.24 : 1)} transform={`translate(${x} 0)`}>
                    <rect
                      x={0}
                      y={0}
                      width={cellWidth - 2}
                      height={rowHeight - 3}
                      rx={8}
                      fill={removed ? '#FBE9E3' : state.highlight > 0 || highlighted ? '#F3D99B' : '#FAF5E8'}
                      stroke={state.highlight > 0.15 ? '#BC623D' : highlighted ? '#17665D' : '#E0D5BE'}
                      strokeWidth={state.highlight > 0.15 ? 3 : highlighted ? 2 : 1}
                    />
                    {numeric ? (
                      <DataNumber
                        text={state.value.toFixed(cell.decimals ?? visual.decimals ?? 2) + (visual.unit ?? '')}
                        x={cellWidth / 2}
                        y={rowHeight / 2 + 12}
                        size={32}
                        color={state.highlight > 0.15 ? '#9E3B18' : highlighted ? '#17665D' : '#25352E'}
                        time={time}
                        {...numberTransition({...cell, at: cellAt}, time, cell.decimals ?? visual.decimals ?? 2, visual.unit ?? '')}
                        effect={cell.numberMotion ?? 'count'}
                        highlight={activeHi}
                      />
                    ) : (
                      <Label
                        text={cell.text ?? ''}
                        x={cellWidth / 2}
                        y={rowHeight / 2 + 5}
                        width={cellWidth - 20}
                        color={removed ? '#8E3B20' : state.highlight > 0.15 ? '#9E3B18' : ink}
                      />
                    )}
                  </g>
                );
              })}
              {removed && (
                <line
                  x1={12}
                  y1={rowHeight / 2}
                  x2={tableWidth - 12}
                  y2={rowHeight / 2}
                  stroke="#BC623D"
                  strokeWidth={3.5}
                  strokeDasharray="10 6"
                />
              )}
            </g>
          );
        })}
        {scanStep && (() => {
          const targetRowY = (targetRank + 1) * rowHeight;
          const strokeCol = scanStep.status === 'error' ? '#BC623D' : '#17665D';
          return (
            <g>
              <rect
                x={-3}
                y={targetRowY - 2}
                width={tableWidth + 4}
                height={rowHeight + 1}
                rx={11}
                fill={scanStep.status === 'error' ? '#F9DDD4' : '#DFF0EA'}
                fillOpacity={0.22 * Math.sin(scanProgress * Math.PI)}
                stroke={strokeCol}
                strokeWidth={3.5}
              />
              <line
                x1={tableWidth * scanProgress}
                y1={targetRowY + 3}
                x2={tableWidth * scanProgress}
                y2={targetRowY + rowHeight - 6}
                stroke={strokeCol}
                strokeWidth={4}
                strokeOpacity={0.75}
              />
              <g data-object="table-scanner" transform={`translate(${tableWidth + 30} ${scanY})`}>
                <circle cx={-5} cy={-5} r={18} fill="#F3D99B" fillOpacity={0.55} stroke={strokeCol} strokeWidth={4} />
                <path d="M8 8 L25 25" stroke={strokeCol} strokeWidth={6} strokeLinecap="round" />
              </g>
            </g>
          );
        })()}
        {visual.summary && time >= visual.summary.at && (() => {
          const sumP = ease(progress(time, visual.summary.at, visual.summary.duration ?? 0.35));
          const sumY = (Math.max(1, activeRowCount) + 1) * rowHeight + 8 + (1 - sumP) * 6;
          const sumColor = visual.summary.color ?? '#17665D';
          const isWarn = sumColor.toLowerCase() === '#bc623d' || sumColor.toLowerCase() === '#c25e3b';
          const sumBg = isWarn ? '#FCEEE9' : '#E2F3EC';
          const sumVal = visual.summary.value !== undefined ? visual.summary.value * sumP : undefined;
          const hasRightText = sumVal === undefined && Boolean(visual.summary.text);
          const sumLabelWidth =
            sumVal !== undefined ? Math.max(160, tableWidth - 232) : hasRightText ? labelWidth - 24 : tableWidth - 48;
          const sumLabelX =
            sumVal !== undefined ? (tableWidth - 200) / 2 : hasRightText ? labelWidth / 2 : tableWidth / 2;
          return (
            <g data-object={visual.id + '-summary'} opacity={sumP} transform={`translate(0 ${sumY})`}>
              <rect
                x={0}
                y={0}
                width={tableWidth - 2}
                height={rowHeight - 6}
                rx={12}
                fill={sumBg}
                stroke={sumColor}
                strokeWidth={3}
              />
              <Label text={visual.summary.label} x={sumLabelX} y={(rowHeight - 6) / 2 + 5} width={sumLabelWidth} color={sumColor} />
              {sumVal !== undefined ? (
                <DataNumber
                  x={tableWidth - 28}
                  y={(rowHeight - 6) / 2 + 11}
                  anchor="end"
                  size={34}
                  color={sumColor}
                  text={
                    sumVal.toFixed(visual.summary.decimals ?? visual.decimals ?? 2) +
                    (visual.summary.unit ?? visual.unit ?? '')
                  }
                  time={time}
                  cue={visual.summary.at}
                  duration={visual.summary.duration ?? 0.38}
                  effect="emerge"
                  highlight={0.4}
                />
              ) : hasRightText ? (
                <Label
                  text={visual.summary.text ?? ''}
                  x={labelWidth + (tableWidth - labelWidth) / 2}
                  y={(rowHeight - 6) / 2 + 5}
                  width={tableWidth - labelWidth - 32}
                  color={sumColor}
                />
              ) : null}
            </g>
          );
        })()}
      </g>
    </svg>
  );
};

export const Illustration: React.FC<Props> = props => <PathModel {...props} />;

