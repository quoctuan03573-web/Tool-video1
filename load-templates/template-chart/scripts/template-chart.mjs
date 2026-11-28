import {routeContinuousWorkspace} from './continuous-workspace.mjs';
if(await routeContinuousWorkspace('prepare',process.argv.slice(2)))process.exit(0);
import {normalizeCompactPlan} from './ai-context.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {segmentSubtitles} from '../src/templates/creative/template-chart/subtitles.mjs';
import {measureRhythm} from '../src/templates/creative/template-chart/rhythm.mjs';
import {verifyStorySources} from './template-chart-source-contract.mjs';
import {assertVisualStory} from '../src/templates/creative/template-chart/director.mjs';
import {resolvePlan, validatePlan} from '../src/templates/creative/template-chart/timing.mjs';
import {runStaticPreflight, applyDeterministicRepairs, formatCompactFindings} from './static-preflight.mjs';

import {buildSvgFromSpec} from '../src/templates/creative/synthetic/assetGenerator.mjs';

const packageDir = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(packageDir, '..');
const examplesDir = path.join(project, 'docs/templates/creative/template-chart-examples');
const args = process.argv.slice(2);
const flags = args.filter(arg => arg.startsWith('--'));
if (flags.some(flag => !['--demo','--legacy','--no-preflight'].includes(flag)) || new Set(flags).size!==flags.length) throw Error('Supported flags: --demo, --legacy, --no-preflight.');
const positional = args.filter(arg => !arg.startsWith('--'));
if (positional.length !== 1) throw Error('Expected exactly one video slug.');
const demo = flags.includes('--demo');
const runPreflight = !flags.includes('--no-preflight') && process.env.STATIC_PREFLIGHT !== 'off';
const [slug] = positional;
if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw Error('Usage: node scripts/template-chart.mjs <slug> [--demo]');
const base = path.join(project, 'videos', slug);
const owned = relative => {
  const target = path.resolve(base, relative);
  if (!target.startsWith(base + path.sep)) throw Error('Path outside video folder');
  let cursor = target;
  while (cursor !== path.dirname(base)) {
    if (fs.existsSync(cursor) && fs.lstatSync(cursor).isSymbolicLink()) throw Error('Video files must not be links');
    cursor = path.dirname(cursor);
  }
  return target;
};
if (demo && fs.existsSync(base) && fs.readdirSync(base).some(name=>name!=='.work')) throw Error('Demo folder contains existing content. Choose a fresh slug.');
if (!demo && !fs.existsSync(base)) throw Error('Run /gen-video setup, TTS and transcription first.');
for (const name of ['config', 'public', 'src', '.work', 'output']) fs.mkdirSync(owned(name), {recursive: true});
const planFile = owned('config/chart-plan.json');
if (demo) {
  fs.copyFileSync(path.join(examplesDir, 'storytelling-demo.json'), planFile);
  fs.writeFileSync(owned('template.txt'), 'creative/template-chart\n');
  fs.writeFileSync(owned('context.txt'), 'Visual-first storytelling examples. Silent demo with authored timings, no generated speech.\n');
}
for (const relative of ['config/chart-resolved.json', 'src/ChartRoot.tsx', 'config/capcut.json']) {
  if (fs.existsSync(owned(relative))) throw Error('Prepared output exists: ' + relative + '. Review before regenerating.');
}
const raw = normalizeCompactPlan(JSON.parse(fs.readFileSync(planFile, 'utf8').replace(/^\uFEFF/, '')));
if(raw.schemaVersion!==2&&!flags.includes('--legacy'))throw Error('New plans use schemaVersion 2 and visual direction. --legacy is only for reusing a pre-v2 authored plan.');
const timelineFile = owned('public/timeline.json');
const timeline = fs.existsSync(timelineFile) ? JSON.parse(fs.readFileSync(timelineFile, 'utf8').replace(/^\uFEFF/, '')) : {};
// A production plan must use opening checks even if its author omitted the narration kind.
const opening = raw.scenes?.[0];
if (!demo && raw.schemaVersion === 2 && opening?.narration) opening.narration.kind = 'approved';
const resolved = resolvePlan(raw, timeline);
validatePlan(resolved);
if (!demo) {
  const selected = fs.readFileSync(owned('template.txt'), 'utf8').replace(/^\uFEFF/, '').trim();
  if (selected !== 'creative/template-chart') throw Error('Prepare template-chart only for a video that selected creative/template-chart.');
  const report = JSON.parse(fs.readFileSync(owned('public/timeline.caption-check.json'), 'utf8').replace(/^\uFEFF/, ''));
  if (report.status !== 'passed' || report.verbatim !== true) throw Error('Resolve caption review before rendering chart scenes.');
  const voice = fs.readFileSync(owned('public/voice.mp3'));
  if (report.audioSha256 && report.audioSha256.toLowerCase() !== createHash('sha256').update(voice).digest('hex')) throw Error('Caption report belongs to a different narration file.');
  const duration = resolved.scenes.at(-1).start + resolved.scenes.at(-1).duration;
  if (!Number.isFinite(timeline.duration) || Math.abs(duration - timeline.duration) > 0.1) throw Error('Plan must cover the verified narration duration.');
}
const storyAudit=assertVisualStory(resolved);
if (runPreflight) {
  const inputFacts = fs.existsSync(owned('config/source-facts.json'))
    ? JSON.parse(fs.readFileSync(owned('config/source-facts.json'), 'utf8').replace(/^\uFEFF/, ''))
    : [];
  let pf = runStaticPreflight(resolved, {templateKind: 'template-chart', baseDir: base, sourceFacts: inputFacts, timeline});
  if (!pf.passed) {
    const repaired = applyDeterministicRepairs(resolved, pf);
    if (repaired.applied.length > 0) {
      Object.assign(resolved, repaired.plan);
      pf = runStaticPreflight(resolved, {templateKind: 'template-chart', baseDir: base, sourceFacts: inputFacts, timeline});
      pf.repairsApplied = repaired.applied;
    }
  }
  fs.mkdirSync(owned('.work/qa'), {recursive: true});
  fs.writeFileSync(owned('.work/qa/preflight.json'), JSON.stringify(pf, null, 2));
  if (!pf.passed) {
    throw Error('STATIC_PREFLIGHT_FAILED:\n' + formatCompactFindings(pf));
  }
}
const sourceEvidence=verifyStorySources(resolved,{demo,script:demo?undefined:JSON.parse(fs.readFileSync(owned('script/script.json'),'utf8').replace(/^\uFEFF/,'')),inputFacts:fs.existsSync(owned('config/source-facts.json'))?JSON.parse(fs.readFileSync(owned('config/source-facts.json'),'utf8').replace(/^\uFEFF/,'')):[]});
fs.writeFileSync(owned('config/visual-story-audit.json'),JSON.stringify(storyAudit,null,2));
fs.mkdirSync(owned('src/visuals'),{recursive:true});
if(demo)fs.copyFileSync(path.join(examplesDir,'CustomVisuals.tsx'),owned('src/visuals/index.tsx'));
if(!fs.existsSync(owned('src/visuals/index.tsx')))fs.writeFileSync(owned('src/visuals/index.tsx'),"import type {CustomVisuals} from '../../../../src/templates/creative/template-chart';\nexport const customVisuals:CustomVisuals={};\n");
if(resolved.publication?.syntheticContext?.channel==='description')fs.writeFileSync(owned('config/publication-context.txt'),resolved.publication.syntheticContext.text+'\n');
for (const scene of resolved.scenes) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(scene.id)) throw Error('Scene IDs used for clip filenames must contain lowercase letters, digits and hyphens.');
}
// Optional, video-owned illustrations authored by the director.
const assetSpec = owned('config/chart-assets.json');
if (fs.existsSync(assetSpec)) {
  const specs = JSON.parse(fs.readFileSync(assetSpec, 'utf8').replace(/^\uFEFF/, ''));
  if (!Array.isArray(specs) || specs.length > 32) throw Error('Expected up to 32 chart asset specs.');
  const palette = {paper:'#F6EFDF', ink:'#25352E', teal:'#287F79', blue:'#586CB3', amber:'#F3D99B', accent:'#BC623D', none:'none'};
  const color = (key, fallback) => {
    const token = key ?? fallback;
    if (!Object.hasOwn(palette, token)) throw Error('Unknown Chart color token: '+token);
    return palette[token];
  };
  const ids = new Set();
  const assets = specs.map(spec => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(spec.id) || ids.has(spec.id)) throw Error('Invalid or duplicate Chart asset ID.');
    ids.add(spec.id);
    return buildSvgFromSpec({...spec, layers:spec.layers.map(layer=>({...layer, shapes:layer.shapes.map(shape=>({
      ...shape, fill:color(shape.fill,'none'), stroke:color(shape.stroke,'ink'),
    }))}))});
  });
  fs.mkdirSync(owned('public/chart-assets'),{recursive:true});
  for (const asset of assets) fs.writeFileSync(owned('public/chart-assets/'+asset.id+'.svg'),asset.svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
}
fs.writeFileSync(owned('config/chart-resolved.json'), JSON.stringify(resolved, null, 2));
const words=(timeline.captions??[]).flatMap(cue=>cue.words);
const subtitles=segmentSubtitles(words,resolved.subtitles);
fs.writeFileSync(owned('config/chart-subtitles.json'), JSON.stringify(subtitles,null,2));
fs.writeFileSync(owned('config/chart-rhythm.json'),JSON.stringify(measureRhythm(resolved,words),null,2));
fs.writeFileSync(owned('src/ChartRoot.tsx'), fs.readFileSync(path.join(examplesDir, 'Root.tsx'), 'utf8'));
const capcut = {
  ...(resolved.schemaVersion!==2&&resolved.captionWords!==undefined?{captionWords:resolved.captionWords}:{}),
  ...(resolved.schemaVersion===2?{chartSubtitles:{groups:subtitles,mode:resolved.subtitles?.mode??'karaoke'}}:{}),
  renders: resolved.scenes.map(scene => ({
    entry: 'src/ChartRoot.tsx', compositionId: 'ChartScene',
    output: 'public/rendered/' + scene.id + '.mp4', inputProps: {sceneId: scene.id},
  })),
  scenes: resolved.scenes.map(scene => ({
    start: scene.start, media: 'public/rendered/' + scene.id + '.mp4', renderMode: 'remotion',
  })),
  theory: resolved.scenes.flatMap(scene => (scene.theory ?? []).map(block => ({
    text: block.text, start: scene.start + block.at, end: scene.start + block.end,
  }))),
};
fs.writeFileSync(owned('config/capcut.json'), JSON.stringify(capcut, null, 2));
fs.writeFileSync(owned('config/chart-preparation.json'), JSON.stringify({demo, sourceEvidence, timingEvidence: resolved.timingEvidence, scenes: resolved.scenes.length}, null, 2));
console.log(base);
console.log('Run node scripts/template-chart-verify.mjs '+slug+' before rendering. It measures native CapCut text and rejects unsafe layouts.');
if (demo) console.log('Silent illustrative demo. No generated speech or transcription approval.');
