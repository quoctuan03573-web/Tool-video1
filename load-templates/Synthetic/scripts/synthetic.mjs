import {routeContinuousWorkspace} from './continuous-workspace.mjs';
if(await routeContinuousWorkspace('prepare',process.argv.slice(2)))process.exit(0);
import {normalizeCompactPlan} from './ai-context.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {segmentSubtitles} from '../src/templates/creative/synthetic/subtitles.mjs';
import {measureRhythm} from '../src/templates/creative/synthetic/rhythm.mjs';
import {verifyStorySources} from './template-chart-source-contract.mjs';
import {assertVisualStory} from '../src/templates/creative/synthetic/director.mjs';
import {resolvePlan, validatePlan} from '../src/templates/creative/synthetic/timing.mjs';
import {auditVideoVisualsDir} from '../src/templates/creative/synthetic/componentSafety.mjs';
import {getCombinedRegistryForVideo, runSyntheticAssetsCli, writeGeneratedAssetsModule} from './synthetic-assets.mjs';
import {runStaticPreflight, applyDeterministicRepairs, formatCompactFindings} from './static-preflight.mjs';

const packageDir = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(packageDir, '..');
const examplesDir = path.join(project, 'docs/templates/creative/synthetic-examples');
const args = process.argv.slice(2);

let demoFile = 'test-a-spss.json';
const filteredArgs = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--test') {
    const val = args[i + 1];
    if (!val) throw Error('Missing value for --test');
    demoFile = val.endsWith('.json') ? val : `${val}.json`;
    i++;
  } else {
    filteredArgs.push(args[i]);
  }
}

const flags = filteredArgs.filter(arg => arg.startsWith('--'));
if (flags.some(flag => !['--demo', '--force', '--no-preflight'].includes(flag)) || new Set(flags).size !== flags.length)
  throw Error('Supported flags: --demo, --test <file>, --force, --no-preflight.');
const positional = filteredArgs.filter(arg => !arg.startsWith('--'));
if (positional.length !== 1) throw Error('Expected exactly one video slug.');
const demo = flags.includes('--demo');
const force = flags.includes('--force');
const runPreflight = !flags.includes('--no-preflight') && process.env.STATIC_PREFLIGHT !== 'off';
const [slug] = positional;
if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug))
  throw Error('Usage: node scripts/synthetic.mjs <slug> [--demo] [--test <name>] [--force]');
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

if (demo && !force && fs.existsSync(base) && fs.readdirSync(base).some(name => name !== '.work'))
  throw Error('Demo folder contains existing content. Choose a fresh slug or pass --force.');
if (!demo && !fs.existsSync(base)) throw Error('Run /gen-video setup, TTS and transcription first.');

for (const name of ['config', 'public', 'src', '.work', 'output']) fs.mkdirSync(owned(name), {recursive: true});

const planFile = fs.existsSync(owned('config/synthetic-plan.json'))
  ? owned('config/synthetic-plan.json')
  : owned('config/chart-plan.json');

if (demo) {
  const sourceDemo = path.join(examplesDir, demoFile);
  if (!fs.existsSync(sourceDemo)) throw Error(`Demo file not found: ${sourceDemo}`);
  fs.copyFileSync(sourceDemo, owned('config/chart-plan.json'));
  const companionAssets = sourceDemo.replace(/\.json$/i, '.assets.json');
  if (fs.existsSync(companionAssets)) {
    runSyntheticAssetsCli([slug, '--create', companionAssets]);
  }
  fs.writeFileSync(owned('template.txt'), 'creative/synthetic\n');
  fs.writeFileSync(owned('context.txt'), `Synthetic 2.0 visual storytelling test (${demoFile}).\n`);
}

const priorPrepFile = owned('config/chart-preparation.json');
const priorPrep = fs.existsSync(priorPrepFile)
  ? JSON.parse(fs.readFileSync(priorPrepFile, 'utf8').replace(/^\uFEFF/, ''))
  : {};
const effectiveDemo = demo || (force && priorPrep.demo === true && !fs.existsSync(owned('public/voice.mp3')));

if (!force) {
  for (const relative of ['config/chart-resolved.json', 'src/ChartRoot.tsx', 'config/capcut.json']) {
    if (fs.existsSync(owned(relative)))
      throw Error('Prepared output exists: ' + relative + '. Review before regenerating or pass --force.');
  }
}

const raw = normalizeCompactPlan(JSON.parse(fs.readFileSync(planFile, 'utf8').replace(/^\uFEFF/, '')));
if (raw.schemaVersion !== 2) throw Error('Synthetic plans require schemaVersion: 2.');
const timelineFile = owned('public/timeline.json');
const timeline = fs.existsSync(timelineFile)
  ? JSON.parse(fs.readFileSync(timelineFile, 'utf8').replace(/^\uFEFF/, ''))
  : {};
// A production plan must use opening checks even if its author omitted the narration kind.
const opening = raw.scenes?.[0];
if (!effectiveDemo && raw.schemaVersion === 2 && opening?.narration) opening.narration.kind = 'approved';
const resolved = resolvePlan(raw, timeline);
validatePlan(resolved);

if (!effectiveDemo) {
  const selected = fs.readFileSync(owned('template.txt'), 'utf8').replace(/^\uFEFF/, '').trim();
  if (!['creative/synthetic', 'Synthetic', 'synthetic'].includes(selected))
    throw Error('Prepare Synthetic only for a video that selected creative/synthetic or Synthetic.');
  const report = JSON.parse(fs.readFileSync(owned('public/timeline.caption-check.json'), 'utf8').replace(/^\uFEFF/, ''));
  const captionOk =
    report.verbatim === true &&
    (report.missing ?? 0) === 0 &&
    (report.extra ?? 0) === 0 &&
    (report.uncertain ?? 0) === 0 &&
    (report.status === undefined || report.status === 'passed');
  if (!captionOk)
    throw Error('Resolve caption review before rendering Synthetic scenes.');
  const voice = fs.readFileSync(owned('public/voice.mp3'));
  if (report.audioSha256 && report.audioSha256.toLowerCase() !== createHash('sha256').update(voice).digest('hex'))
    throw Error('Caption report belongs to a different narration file.');
  const duration = resolved.scenes.at(-1).start + resolved.scenes.at(-1).duration;
  if (!Number.isFinite(timeline.duration) || Math.abs(duration - timeline.duration) > 0.1)
    throw Error('Plan must cover the verified narration duration.');
}

// Validate custom components & generated SVG/raster registry coverage BEFORE bundling
fs.mkdirSync(owned('src/visuals'), {recursive: true});
if (effectiveDemo && fs.existsSync(path.join(examplesDir, 'CustomVisuals.tsx'))) {
  fs.copyFileSync(path.join(examplesDir, 'CustomVisuals.tsx'), owned('src/visuals/index.tsx'));
}
if (!fs.existsSync(owned('src/visuals/index.tsx'))) {
  fs.writeFileSync(
    owned('src/visuals/index.tsx'),
    "import type {CustomVisuals} from '../../../../src/templates/creative/synthetic';\nexport const customVisuals:CustomVisuals={};\n",
  );
}
auditVideoVisualsDir(base);

const {merged: registryAssets} = getCombinedRegistryForVideo(base);
writeGeneratedAssetsModule(base, registryAssets);

if (runPreflight) {
  const inputFacts = fs.existsSync(owned('config/source-facts.json'))
    ? JSON.parse(fs.readFileSync(owned('config/source-facts.json'), 'utf8').replace(/^\uFEFF/, ''))
    : [];
  let pf = runStaticPreflight(resolved, {templateKind: 'synthetic', baseDir: base, registryAssets, sourceFacts: inputFacts, timeline});
  if (!pf.passed) {
    const repaired = applyDeterministicRepairs(resolved, pf);
    if (repaired.applied.length > 0) {
      Object.assign(resolved, repaired.plan);
      pf = runStaticPreflight(resolved, {templateKind: 'synthetic', baseDir: base, registryAssets, sourceFacts: inputFacts, timeline});
      pf.repairsApplied = repaired.applied;
    }
  }
  fs.mkdirSync(owned('.work/qa'), {recursive: true});
  fs.writeFileSync(owned('.work/qa/preflight.json'), JSON.stringify(pf, null, 2));
  if (!pf.passed) {
    throw Error('STATIC_PREFLIGHT_FAILED:\n' + formatCompactFindings(pf));
  }
}

const storyAudit = assertVisualStory(resolved, {registryAssets});
const sourceEvidence = verifyStorySources(resolved, {
  demo: effectiveDemo,
  script: effectiveDemo ? undefined : JSON.parse(fs.readFileSync(owned('script/script.json'), 'utf8').replace(/^\uFEFF/, '')),
  inputFacts: fs.existsSync(owned('config/source-facts.json'))
    ? JSON.parse(fs.readFileSync(owned('config/source-facts.json'), 'utf8').replace(/^\uFEFF/, ''))
    : [],
});

fs.writeFileSync(owned('config/visual-story-audit.json'), JSON.stringify(storyAudit, null, 2));
if (resolved.publication?.syntheticContext?.channel === 'description') {
  fs.writeFileSync(owned('config/publication-context.txt'), resolved.publication.syntheticContext.text + '\n');
}
for (const scene of resolved.scenes) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(scene.id))
    throw Error('Scene IDs used for clip filenames must contain lowercase letters, digits and hyphens.');
}
fs.writeFileSync(owned('config/chart-resolved.json'), JSON.stringify(resolved, null, 2));
const words = (timeline.captions ?? []).flatMap(cue => cue.words);
const subtitles = segmentSubtitles(words, resolved.subtitles);
fs.writeFileSync(owned('config/chart-subtitles.json'), JSON.stringify(subtitles, null, 2));
fs.writeFileSync(owned('config/chart-rhythm.json'), JSON.stringify(measureRhythm(resolved, words), null, 2));
fs.writeFileSync(owned('src/ChartRoot.tsx'), fs.readFileSync(path.join(examplesDir, 'Root.tsx'), 'utf8'));

const audioFile = fs.existsSync(owned('public/voice.mp3')) ? 'voice.mp3' : null;
fs.writeFileSync(
  owned('config/chart-preparation.json'),
  JSON.stringify(
    {
      demo: effectiveDemo,
      template: 'creative/synthetic',
      audioFile,
      registryAssetCount: registryAssets.length,
      sourceEvidence,
      timingEvidence: resolved.timingEvidence,
      scenes: resolved.scenes.length,
    },
    null,
    2,
  ),
);

const capcut = {
  chartSubtitles: {groups: subtitles, mode: resolved.subtitles?.mode ?? 'karaoke'},
  renders: resolved.scenes.map(scene => ({
    entry: 'src/ChartRoot.tsx',
    compositionId: 'ChartScene',
    output: 'public/rendered/' + scene.id + '.mp4',
    inputProps: {sceneId: scene.id},
  })),
  scenes: resolved.scenes.map(scene => ({
    start: scene.start,
    media: 'public/rendered/' + scene.id + '.mp4',
    renderMode: 'remotion',
    transition: scene.transition?.kind ?? null,
  })),
  theory: resolved.scenes.flatMap(scene =>
    (scene.theory ?? []).map(block => ({
      text: block.text,
      start: scene.start + block.at,
      end: scene.start + block.end,
    })),
  ),
};
fs.writeFileSync(owned('config/capcut.json'), JSON.stringify(capcut, null, 2));
console.log(base);
console.log('Run node scripts/synthetic-verify.mjs ' + slug + ' before rendering.');
