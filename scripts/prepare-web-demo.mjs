#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {captureWeb} from './capture-web.mjs';
import {resolveTemplateCapabilities} from './capability-resolver.mjs';
import {loadLocalComponent} from './component-discovery.mjs';
import {assertLocal, videoWorkspace} from './video-workspace.mjs';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const part = /^[a-z0-9][a-z0-9-]{0,62}$/;
const moduleName = /^[A-Z][A-Za-z0-9]*\.tsx$/;
const normalizeWords = value => String(value ?? '').normalize('NFC').toLocaleLowerCase('vi')
  .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

function alignedCue(words, cue, fps) {
  const phrase = normalizeWords(cue?.phrase);
  const tokens = words.flatMap((word, index) => normalizeWords(word.word ?? word.text)
    .map(token => ({token, index})));
  if (!phrase.length) throw Error('Web demo requires an aligned cue phrase');
  const matches = tokens.filter((_, start) => phrase.every((token, offset) => token === tokens[start + offset]?.token));
  const occurrence = cue.occurrence ?? 1;
  if (!Number.isInteger(occurrence) || occurrence < 1 || (matches.length > 1 && cue.occurrence === undefined)) {
    throw Error('Specify the cue occurrence for an ambiguous phrase');
  }
  const word = words[matches[occurrence - 1]?.index];
  if (!Number.isFinite(word?.start) || word.start < 0) throw Error(`Missing aligned cue: ${cue.phrase}`);
  return {phrase: cue.phrase, occurrence, seconds: word.start, frame: Math.ceil(word.start * fps - 1e-8)};
}

function contains(outer, inner) {
  return [inner.x, inner.y, inner.width, inner.height].every(Number.isFinite) &&
    inner.width > 0 && inner.height > 0 &&
    inner.x >= outer.x && inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height;
}

export async function prepareWebDemo(root, slug) {
  const {base, publicDir} = videoWorkspace(root, slug);
  const local = relative => {
    const file = path.join(base, relative);
    assertLocal(base, file);
    return file;
  };
  const input = local('config/web-demo.json');
  if (!fs.existsSync(input)) return null;
  const video = read(local('video.json'));
  const template = resolveTemplateCapabilities(video.templateId, {projectRoot: root});
  const id = template.manifest?.templateId;
  if (!/^creative\/[a-z0-9][a-z0-9-]*$/.test(id ?? '')) throw Error('Web demo requires a registered creative template');
  const directory = path.join(root, 'src/templates', id);
  const bindingFile = path.join(directory, 'web-demo.json');
  if (!fs.existsSync(bindingFile)) throw Error(`No web demo binding installed for ${id}`);
  const binding = read(bindingFile);
  if (binding.version !== 1 || !moduleName.test(binding.renderer ?? '') ||
      !fs.existsSync(path.join(directory, binding.renderer)) ||
      !part.test(binding.focusRole ?? '') || !part.test(binding.highlightRole ?? '') ||
      binding.cueStrategy !== 'aligned-phrase' ||
      binding.capabilities?.capture !== 'web-region-capture' || binding.capabilities?.camera !== 'web-capture-camera' ||
      !['rounded-outline-trace', 'sweeping-spotlight'].includes(binding.capabilities?.highlight)) {
    throw Error('Invalid template web demo binding');
  }
  for (const capability of Object.values(binding.capabilities)) loadLocalComponent(root, capability);

  const job = read(input);
  const {captureId, fps, zoomFrames} = job;
  if (!part.test(captureId ?? '') || !Number.isInteger(fps) || fps <= 0 ||
      !Number.isInteger(zoomFrames) || zoomFrames <= 0) throw Error('Invalid web demo capture ID, FPS or zoom duration');
  const timeline = read(local('public/timeline.json'));
  if (!Array.isArray(timeline.words) || !Number.isFinite(timeline.duration) || timeline.duration <= 0) {
    throw Error('Web demo requires the aligned word timeline and its duration');
  }
  const focus = alignedCue(timeline.words, job.cues?.focus, fps);
  const highlight = alignedCue(timeline.words, job.cues?.highlight, fps);
  if (focus.frame + zoomFrames >= Math.ceil(timeline.duration * fps) ||
      highlight.frame < focus.frame || highlight.frame >= Math.ceil(timeline.duration * fps)) throw Error('Web demo cues outside the allowed scene range');

  const manifest = `public/captures/${captureId}/layout.json`;
  const saved = local(manifest);
  const reusedCapture = fs.existsSync(saved);
  const layout = reusedCapture ? read(saved) : await captureWeb(root, slug, captureId);
  const imageRelative = `captures/${captureId}/image.png`;
  const image = local(path.posix.join('public', imageRelative));
  if (layout.image?.src !== imageRelative ||
      createHash('sha256').update(fs.readFileSync(image)).digest('hex') !== layout.image.sha256) {
    throw Error('Web demo image does not match the saved layout');
  }
  const focusRegion = layout.regions[binding.focusRole];
  const highlightRegion = layout.regions[binding.highlightRole];
  const source = {width: layout.capture.width, height: layout.capture.height};
  if (!focusRegion?.capture || !highlightRegion?.capture ||
      !contains({x: 0, y: 0, ...source}, focusRegion.capture) ||
      !contains(focusRegion.capture, highlightRegion.capture)) {
    throw Error('Web demo requires a visible highlight region inside its captured focus region');
  }
  const resolved = {
    version: 1, templateId: id, capabilities: binding.capabilities, source: layout.source, captureManifest: manifest,
    renderer: path.relative(root, path.join(directory, binding.renderer)).split(path.sep).join('/'),
    camera: {
      src: imageRelative, source,
      target: focusRegion.capture, startFrame: focus.frame, endFrame: focus.frame + zoomFrames,
    },
    highlight: {effect: binding.capabilities.highlight, region: highlightRegion.capture, startFrame: highlight.frame},
    cues: {focus, highlight}, fps, labels: {focus: focusRegion.text, highlight: highlightRegion.text},
  };
  fs.writeFileSync(local('config/web-demo-resolved.json'), JSON.stringify(resolved, null, 2) + '\n');
  return {resolved, reusedCapture};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [slug, ...extra] = process.argv.slice(2);
  if (!slug || extra.length) throw Error('Usage: node scripts/prepare-web-demo.mjs <slug>');
  const result = await prepareWebDemo(path.resolve(import.meta.dirname, '..'), slug);
  console.log(JSON.stringify(result ?? {status: 'not-requested'}, null, 2));
}
