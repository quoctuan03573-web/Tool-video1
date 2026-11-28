import fs from 'node:fs';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {assertLocal} from './video-workspace.mjs';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const hash = value => createHash('sha256').update(value).digest('hex');
const editable = 'web-demo-spotlight';
const ownKeys = (obj, names) => obj && !Array.isArray(obj) &&
  Object.keys(obj).length === names.length && names.every(key => Object.hasOwn(obj, key));

export function loadWorkbenchProject(ws, video) {
  const filename = path.join(ws.base, 'config/workbench.json');
  assertLocal(ws.base, filename);
  if (video.workbench?.adapter !== editable) {
    if (fs.existsSync(filename)) throw Error('Workbench edits require a supported video adapter');
    return null;
  }
  const specFile = path.join(ws.base, 'spec.json');
  const timelineFile = path.join(ws.publicDir, 'timeline.json');
  for (const file of [specFile, timelineFile]) assertLocal(ws.base,file);
  const spec = read(specFile);
  const timeline = read(timelineFile);
  const scene = spec.webDemo;
  const fps = scene?.fps;
  const frames = Math.round(timeline.duration * fps);
  const {width = 1080, height = 1920} = video.workbench;
  if (video.workbench.version !== 1 || scene?.highlight?.effect !== 'sweeping-spotlight' ||
      !/^src\/templates\/[a-z0-9/-]+\/[A-Z][A-Za-z0-9]*\.tsx$/.test(scene.renderer ?? '') ||
      !/^captures\/[a-z0-9-]+\/image\.png$/.test(scene.camera?.src ?? '') ||
      !Number.isInteger(fps) || fps < 1 || !Number.isInteger(frames) || frames < 30 ||
      width !== 1080 || height !== 1920 || !Array.isArray(timeline.captions)) {
    throw Error('Unsupported Workbench web demo or timeline');
  }
  const baseHash = hash(JSON.stringify([spec, timeline]));
  const defaults = {startFrame: scene.highlight.startFrame, dim: scene.highlight.dim ?? 0.36};
  const minStart = Math.max(0, scene.camera.endFrame);
  const maxStart = frames - 30;
  function validate(values, limits = {minStart, maxStart}) {
    if (!ownKeys(values, ['startFrame', 'dim']) || !Number.isInteger(values.startFrame) ||
        values.startFrame < limits.minStart || values.startFrame > limits.maxStart ||
        !Number.isFinite(values.dim) || values.dim < 0.1 || values.dim > 0.65) {
      throw Error('Spotlight cue must fit after camera motion; dim must be 0.10–0.65');
    }
  }
  // Existing authoring can overlap the zoom; the editor preserves this default.
  const minimum = Math.min(minStart, defaults.startFrame);
  const limits = {minStart: minimum, maxStart, minDim: 0.1, maxDim: 0.65};
  validate(defaults, limits);
  const saved = fs.existsSync(filename) ? read(filename) : null;
  if (saved) {
    if (!ownKeys(saved, ['version', 'adapter', 'baseHash', 'revision', 'spotlight']) ||
        saved.version !== 1 || saved.adapter !== editable || saved.baseHash !== baseHash ||
        !Number.isSafeInteger(saved.revision) || saved.revision < 1) throw Error('Workbench edits do not match this source spec or version');
    validate(saved.spotlight, limits);
  }
  return {filename, saved, baseHash, defaults, limits, width, height, fps, frames,
    title: spec.title, scene, captions: timeline.captions, validate};
}

export function workbenchRenderProps(project) {
  if (!project) return {};
  const spotlight = project.saved?.spotlight;
  const base = project.scene;
  return {spec: spotlight ? {...base, highlight: {...base.highlight, ...spotlight}} : base,
    captions: project.captions, title: project.title};
}

export function saveWorkbenchProject(ws, video, request) {
  const project = loadWorkbenchProject(ws, video);
  if (!project || !ownKeys(request, ['baseHash', 'revision', 'spotlight'])) throw Error('Malformed Workbench edit');
  project.validate(request.spotlight, project.limits);
  const {filename, baseHash} = project;
  fs.mkdirSync(path.dirname(filename), {recursive: true});
  // The slug has one local server. Validation and atomic replace run in one
  // synchronous request so two browser tabs cannot both save the same revision.
  if (request.baseHash !== baseHash || request.revision !== (project.saved?.revision ?? 0)) {
    const error = Error('Bản chỉnh sửa đã thay đổi. Tải lại trước khi lưu.');
    error.code = 'WORKBENCH_CONFLICT';
    throw error;
  }
  const saved = {version: 1, adapter: editable, baseHash, revision: request.revision + 1, spotlight: request.spotlight};
  const pending = filename + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(pending, JSON.stringify(saved, null, 2) + '\n', {flag: 'wx'});
    fs.renameSync(pending, filename);
  } finally {
    if (fs.existsSync(pending)) fs.unlinkSync(pending);
  }
  return saved;
}
