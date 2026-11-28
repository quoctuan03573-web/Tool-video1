export interface LayoutBox {x: number; y: number; width: number; height: number}

/** Dense inputs must split into another visual instead of shrinking text. */
export function safeGrid(count: number, width: number, height: number, gap = 24): LayoutBox[] {
  if (!Number.isInteger(count) || count < 1 || count > 12) throw Error('A grid supports 1–12 cells; split denser data.');
  const columns = count <= 3 ? 1 : count <= 6 ? 2 : 3;
  const rows = Math.ceil(count / columns);
  const cellWidth = (width - (columns - 1) * gap) / columns;
  const cellHeight = (height - (rows - 1) * gap) / rows;
  if (cellWidth < 180 || cellHeight < 85) throw Error('Grid content does not fit the safe area; split the scene.');
  return Array.from({length: count}, (_, index) => ({
    x: index % columns * (cellWidth + gap), y: Math.floor(index / columns) * (cellHeight + gap), width: cellWidth, height: cellHeight,
  }));
}

export interface GraphPosition {x: number; y: number}
/** Inputs determine layers. Cyclic dependencies settle into a compact grid. */
export function graphLayout(nodes: {id: string}[], edges: {from: string; to: string}[], width: number, height: number): Map<string, GraphPosition> {
  if (nodes.length > 12) throw Error('Models support up to 12 nodes per visual; split the scene.');
  const depth = new Map(nodes.map(node => [node.id, 0]));
  let cyclic = false;
  for (let step = 0; step < nodes.length; step++) {
    let changed = false;
    for (const edge of edges) {
      if (!depth.has(edge.from) || !depth.has(edge.to)) throw Error('Model references an unknown node.');
      const next = Math.max(depth.get(edge.to)!, depth.get(edge.from)! + 1);
      if (next !== depth.get(edge.to)) {depth.set(edge.to, next); changed = true;}
    }
    if (!changed) break;
    if (step === nodes.length - 1) cyclic = true;
  }
  if (cyclic) {
    const boxes = safeGrid(nodes.length, width, height);
    return new Map(nodes.map((node, index) => [node.id, {x: boxes[index].x + boxes[index].width / 2, y: boxes[index].y + boxes[index].height / 2}]));
  }
  const maxDepth = Math.max(0, ...depth.values());
  const rows = Array.from({length: maxDepth + 1}, (_, level) => nodes.filter(node => depth.get(node.id) === level));
  if (rows.some(row => row.length > 3)) {
    const boxes = safeGrid(nodes.length, width, height);
    return new Map(nodes.map((node, index) => [node.id, {x: boxes[index].x + boxes[index].width / 2, y: boxes[index].y + boxes[index].height / 2}]));
  }
  const result = new Map<string, GraphPosition>();
  rows.forEach((row, level) => row.forEach((node, index) => result.set(node.id, {
    x: width * (index + 1) / (row.length + 1), y: height * (level + 1) / (rows.length + 1),
  })));
  return result;
}
