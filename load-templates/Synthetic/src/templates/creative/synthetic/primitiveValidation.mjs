import {flattenPrimitives} from './director.mjs';

const kinds = new Set([
  'object',
  'asset',
  'morph',
  'card',
  'badge',
  'text',
  'label',
  'marker',
  'shape',
  'path',
  'line',
  'arrow',
  'connector',
  'icon',
  'image',
  'svg',
  'group',
  'container',
  'mask',
]);
const properties = new Set([
  'x',
  'y',
  'width',
  'height',
  'scale',
  'opacity',
  'rotate',
  'draw',
  'radius',
  'value',
  'highlight',
]);
const finite = (n, label) => {
  if (!Number.isFinite(n)) throw Error('PRIMITIVE_FINITE ' + label);
};
const localPath = src =>
  typeof src === 'string' &&
  src.trim() &&
  !/^(?:[a-z]+:|[/\\])/i.test(src) &&
  !src.split(/[/\\]/).includes('..');

export function validatePrimitives(stage, duration, visualAt = 0) {
  if (!stage || !Array.isArray(stage.nodes) || !stage.nodes.length)
    throw Error('FREE_STAGE: declare structured primitives or provide a custom renderer.');
  finite(stage.height, 'stage.height');
  if (stage.height <= 0) throw Error('FREE_STAGE_HEIGHT');
  const all = flattenPrimitives(stage.nodes);
  const ids = new Set();
  if (all.length > 4096) throw Error('FREE_STAGE_RESOURCE_LIMIT: split this extremely complex graph.');
  for (const node of all) {
    if (!node.id || ids.has(node.id)) throw Error('PRIMITIVE_ID ' + node.id);
    ids.add(node.id);
  }
  for (const node of all) {
    if (!kinds.has(node.kind))
      throw Error('PRIMITIVE_KIND ' + node.kind + ': extend the primitive renderer or use a custom visual.');
    finite(node.at, node.id + '.at');
    if (node.at < visualAt || node.at > duration) throw Error('PRIMITIVE_CUE ' + node.id);
    if (node.end !== undefined) {
      finite(node.end, node.id + '.end');
      if (node.end <= node.at || node.end > duration) throw Error('PRIMITIVE_END ' + node.id);
    }
    if (node.duration !== undefined) {
      finite(node.duration, node.id + '.duration');
      if (node.duration < 0 || node.at + node.duration > duration + 0.001)
        throw Error('PRIMITIVE_DURATION ' + node.id);
    }
    for (const property of ['x', 'y', 'width', 'height'])
      if (node.layout?.[property] !== undefined) {
        const v = node.layout[property];
        finite(typeof v === 'number' ? v : v.fraction, node.id + '.' + property);
      }
    for (const relationship of ['rightOf', 'leftOf', 'above', 'below', 'alignX', 'alignY'])
      if (node.layout?.[relationship] && !ids.has(node.layout[relationship]))
        throw Error('PRIMITIVE_LAYOUT_REFERENCE ' + node.id);
    for (const reference of node.overlapWith ?? [])
      if (!ids.has(reference) || reference === node.id || !node.overlapReason?.trim())
        throw Error('INTENTIONAL_OVERLAP_CONTRACT ' + node.id);
    if (node.attachesTo) {
      const target = all.find(entry => entry.id === node.attachesTo);
      if (!target || target === node || node.at < target.at || (node.end ?? duration) > (target.end ?? duration))
        throw Error('TEXT_ATTACHMENT_CUE ' + node.id);
    }
    if (node.kind === 'image' && !localPath(node.src)) throw Error('LOCAL_IMAGE_REQUIRED ' + node.id);
    if (node.kind === 'asset' && !node.assetId && !node.objectKind) throw Error('ASSET_ID_REQUIRED ' + node.id);
    if (node.kind === 'morph' && (!node.fromPath || !node.toPath)) throw Error('MORPH_PATHS_REQUIRED ' + node.id);
    if (['text', 'label', 'card', 'badge'].includes(node.kind) && typeof node.text !== 'string' && !node.factRef)
      throw Error('PRIMITIVE_TEXT ' + node.id);
    if (node.role && !['title', 'section', 'theory', 'label', 'value', 'caption', 'annotation'].includes(node.role))
      throw Error('TEXT_ROLE ' + node.id);
    if (node.kind === 'icon' && !node.icon) throw Error('ICON_REQUIRED ' + node.id);
    const isSilhouetteName = val => /^[a-z0-9-]+$/i.test(String(val ?? '').trim());
    for (const d of [
      node.d,
      ...(node.fromPath && !isSilhouetteName(node.fromPath) ? [node.fromPath] : []),
      ...(node.toPath && !isSilhouetteName(node.toPath) ? [node.toPath] : []),
      ...(node.paths ?? []).map(p => p.d),
    ].filter(Boolean))
      if (typeof d !== 'string' || d.length > 120000 || !/^[MmLlHhVvCcSsQqTtAaZz0-9eE+.,\s-]+$/.test(d))
        throw Error('SVG_PATH_DATA ' + node.id);
    for (const color of [node.fill, node.stroke, ...(node.paths ?? []).flatMap(p => [p.fill, p.stroke])].filter(Boolean))
      if (/url\s*\(|javascript:|[<>]/i.test(color)) throw Error('LOCAL_SVG_STYLE ' + node.id);
    if (node.children && !['group', 'container', 'mask'].includes(node.kind))
      throw Error('PRIMITIVE_CHILDREN ' + node.id);
    for (const child of node.children ?? [])
      if (child.at < node.at || (node.end !== undefined && (child.end ?? duration) > node.end))
        throw Error('CHILD_CUE_OUTSIDE_PARENT ' + child.id);
    if (node.from || node.to) {
      const from = all.find(n => n.id === node.from);
      const to = all.find(n => n.id === node.to);
      if (!from || !to || from === to) throw Error('CONNECTOR_REFERENCE ' + node.id);
      if (node.at < Math.max(from.at, to.at)) throw Error('CONNECTOR_BEFORE_OBJECT ' + node.id);
    }
    if (node.binding) {
      const b = node.binding;
      if (
        !['width', 'height'].includes(b.property) ||
        !Array.isArray(b.domain) ||
        b.domain.length !== 2 ||
        !Array.isArray(b.range) ||
        b.range.length !== 2 ||
        !b.domain.every(Number.isFinite) ||
        !b.range.every(Number.isFinite) ||
        b.domain[1] <= b.domain[0] ||
        b.range.some(n => n < 0)
      )
        throw Error('DATA_BINDING_SCALE ' + node.id);
    }
    const previous = new Map();
    for (const track of node.tracks ?? []) {
      if (!properties.has(track.property)) throw Error('TRACK_PROPERTY ' + node.id);
      finite(track.at, node.id + '.track.at');
      if (track.at < node.at || track.at < (previous.get(track.property) ?? node.at) || track.at > duration)
        throw Error('TRACK_ORDER ' + node.id);
      previous.set(track.property, track.at);
      if (track.duration !== undefined) {
        finite(track.duration, node.id + '.track.duration');
        if (track.duration < 0 || track.at + track.duration > duration + 0.001)
          throw Error('TRACK_DURATION ' + node.id);
      }
      if (typeof track.to === 'number') finite(track.to, node.id + '.track.to');
      else if (!track.to?.factRef) throw Error('TRACK_TARGET ' + node.id);
      if (typeof track.to === 'number' && ['opacity', 'draw', 'highlight'].includes(track.property) && (track.to < 0 || track.to > 1))
        throw Error('TRACK_RANGE ' + node.id);
      if (typeof track.to === 'number' && ['width', 'height', 'scale', 'radius'].includes(track.property) && track.to < 0)
        throw Error('TRACK_NEGATIVE_SIZE ' + node.id);
    }
  }
  return stage;
}
