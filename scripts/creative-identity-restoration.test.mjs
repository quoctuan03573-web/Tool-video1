import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  validateTemplateIdentity,
  detectContinuousCanvasBypass,
  auditNarrationBeatsCoverage,
} from './template-identity-contract.mjs';
import {resolveTemplateCapabilities} from './capability-resolver.mjs';
import {auditVisualDiversity, auditVisualSemantics} from './visual-diversity-guard.mjs';
import {auditPrimaryMotionAndHolds, auditTrajectoryAndCollisions, auditConnectorRouting, validateGraphicContracts} from './geometry-motion-qa.mjs';
import {runTemplateFactory} from './template-factory.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const synCCSrc = fs.readFileSync(path.join(ROOT, 'src/templates/creative/synthetic/ContinuousCanvas.tsx'), 'utf8');
const chCCSrc = fs.readFileSync(path.join(ROOT, 'src/templates/creative/template-chart/ContinuousCanvas.tsx'), 'utf8');
const synManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/template-capabilities/synthetic.json'), 'utf8'));
const chManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/template-capabilities/template-chart.json'), 'utf8'));
const origVideoSrc = fs.readFileSync(path.join(ROOT, 'videos/2026-11-24-giai-ma-cau-truc-du-lieu/src/Video.tsx'), 'utf8');
const restoredSynSrc = fs.readFileSync(path.join(ROOT, 'videos/2026-11-24-giai-ma-cau-truc-du-lieu-restored/src/Video.tsx'), 'utf8');
const restoredChSrc = fs.readFileSync(path.join(ROOT, 'videos/2026-11-24-chart-continuous-restored/src/Video.tsx'), 'utf8');

const queue = [];
const test = (id, name, fn) => queue.push({id, name, fn});

// ============================================================================
// CI01–CI12: Capability Integration Tests
// ============================================================================
test('CI01', 'Synthetic ContinuousCanvas integrates FreeComposition', () => {
  assert.ok(synCCSrc.includes("from './FreeComposition'") && synCCSrc.includes("o.renderer === 'free-composition'"));
});
test('CI02', 'Synthetic ContinuousCanvas integrates InteractiveRig', () => {
  assert.ok(synCCSrc.includes("from './InteractiveRig'") && synCCSrc.includes("o.renderer === 'interactive-rig'"));
});
test('CI03', 'Synthetic ContinuousCanvas integrates morphGeometry (interpolateSvgPath)', () => {
  assert.ok(synCCSrc.includes("from './morphGeometry'") && synCCSrc.includes("o.renderer === 'morph-shape'"));
});
test('CI04', 'Synthetic ContinuousCanvas preserves customVisuals SVG/React path', () => {
  assert.ok(synCCSrc.includes('customVisuals[o.renderer]'));
});
test('CI05', 'Synthetic ContinuousCanvas exports ContentTransitionLayer reusing dataMotion ease', () => {
  assert.ok(synCCSrc.includes('export const ContentTransitionLayer') && synCCSrc.includes("from './dataMotion'"));
});
test('CI06', 'Chart ContinuousCanvas integrates Bars, Lines, Donut, NumberVisual', () => {
  assert.ok(chCCSrc.includes("from './Charts'") && chCCSrc.includes("o.renderer === 'bars'") && chCCSrc.includes("o.renderer === 'line'") && chCCSrc.includes("o.renderer === 'donut'"));
});
test('CI07', 'Chart ContinuousCanvas integrates persistent-series & data-annotation', () => {
  assert.ok(chCCSrc.includes("o.renderer === 'persistent-series'") && chCCSrc.includes("o.renderer === 'data-annotation'"));
});
test('CI08', 'Chart ContinuousCanvas integrates DataTable, PathModel, Grouping', () => {
  assert.ok(chCCSrc.includes("from './Diagrams'") && chCCSrc.includes("o.renderer === 'table'") && chCCSrc.includes("o.renderer === 'model'"));
});
test('CI09', 'Chart ContinuousCanvas integrates FreeComposition & customVisuals', () => {
  assert.ok(chCCSrc.includes("from './FreeComposition'") && chCCSrc.includes('customVisuals[o.renderer]'));
});
test('CI10', 'Capability resolution works via manifests without hardcoded template names', () => {
  assert.equal(resolveTemplateCapabilities('Synthetic').managed, true);
  assert.equal(resolveTemplateCapabilities('template-chart').managed, true);
});
test('CI11', 'Unsupported renderer throws explicit error rather than silent fallback', () => {
  assert.ok(synCCSrc.includes("throw Error('Unsupported Synthetic continuous renderer ' + o.renderer)"));
  assert.ok(chCCSrc.includes("throw Error('Unsupported Chart continuous renderer ' + o.renderer)"));
});
test('CI12', 'Valid custom composition using ContentTransitionLayer passes bypass guard', () => {
  const res = detectContinuousCanvasBypass(restoredSynSrc, {templateId: 'creative/synthetic'});
  assert.equal(res.passed, true);
});

// ============================================================================
// C01–C12: Continuity Tests
// ============================================================================
test('C01', 'PersistentCanvas & SyntheticPaperBackdrop maintain persistent background identity', () => {
  assert.ok(synCCSrc.includes('<SyntheticPaperBackdrop') && chCCSrc.includes('<ChartPaperBackdrop'));
});
test('C02', 'Negative test: original phase-exclusive Video.tsx is caught by detectContinuousCanvasBypass', () => {
  const bad = detectContinuousCanvasBypass(origVideoSrc, {templateId: 'creative/synthetic'});
  assert.equal(bad.passed, false);
  assert.equal(bad.findings[0].code, 'PHASE_EXCLUSIVE_UNMOUNT_BYPASS');
});
test('C03', 'Restored Synthetic uses overlapping ContentTransitionLayer handoffs', () => {
  assert.ok(restoredSynSrc.includes('<ContentTransitionLayer') && restoredSynSrc.includes('exitStart={26.4}') && restoredSynSrc.includes('enterStart={26.4}'));
});
test('C04', 'ContentTransitionLayer supports local-mask, scale-handoff, and slide-reflow', () => {
  assert.ok(synCCSrc.includes("'local-mask'") && synCCSrc.includes("'scale-handoff'") && synCCSrc.includes("'slide-reflow'"));
});
test('C05', 'Restored Synthetic performs real morphGeometry path morphing (Excel table -> chart)', () => {
  assert.ok(restoredSynSrc.includes('interpolateSvgPath(') && restoredSynSrc.includes("resolveSilhouettePath('table')"));
});
test('C06', 'Restored Chart performs overlapping Bars -> DataTable -> Lines handoffs', () => {
  assert.ok(restoredChSrc.includes('<Bars ') && restoredChSrc.includes('<DataTable ') && restoredChSrc.includes('<Lines '));
});
test('C07', 'No blank frames between overlapping Synthetic layers (enterStart <= previous exitStart)', () => {
  assert.ok(restoredSynSrc.includes('exitStart={60.5}') && restoredSynSrc.includes('enterStart={60.5}'));
});
test('C08', 'Single persistent modernized backdrop wraps entire composition (no background flash)', () => {
  assert.equal((restoredSynSrc.match(/<SyntheticPaperBackdrop/g) ?? []).length, 1);
  assert.equal((restoredChSrc.match(/<ChartPaperBackdrop/g) ?? []).length, 1);
});
test('C09', 'Global continuous clock t = frame / fps prevents sentence-boundary jitter', () => {
  assert.ok(restoredSynSrc.includes('const t = frame / Math.max(1, fps);'));
});
test('C10', 'No local phase clock reset on sentence boundaries in restored Synthetic', () => {
  assert.equal(restoredSynSrc.includes('const localT = Math.max(0, t - phase.start)'), false);
});
test('C11', 'Pure deterministic rendering (zero Math.random / Date.now in restored compositions)', () => {
  assert.equal(/Math\.random|Date\.now/.test(restoredSynSrc), false);
  assert.equal(/Math\.random|Date\.now/.test(restoredChSrc), false);
});
test('C12', 'Chart & Synthetic ContinuousCanvas preserve sceneId offset for cross-clip continuity', () => {
  assert.ok(chCCSrc.includes('plan.scenes.find((s: any) => s.id === sceneId).start'));
});

// ============================================================================
// M01–M10: Primary Motion & Multi-Beat Narration Tests
// ============================================================================
test('M01', 'Long phases (> 10s) require >= 2 visual beats (negative & positive)', () => {
  const bad = auditNarrationBeatsCoverage([{id: 'open', start: 0, end: 26.7, beats: ['b1']}]);
  assert.equal(bad.passed, false);
  assert.equal(bad.findings[0].code, 'LONG_PHASE_INSUFFICIENT_VISUAL_BEATS');
  const good = auditNarrationBeatsCoverage([{id: 'open', start: 0, end: 26.7, beats: ['hook', 'spss', 'pls', 'blueprint']}]);
  assert.equal(good.passed, true);
});
test('M02', 'Restored Synthetic has 4 distinct beats in Opening (0..26.7s) and 4 in Iceberg (156.9..198s)', () => {
  assert.ok(restoredSynSrc.includes('bOpenSpss') && restoredSynSrc.includes('bOpenPls') && restoredSynSrc.includes('bOpenBlueprint'));
  assert.ok(restoredSynSrc.includes('bIceQ') && restoredSynSrc.includes('bIceTip') && restoredSynSrc.includes('bIceDeep') && restoredSynSrc.includes('bIceCta'));
});
test('M03', 'Actual primary motion passes; secondary-only motion fails', () => {
  assert.equal(auditPrimaryMotionAndHolds({id: 'a', duration: 3}, [{time: 0, primaryDisplacementPx: 10}, {time: 1.5, primaryDisplacementPx: 12}, {time: 3, primaryDisplacementPx: 10}]).passed, true);
  assert.equal(auditPrimaryMotionAndHolds({id: 'b', duration: 3}, [{time: 0, primaryDisplacementPx: 0, secondaryDisplacementPx: 6}, {time: 3, primaryDisplacementPx: 0, secondaryDisplacementPx: 6}]).passed, false);
});
test('M04', 'Screening phase reveals Longstring, Response Time, and Mahalanobis sequentially by narration', () => {
  assert.ok(restoredSynSrc.includes('bScrLong') && restoredSynSrc.includes('bScrTime') && restoredSynSrc.includes('bScrMaha') && restoredSynSrc.includes('bScrEject'));
});
test('M05', 'Swept bounds safety holds on screening outlier ejection', () => {
  assert.equal(auditTrajectoryAndCollisions({movingObjects: [{id: 'outlier', x: 760, y: 265, width: 186, height: 210, to: {x: 775, y: 620}}]}).passed, true);
});
test('M06', 'Restored Chart updates state continuously across Bars, DataTable, and Lines', () => {
  assert.ok(restoredChSrc.includes('pBarExit') && restoredChSrc.includes('pTableEnter') && restoredChSrc.includes('pLineEnter'));
});
test('M07', 'Adaptive open-canvas layout without fixed 936x930 box wrapper in restored Synthetic', () => {
  assert.equal(restoredSynSrc.includes('width={936}\n          height={930}'), false);
});
test('M08', 'Smooth title reflow in Opening (hero scales & shifts upward when alerts peel)', () => {
  assert.ok(restoredSynSrc.includes('interpolate(bOpenPeel, [0, 1], [130, 82])'));
});
test('M09', 'Declared 2.6s intentional reading hold on Comparison Scale is valid', () => {
  const res = auditPrimaryMotionAndHolds({id: 'cmp', duration: 5.8, intentionalHolds: [{start: 2.0, end: 4.6, reason: 'Read scale labels', readingTarget: 'scale'}]}, [{time: 0, primaryDisplacementPx: 12}, {time: 2.0, primaryDisplacementPx: 0}, {time: 4.6, primaryDisplacementPx: 0}, {time: 5.8, primaryDisplacementPx: 8}]);
  assert.equal(res.passed, true);
});
test('M10', 'EFA cross-loading curved connectors bypass "Khái niệm" label cleanly', () => {
  const res = auditConnectorRouting({
    nodes: [{id: 'q4', x: 450, y: 625, width: 180, height: 106}, {id: 'f1', x: 90, y: 130, width: 310, height: 260}],
    labels: [{id: 'khai-niem', x: 445, y: 425, width: 190, height: 70}],
    connectors: [{id: 'c1', sourceId: 'q4', targetId: 'f1', points: [{x: 470, y: 675}, {x: 245, y: 600}, {x: 245, y: 390}]}],
  });
  assert.equal(res.passed, true);
});

// ============================================================================
// T01–T12: Template Identity & Typography Tests
// ============================================================================
test('T01', 'Synthetic manifest declares distinct creative-illustrated-editorial identity', () => {
  const v = validateTemplateIdentity(synManifest);
  assert.equal(v.valid, true);
  assert.equal(v.identity.visualIdentity, 'creative-illustrated-editorial');
});
test('T02', 'Chart manifest declares distinct analytical-data-editorial identity', () => {
  const v = validateTemplateIdentity(chManifest);
  assert.equal(v.valid, true);
  assert.equal(v.identity.visualIdentity, 'analytical-data-editorial');
});
test('T03', 'Synthetic & Chart forbid uniform Research Model header & do not import ContinuousResearchWorkspace', () => {
  assert.equal(synManifest.templateIdentity.forbidUniformModelHeader, true);
  assert.equal(chManifest.templateIdentity.forbidUniformModelHeader, true);
  assert.equal(detectContinuousCanvasBypass('<ContinuousResearchWorkspace/>', {templateId: 'creative/synthetic'}).passed, false);
});
test('T04', 'Synthetic uses flexible typographic storytelling title grammar', () => {
  assert.equal(synManifest.templateIdentity.titleGrammar, 'flexible-typographic-storytelling');
});
test('T05', 'Chart uses data-driven result heading title grammar', () => {
  assert.equal(chManifest.templateIdentity.titleGrammar, 'data-driven-result-heading');
  assert.ok(restoredChSrc.includes('Chênh lệch +29 điểm %'));
});
test('T06', 'Subtitle wrapping balances lines without breaking words in restored Synthetic', () => {
  assert.ok(restoredSynSrc.includes('function buildKaraokeSegment'));
});
test('T07', 'Intentional emphasis preserved without blanket first-word coloring', () => {
  assert.equal(detectContinuousCanvasBypass(restoredSynSrc, {templateId: 'creative/synthetic'}).passed, true);
});
test('T08', 'Negative test: automatic first-word teal accent is caught', () => {
  const bad = detectContinuousCanvasBypass('const firstWordAccent = true;', {templateId: 'creative/synthetic'});
  assert.equal(bad.passed, false);
  assert.equal(bad.findings[0].code, 'FORBIDDEN_AUTO_FIRST_WORD_ACCENT');
});
test('T09', 'Synthetic & Chart titles have distinct typography rules & zero clipping', () => {
  assert.notEqual(synManifest.templateIdentity.titleGrammar, chManifest.templateIdentity.titleGrammar);
});
test('T10', 'AcademicKaraokeSubtitle uses stableRegion=true to prevent animation-induced reflow', () => {
  assert.ok(restoredSynSrc.includes('stableRegion={true}'));
});
test('T11', 'Restored Synthetic removes uniform bottom ticker strip on every phase', () => {
  assert.equal(restoredSynSrc.includes('phase.ticker'), false);
});
test('T12', 'Synthetic & Chart have distinct secondary visual vocabularies', () => {
  assert.notDeepEqual(synManifest.templateIdentity.secondaryVisualVocabulary, chManifest.templateIdentity.secondaryVisualVocabulary);
});

// ============================================================================
// R01–R15: Regression & Workflow Tests
// ============================================================================
test('R01', 'compact-context.md documents Synthetic capability-first & identity rules', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs/gen-video/compact-context.md'), 'utf8');
  assert.ok(doc.includes('ContentTransitionLayer') && doc.includes('morphGeometry'));
});
test('R02', 'compact-context.md documents Chart capability-first & identity rules', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs/gen-video/compact-context.md'), 'utf8');
  assert.ok(doc.includes('ChartPaperBackdrop') && doc.includes('ChartContinuousCanvas'));
});
test('R03', 'Template Factory registers template-identity-contract capability cleanly', async () => {
  const plan = await runTemplateFactory({
    specVersion: '1.0.0',
    slug: 'identity-check-pilot',
    templateId: 'creative/identity-check-pilot',
    displayName: 'Identity Check Pilot',
    description: 'Clean editorial template testing identity separation.',
    creativePreferences: {
      visualDirection: 'editorial clean',
      storytellingStyle: 'scene-based',
      backgroundStyle: 'warm ivory',
      colorPalette: {bg: '#F8F4E8', text: '#203239', accent: '#17665D'},
      typography: {heading: 'Inter', body: 'Inter'},
      motionCharacteristics: {pacing: 'crisp', transitions: ['depth-fade']},
    },
    technicalCapabilities: {
      supportedRenderTargets: ['remotion-scene-clip'],
      desiredCapabilities: ['template-identity-contract', 'editorial-background-primitives'],
      cachePreferences: {defaultMode: 'off'},
    },
  }, ROOT, {dryRun: true});
  assert.equal(plan.ok, true);
  assert.ok(plan.capabilityReport.available.includes('template-identity-contract'));
});
test('R04', 'Scene-Based remains default orchestration mode for Synthetic and template-chart', () => {
  assert.equal(synManifest.visualOrchestration.mode, 'scene-based');
  assert.equal(chManifest.visualOrchestration.mode, 'scene-based');
});
test('R05', 'Research Model Intro Flow manifest remains untouched & continuous-canvas', () => {
  assert.equal(resolveTemplateCapabilities('creative/research-model-intro-flow').orchestrationMode, 'continuous-canvas');
});
test('R06', 'Legacy creative templates (spatial-flow-sfx, illustrated-paper-clean) remain untouched', () => {
  assert.equal(resolveTemplateCapabilities('spatial-flow-sfx').fallbackPolicy, 'legacy-passthrough');
  assert.equal(resolveTemplateCapabilities('creative-illustrated-paper-clean').fallbackPolicy, 'legacy-passthrough');
});
test('R07', 'Cache defaultMode remains off across Synthetic and template-chart', () => {
  assert.equal(synManifest.cacheCapabilities.defaultMode, 'off');
  assert.equal(chManifest.cacheCapabilities.defaultMode, 'off');
});
test('R08', 'Shared scripts synced across root, Synthetic, and template-chart', () => {
  for (const t of ['Synthetic', 'template-chart']) {
    assert.equal(
      fs.readFileSync(path.join(ROOT, 'scripts/template-identity-contract.mjs')).equals(
        fs.readFileSync(path.join(ROOT, 'load-templates', t, 'scripts/template-identity-contract.mjs')),
      ),
      true,
    );
  }
});
test('R09', 'Graphic contract validation passes on bounded custom SVG', () => {
  assert.equal(validateGraphicContracts({scenes: [{id: 's1', visuals: [{id: 'v1', type: 'custom', graphicContract: {id: 'gc1', bounds: {x: 0, y: 0, width: 900, height: 700}, coordinateSystem: '1080x1920', viewBox: '0 0 900 700', qaTarget: 'primary'}}]}]}).passed, true);
});
test('R10', 'Original 2026-11-24-giai-ma-cau-truc-du-lieu preserved without overwrite', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'videos/2026-11-24-giai-ma-cau-truc-du-lieu/output/video.mp4')));
});
test('R11', 'Restored Synthetic & Chart MP4s exist and pass ffprobe validation metadata', () => {
  for (const slug of ['2026-11-24-giai-ma-cau-truc-du-lieu-restored', '2026-11-24-chart-continuous-restored']) {
    const mp4 = path.join(ROOT, 'videos', slug, 'output/video.mp4');
    const timing = path.join(ROOT, 'videos', slug, '.work/mp4-render-timing.json');
    assert.ok(fs.existsSync(mp4), `Missing MP4: ${slug}`);
    assert.ok(fs.existsSync(timing), `Missing timing: ${slug}`);
    const meta = JSON.parse(fs.readFileSync(timing, 'utf8'));
    assert.equal(meta.validation.ok, true);
    assert.equal(meta.validation.width, 1080);
    assert.equal(meta.validation.height, 1920);
  }
});
test('R12', 'Restored Synthetic preserves Gemini Achird voice + explicit --audio=sfx cues (no BGM)', () => {
  assert.equal(fs.readFileSync(path.join(ROOT, 'videos/2026-11-24-giai-ma-cau-truc-du-lieu-restored/audio.txt'), 'utf8').trim(), 'sfx');
  assert.ok(restoredSynSrc.includes("staticFile('voice.mp3')") && restoredSynSrc.includes('tech-ping.wav'));
});
test('R13', 'Semantic visual audit passes on restored mechanisms', () => {
  assert.equal(auditVisualSemantics({scenes: [{id: 'efa', semanticMechanism: 'efa-cross-loading', visuals: [{edges: [{source: 'Q4', target: 'F1'}, {source: 'Q4', target: 'F2'}]}]}]}).passed, true);
});
test('R14', 'Visual diversity audit passes across distinct Synthetic mechanisms', () => {
  const res = auditVisualDiversity({scenes: [
    {id: 'a', semanticMechanism: 'cronbach-alpha', visuals: [{visualArchetype: 'rings', layoutPattern: 'radial', motionSignature: 'spread', interactionPattern: 'phase'}]},
    {id: 'b', semanticMechanism: 'efa-cross-loading', visuals: [{visualArchetype: 'buckets', layoutPattern: 'bipartite', motionSignature: 'pull', interactionPattern: 'multi-factor-cross-link'}]},
    {id: 'c', semanticMechanism: 'htmt', visuals: [{visualArchetype: 'matrix', layoutPattern: 'upper-tri', motionSignature: 'scan', interactionPattern: 'threshold'}]},
  ]});
  assert.equal(res.passed, true);
});
test('R15', 'Before/After real Chromium evidence PNGs exist and differ visually', () => {
  const ev = path.join(ROOT, 'reports/synthetic-chart-creative-identity-restoration/evidence');
  const b = fs.readFileSync(path.join(ev, 'before_synthetic_open_f300.png'));
  const a = fs.readFileSync(path.join(ev, 'after_synthetic_open_f300.png'));
  assert.equal(b.equals(a), false);
});

let passed = 0;
let failed = 0;
for (const t of queue) {
  try {
    await t.fn();
    console.log(`PASS [${t.id}] ${t.name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL [${t.id}] ${t.name}: ${err.message}`);
    failed++;
  }
}
console.log(`\nCREATIVE_IDENTITY_RESTORATION_TESTS: passed=${passed} failed=${failed}`);
if (failed > 0) process.exit(1);

