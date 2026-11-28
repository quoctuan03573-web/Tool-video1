import type {ChartScene, Visual} from './types';
import {SYNTHETIC_STYLE as S} from './design';
import {wrapText} from './typography';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface SceneLayout {
  title: Rect;
  theory: Rect;
  visuals: Rect[];
  content: Rect;
}

export function groupingMetrics(visual: Visual, width: number) {
  const groups = visual.groups ?? [];
  const columns = Math.min(3, Math.max(1, groups.length));
  const groupWidth = width / columns;
  const cardWidth = Math.min(columns <= 2 ? 380 : 250, groupWidth - 28);
  const labelHeight = Math.max(
    39,
    ...visual.items.map(item => wrapText(item.label, cardWidth - (item.value !== undefined ? 144 : 32), 'label').height),
  );
  const cardHeight = Math.max(88, labelHeight + 28);
  const headerHeight = Math.max(78, ...groups.map(group => wrapText(group.label, groupWidth - 48, 'label').height + 32));
  const maxMembers = Math.max(
    1,
    ...groups.map(
      group =>
        visual.items.filter(item => item.group === group.id || item.keyframes?.some(frame => frame.group === group.id))
          .length,
    ),
  );
  const staging = visual.classifyMotion ? maxMembers*(cardHeight+16)+24 : visual.items.some(item => !item.group) ? 190 : 0;
  const groupHeights = groups.map(
    group =>
      headerHeight +
      Math.max(
        1,
        visual.items.filter(item => item.group === group.id || item.keyframes?.some(frame => frame.group === group.id))
          .length,
      ) *
        (cardHeight + 16) +
      8,
  );
  const rowHeights = Array.from({length: Math.ceil(groups.length / columns)}, (_, row) =>
    Math.max(...groupHeights.slice(row * columns, (row + 1) * columns)),
  );
  const rowOffsets = rowHeights.map((_, row) => rowHeights.slice(0, row).reduce((a, b) => a + b + 24, 0));
  return {
    columns,
    groupWidth,
    cardWidth,
    cardHeight,
    headerHeight,
    maxMembers,
    staging,
    groupHeights,
    rowOffsets,
    height: staging + rowHeights.reduce((a, b) => a + b, 0) + Math.max(0, rowHeights.length - 1) * 24,
  };
}

export function tableMetrics(visual: Visual, width: number) {
  const initial = (visual.rows ?? []).map(r => r.id);
  const sorting =
    (visual.columns?.length ?? 0) <= 2 &&
    visual.tableSteps?.some(s => s.rows.some((id, i) => i > 0 && initial.indexOf(id) < initial.indexOf(s.rows[i - 1])));
  if (sorting) width *= 0.48;
  const columns = visual.columns ?? [];
  const rows = visual.rows ?? [];
  const labelWidth = width * 0.3;
  const cellWidth = (width - labelWidth) / Math.max(1, columns.length);
  const rowHeight = Math.max(
    90,
    ...rows.flatMap(row => [
      wrapText(row.label, labelWidth - 32, 'label').height + 32,
      ...row.cells.map(cell => wrapText(cell.text ?? String(cell.value ?? ''), cellWidth - 32, 'label').height + 32),
    ]),
    ...columns.map(column => wrapText(column.label, cellWidth - 32, 'label').height + 32),
  );
  const summaryExtra = visual.summary ? rowHeight + 24 : 0;
  return {width, sorting, labelWidth, cellWidth, rowHeight, height: rowHeight * (rows.length + 1) + summaryExtra + 16};
}

export function graphMetrics(visual: Visual, width: number) {
  const items = visual.items;
  const edges = visual.edges ?? [];
  const levels = items.map(() => 0);
  const degree = items.map(() => 0);
  const next = items.map(() => [] as number[]);
  edges.forEach(e => {
    const a = items.findIndex(i => i.id === e.from);
    const b = items.findIndex(i => i.id === e.to);
    if (a >= 0 && b >= 0 && a !== b) {
      degree[b]++;
      next[a].push(b);
    }
  });
  const queue = degree.flatMap((d, i) => (d === 0 ? [i] : []));
  for (let n = 0; n < queue.length; n++)
    for (const b of next[queue[n]]) {
      levels[b] = Math.max(levels[b], levels[queue[n]] + 1);
      if (--degree[b] === 0) queue.push(b);
    }
  if (queue.length !== items.length || Math.max(...levels) > 3) items.forEach((_, i) => (levels[i] = Math.floor(i / 3)));
  const layers = Math.max(0, ...levels) + 1;
  const nodeWidth = Math.min(
    280,
    width / Math.min(3, Math.max(1, ...levels.map(l => levels.filter(k => k === l).length))) - 32,
  );
  const nodeHeight = Math.max(104, ...items.map(i => wrapText(i.label, nodeWidth - 40, 'label').height + 40));
  const rowCounts = Array.from({length: layers}, (_, l) => Math.ceil(levels.filter(k => k === l).length / 3));
  const height = rowCounts.reduce((a, b) => a + b, 0) * (nodeHeight + 80) + 40;
  const positions = items.map((_, i) => {
    const peers = items.flatMap((__, j) => (levels[j] === levels[i] ? [j] : []));
    const slot = peers.indexOf(i);
    const cols = Math.min(3, peers.length);
    return {
      x: (((slot % cols) + 0.5) * width) / cols,
      y:
        20 +
        (rowCounts.slice(0, levels[i]).reduce((a, b) => a + b, 0) + Math.floor(slot / cols) + 0.5) *
          (nodeHeight + 80),
    };
  });
  return {nodeWidth, nodeHeight, height, positions};
}

export function visualHeight(visual: Visual, width: number, availableHeight?: number) {
  const items = visual.items ?? [];
  const labelHeight = Math.max(
    39,
    ...items.map(item => wrapText(item.label, Math.min(width - 48, 250), 'label').height),
  );
  const heading = visual.title ? wrapText(visual.title, width, 'section').height + 24 : 0;
  switch (visual.type) {
    case 'composition': {
      const adaptiveStageHeight = availableHeight
        ? Math.max(860, Math.min(1180, availableHeight - heading))
        : 860;
      return heading + (visual.stage?.height ?? adaptiveStageHeight);
    }
    case 'scene-story':
    case 'interaction':
    case 'simulation': {
      const count = Math.max(1, items.length);
      const cols = count === 1 ? 1 : count <= 4 ? 2 : 3;
      const rows = Math.ceil(count / cols);
      const rowH = rows === 1 ? 390 : rows === 2 ? 330 : 265;
      return heading + rows * rowH + (visual.summary ? 110 : 20);
    }
    case 'custom':
      return heading + (visual.preferredHeight ?? 860);
    case 'grouping':
      return heading + groupingMetrics(visual, width).height;
    case 'table':
      return heading + tableMetrics(visual, width - (visual.scan?.length ? 86 : 0)).height;
    case 'number':
      return (
        heading +
        Math.max(1, items.length) *
          Math.max(220, ...items.map(item => wrapText(item.label, width - 36, 'label').height + 160))
      );
    case 'bars':
      return (
        heading +
        (visual.orientation === 'vertical' ? 520 : Math.max(320, items.length * (labelHeight + 80) + 105))
      );
    case 'line':
      return heading + 520;
    case 'donut':
      return heading + Math.max(500, width * 0.48 + 140 + 55 * items.length);
    case 'artwork':
      return heading + 700;
    default:
      return heading + graphMetrics(visual, width).height;
  }
}

function simultaneous(a: Visual, b: Visual, duration: number) {
  return Math.max(a.at, b.at) < Math.min(a.end ?? duration, b.end ?? duration);
}

export function sceneLayout(scene: ChartScene): SceneLayout {
  const hasTitle = Boolean(scene.title?.trim() && scene.showTitle !== false && scene.titleStyle !== 'none');
  const titleText = hasTitle
    ? wrapText(scene.title!, S.safe.width, 'title', undefined, scene.titleStyle === 'handwritten')
    : {lines: [], height: 0};
  if (titleText.lines.length > 4) throw Error('TITLE_OVERFLOW: split this scene title.');
  const title = {x: 72, y: hasTitle ? 92 : 72, width: 936, height: titleText.height};
  const theoryHeight = Math.max(0, ...(scene.theory ?? []).map(block => wrapText(block.text, 888, 'theory').height + 48));
  if (theoryHeight > 360) throw Error('THEORY_OVERFLOW: split explanation into timed blocks without removing words.');
  const theory = {x: 72, y: 1480 - theoryHeight, width: 936, height: theoryHeight};
  const top = hasTitle ? Math.max(230, title.y + title.height + S.gap) : 110;
  const bottom = theoryHeight ? theory.y - S.gap : 1480;
  const content = {x: 72, y: top, width: 936, height: bottom - top};
  if (scene.regions?.length) {
    if (scene.regions.length !== scene.visuals.length)
      throw Error('REGION_COVERAGE: provide one proposed region per visual.');
    const visuals = scene.visuals.map(visual => {
      const region = scene.regions!.find(r => r.visual === visual.id);
      if (!region) throw Error('REGION_REFERENCE ' + visual.id);
      const box = {
        x: content.x + region.x * content.width,
        y: content.y + region.y * content.height,
        width: region.width * content.width,
        height: region.height * content.height,
      };
      if (
        box.x < content.x ||
        box.y < content.y ||
        box.x + box.width > content.x + content.width + 0.01 ||
        box.y + box.height > bottom + 0.01
      )
        throw Error('REGION_OUTSIDE_SAFE_AREA ' + visual.id);
      if (box.height < visualHeight(visual, box.width))
        throw Error('REGION_CAPACITY ' + visual.id + ': enlarge or recompose the visual.');
      return box;
    });
    for (let i = 0; i < visuals.length; i++)
      for (let j = i + 1; j < visuals.length; j++) {
        const a = visuals[i];
        const b = visuals[j];
        if (
          simultaneous(scene.visuals[i], scene.visuals[j], scene.duration) &&
          a.x < b.x + b.width &&
          b.x < a.x + a.width &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height
        )
          throw Error('REGION_OVERLAP: compose intentional overlaps inside a single free stage.');
      }
    return {title, theory, visuals, content};
  }
  const rectangles: Rect[] = [];
  const lanes: number[][] = [];
  scene.visuals.forEach((visual, index) => {
    const lane = lanes.find(entries => entries.every(other => !simultaneous(visual, scene.visuals[other], scene.duration)));
    if (lane) lane.push(index);
    else lanes.push([index]);
  });
  const singleLaneHint = lanes.length === 1 ? content.height : undefined;
  const heights = lanes.map(entries =>
    Math.max(...entries.map(index => visualHeight(scene.visuals[index], content.width, singleLaneHint))),
  );
  const total = heights.reduce((a, b) => a + b, 0) + Math.max(0, lanes.length - 1) * S.gap;
  if (total > content.height) {
    if (lanes.length === 2) {
      const columnWidth = (content.width - S.gap) / 2;
      try {
        const columns = lanes.map(entries =>
          Math.max(...entries.map(index => visualHeight(scene.visuals[index], columnWidth))),
        );
        if (columns.every(h => h <= content.height)) {
          lanes.forEach((entries, lane) =>
            entries.forEach(
              index =>
                (rectangles[index] = {
                  x: content.x + lane * (columnWidth + S.gap),
                  y: top,
                  width: columnWidth,
                  height: visualHeight(scene.visuals[index], columnWidth),
                }),
            ),
          );
          if (theoryHeight) theory.y = top + Math.max(...columns) + S.gap;
          return {
            title,
            theory,
            visuals: rectangles,
            content: {...content, height: theoryHeight ? theory.y - top - S.gap : content.height},
          };
        }
      } catch {
        /* fallback to capacity error */
      }
    }
    throw Error(
      'LAYOUT_CAPACITY: stacked and comparison layouts cannot fit scene ' +
        scene.id +
        '. Needs ' +
        total +
        'px, available ' +
        content.height +
        'px. Split visuals into sequential cues; keep the full text.',
    );
  }
  let y = top + Math.max(0, (content.height - total) * 0.5);
  lanes.forEach((entries, lane) => {
    for (const index of entries)
      rectangles[index] = {
        x: content.x,
        y,
        width: content.width,
        height: visualHeight(scene.visuals[index], content.width, singleLaneHint),
      };
    y += heights[lane] + S.gap;
  });
  if (theoryHeight) theory.y = y;
  return {
    title,
    theory,
    visuals: rectangles,
    content: {...content, height: theoryHeight ? theory.y - top - S.gap : content.height},
  };
}

export function needsSequentialCarry(origin: Rect, content: Rect) {
  return (
    origin.x < content.x ||
    origin.y < content.y ||
    origin.x + origin.width > content.x + content.width ||
    origin.y + origin.height > content.y + content.height
  );
}

