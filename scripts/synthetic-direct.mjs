import {writeCompactBrief, reuseCompactBrief, markBriefCache, normalizeCompactPlan} from './ai-context.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {configureVideoTemp} from './video-workspace.mjs';
import {auditStory} from '../src/templates/creative/synthetic/director.mjs';
import {CANONICAL_OBJECT_KINDS} from '../src/templates/creative/synthetic/semanticAssets.mjs';
import {generateCreativeDirectorBrief} from '../src/templates/creative/synthetic/storyboardPlanner.mjs';
import {getCombinedRegistryForVideo} from './synthetic-assets.mjs';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [slug, mode] = process.argv.slice(2);
if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug) || (mode && !['--audit','--full'].includes(mode)))
  throw Error('Usage: node scripts/synthetic-direct.mjs <slug> [--audit|--full]');
const ws = configureVideoTemp(project, slug);
if (!mode && reuseCompactBrief(ws.base,project)) {console.log(path.join(ws.base,'config/visual-director-brief.json'));process.exit(0);}
const read = relative => JSON.parse(fs.readFileSync(path.join(ws.base, relative), 'utf8').replace(/^\uFEFF/, ''));
fs.mkdirSync(path.join(ws.base, 'config'), {recursive: true});

const {merged: registryAssets} = getCombinedRegistryForVideo(ws.base);

if (mode === '--audit') {
  const planPath = fs.existsSync(path.join(ws.base, 'config/chart-resolved.json'))
    ? 'config/chart-resolved.json'
    : fs.existsSync(path.join(ws.base, 'config/synthetic-plan.json'))
      ? 'config/synthetic-plan.json'
      : 'config/chart-plan.json';
  const result = auditStory(normalizeCompactPlan(read(planPath)), {registryAssets});
  const file = path.join(ws.workDir, 'qa/visual-story-audit.json');
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, JSON.stringify(result, null, 2));
  console.log(file);
  if (result.status === 'failed') process.exitCode = 1;
} else {
  const script = read('script/script.json');
  const timeline = read('public/timeline.json');
  const factsFile = path.join(ws.base, 'config/source-facts.json');
  const sourceFacts = fs.existsSync(factsFile) ? read('config/source-facts.json') : [];
  const blocks = Array.isArray(script?.script) ? script.script : [];
  const directorAnalysis = generateCreativeDirectorBrief(blocks, timeline, sourceFacts, registryAssets);

  const brief = {
    schemaVersion: 2,
    template: 'creative/synthetic',
    role: 'Synthetic 2.0 AI Creative Visual Director',
    instructions:
      'Read docs/templates/creative/synthetic.md and docs/templates/creative/synthetic-visual-director.md. First generate any missingAssets via synthetic-assets.mjs --create, then author config/chart-plan.json using card-free FreeComposition, InteractiveRig, custom visuals, charts, tables, models, and real shared-element/morph/paper transitions.',
    directorAnalysis,
    inputs: {
      approvedScript: script,
      alignedTimeline: timeline,
      sourceFacts,
      availableConcreteObjects: CANONICAL_OBJECT_KINDS,
      availableDynamicAssets: registryAssets.map(a => ({id: a.id, name: a.name, kind: a.kind, parts: a.parts})),
    },
    eightStepDirectorWorkflow: [
      '1. Understand content: extract communicative intent, domain entities, relationships, and quantitative facts.',
      '2. Define visual goal: what must the viewer immediately grasp within 1.5s?',
      '3. Propose visual forms: concrete object simulation, custom SVG device/mechanism, free metaphor composition, interactive table, chart, or path model.',
      '4. Generate missing assets: NEVER substitute unrelated catalog icons — create bespoke SVG/React assets via synthetic-assets.mjs.',
      '5. Build Visual Storyboard: define visual beats (purpose, at, objects, action, beforeState, afterState).',
      '6. Synchronize Animation Timeline: align micro-beats (0.35s-1.2s) and physical interactions to word-level timestamps.',
      '7. Compose Free Visual Stage: card-free layout on warm paper (#F6EFDF) reserving cards only when grouping helps.',
      '8. Choose Semantic Scene Transitions: shared-element flight, object-morph, object-to-chart, camera-zoom, or tactile paper transitions.',
    ],
    deliverables: [
      'public/assets/generated/*.svg + src/generatedAssets.ts (whenever missingAssets is non-empty)',
      'config/chart-plan.json',
      'config/source-facts.json',
      'src/visuals/index.tsx (optional custom React visuals)',
    ],
  };
  const output = path.join(ws.base, 'config/visual-director-brief.json');
  if (mode === '--full') fs.writeFileSync(output, JSON.stringify(brief,null,2));
  else writeCompactBrief(ws.base, project, brief);
  const needsFile = path.join(ws.base, 'config/asset-needs.json');
  fs.writeFileSync(
    needsFile,
    JSON.stringify({slug, missing: directorAnalysis.missingAssets, registryCount: registryAssets.length}, null, 2),
  );
  console.log(output);
}

if (!mode) markBriefCache(ws.base,project);
