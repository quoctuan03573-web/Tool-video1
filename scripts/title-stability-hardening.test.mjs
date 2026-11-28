import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {
  extractTitlesFromSource,
  auditTitleTypography,
  auditStableLayoutAndJitter,
  runProductionQualityGates,
} from './production-quality-gates.mjs';
import {
  detectKnowledgeContradictions,
  getTemplateFactoryInheritedGates,
} from './engineering-knowledge.mjs';
import {runTemplateFactory} from './template-factory.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const synStableSrc = fs.readFileSync(path.join(ROOT, 'videos/2026-11-24-giai-ma-cau-truc-du-lieu-stable/src/Video.tsx'), 'utf8');
const chStableSrc = fs.readFileSync(path.join(ROOT, 'videos/2026-11-24-chart-production-stable/src/Video.tsx'), 'utf8');
const sharedPrimitivesSrc = fs.readFileSync(path.join(ROOT, 'src/templates/shared/EditorialMotionPrimitives.tsx'), 'utf8');
const synCCSrc = fs.readFileSync(path.join(ROOT, 'src/templates/creative/synthetic/ContinuousCanvas.tsx'), 'utf8');

const queue = [];
const test = (id, name, fn) => queue.push({id, name, fn});

// ============================================================================
// TS01–TS06: Title System Choreography & Quality Tests
// ============================================================================
test('TS01', 'Opening title choreography is non-trivial (ChoreographedTitle + masked groups + underlineDraw + accent rule)', () => {
  assert.ok(synStableSrc.includes('<ChoreographedTitle') && synStableSrc.includes('kind="opening"') && synStableSrc.includes('underlineDraw: true'));
  const bad = auditTitleTypography({titles: [{text: 'Tiêu đề mở đầu đơn giản', kind: 'opening', choreographed: false}]});
  assert.equal(bad.status, 'FAIL');
  assert.equal(bad.findings[0].code, 'OPENING_TITLE_TRIVIAL_REVEAL');
});
test('TS02', 'Section, summary, and chart-headline motion grammars are distinct', () => {
  assert.ok(synStableSrc.includes('kind="section"') && synStableSrc.includes('kind="summary"'));
  assert.ok(chStableSrc.includes('kind="chart-headline"') && chStableSrc.includes('metricStat={curHead.stat}'));
});
test('TS03', 'No first-word accidental emphasis (positive PASS + negative FAIL)', () => {
  assert.equal(auditTitleTypography({sourceCode: synStableSrc}).status, 'PASS');
  assert.equal(auditTitleTypography({sourceCode: chStableSrc}).status, 'PASS');
  const bad = auditTitleTypography({sourceCode: 'const firstWordAccent = true;', titles: ['Tiêu đề']});
  assert.equal(bad.status, 'FAIL');
  assert.equal(bad.findings[0].code, 'FORBIDDEN_AUTO_FIRST_WORD_ACCENT');
});
test('TS04', 'Stable wrapping during animation: zero animated fontSize reflow', () => {
  assert.equal(/fontSize:\s*interpolate\(/.test(synStableSrc), false);
  assert.equal(/fontSize:\s*interpolate\(/.test(chStableSrc), false);
  const bad = auditTitleTypography({sourceCode: 'fontSize: interpolate(p, [0, 1], [68, 52])', titles: ['Test']});
  assert.equal(bad.status, 'FAIL');
  assert.equal(bad.findings[0].code, 'TITLE_ANIMATED_FONT_SIZE_REFLOW');
});
test('TS05', 'No title clipping & orphan acronym caught cleanly', () => {
  const orphan = auditTitleTypography({titles: ['Kiểm định dữ liệu với\nHTMT']});
  assert.equal(orphan.status, 'FAIL');
  assert.equal(orphan.findings[0].code, 'TITLE_ORPHAN_ACRONYM');
  const clip = auditTitleTypography({titles: ['Tiêu đề quá dài vượt quá giới hạn chiều rộng cho phép trên khung dọc 9:16']});
  assert.equal(clip.status, 'FAIL');
  assert.equal(clip.findings[0].code, 'TITLE_CLIPPING_OVERFLOW');
});
test('TS06', 'Title-to-visual condensation handoff uses GPU transform scale/translateY', () => {
  assert.ok(synStableSrc.includes('condenseProgress={bOpenPeel}'));
  assert.ok(sharedPrimitivesSrc.includes('translateY(${shiftY}px) scale(${scale})'));
});

// ============================================================================
// ST01–ST06: Visual Stability & Anti-Jitter Tests
// ============================================================================
test('ST01', 'Stable card bbox variance <= 0.5px passes; 1.8px drift fails STABLE_STATE_POSITION_JITTER', () => {
  const good = auditStableLayoutAndJitter({
    frameWindows: [{cardId: 'opening-spss-card', frames: [
      {frame: 210, x: 72, y: 420, width: 450, height: 272},
      {frame: 215, x: 72, y: 420, width: 450, height: 272},
      {frame: 220, x: 72, y: 420, width: 450, height: 272},
    ]}],
  });
  assert.equal(good.status, 'PASS');
  const bad = auditStableLayoutAndJitter({
    frameWindows: [{cardId: 'jittery-card', frames: [
      {frame: 210, x: 72, y: 420, width: 450, height: 272},
      {frame: 211, x: 73.8, y: 420, width: 450, height: 272},
    ]}],
  });
  assert.equal(bad.status, 'FAIL');
  assert.equal(bad.findings[0].code, 'STABLE_STATE_POSITION_JITTER');
});
test('ST02', 'Post-build width/height oscillation caught by POST_BUILD_DIMENSION_OSCILLATION', () => {
  const bad = auditStableLayoutAndJitter({
    frameWindows: [{cardId: 'resizing-card', frames: [
      {frame: 210, x: 72, y: 420, width: 450, height: 272},
      {frame: 212, x: 72, y: 420, width: 452.5, height: 272},
    ]}],
  });
  assert.equal(bad.status, 'FAIL');
  assert.equal(bad.findings[0].code, 'POST_BUILD_DIMENSION_OSCILLATION');
});
test('ST03', 'No sentence-boundary layout jump: stableRegion subtitle + global clock', () => {
  assert.ok(synStableSrc.includes('stableRegion={true}'));
  assert.equal(synStableSrc.includes('const localT = Math.max(0, t - phase.start)'), false);
});
test('ST04', 'No parent-child transform jitter: settled ContentTransitionLayer emits transform:none & zero idle sin-shake', () => {
  assert.ok(synCCSrc.includes('const isSettled = enterP >= 0.999 && exitP <= 0.001;'));
  assert.equal(auditStableLayoutAndJitter({sourceCode: synStableSrc}).status, 'PASS');
  assert.equal(auditStableLayoutAndJitter({sourceCode: chStableSrc}).status, 'PASS');
  const sinShake = auditStableLayoutAndJitter({sourceCode: '<g transform={`translate(${440 + Math.sin(t * 2.2) * 16}, 680)`}>'});
  assert.equal(sinShake.status, 'FAIL');
  assert.equal(sinShake.findings[0].code, 'CONTINUOUS_CARD_OSCILLATION_JITTER');
});
test('ST05', 'No card remount in persistent state: StableEditorialCard uses stable IDs & integer bounds', () => {
  assert.ok(synStableSrc.includes('id="opening-spss-card"') && synStableSrc.includes('id="opening-smartpls-card"'));
});
test('ST06', 'Bordered cards use frozen box-sizing bounds & progressive shell -> header -> bullet build', () => {
  assert.ok(sharedPrimitivesSrc.includes("boxSizing: 'border-box'") && sharedPrimitivesSrc.includes("transform: 'none'"));
  assert.ok(sharedPrimitivesSrc.includes('pShell') && sharedPrimitivesSrc.includes('pHeader') && sharedPrimitivesSrc.includes('itemDelay'));
});

// ============================================================================
// WQ01–WQ06: Workflow Enforcement & No-False-PASS Tests
// ============================================================================
test('WQ01', 'Title QA auto-extracts real titles (checkedTitles > 0) from both Synthetic & Chart stable sources', () => {
  const synTitles = extractTitlesFromSource(synStableSrc);
  const chTitles = extractTitlesFromSource(chStableSrc);
  assert.ok(synTitles.length >= 4, `Expected >=4 Synthetic titles, got ${synTitles.length}`);
  assert.ok(chTitles.length >= 1, `Expected >=1 Chart title, got ${chTitles.length}`);
  const rSyn = auditTitleTypography({sourceCode: synStableSrc});
  assert.equal(rSyn.status, 'PASS');
  assert.ok(rSyn.checkedTitles >= 4);
});
test('WQ02', 'Stable Layout QA runs inside runProductionQualityGates and catches jitter anti-patterns', () => {
  const bad = runProductionQualityGates({
    projectRoot: ROOT,
    templateId: 'creative/synthetic',
    sourceCode: '<ContentTransitionLayer><g transform={`translate(${x}, ${Math.sin(t * 1.5) * 7})`} /></ContentTransitionLayer>',
    titles: ['Valid Title'],
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.trace.gates.find(g => g.id === 'stable-layout-qa').status, 'FAIL');
});
test('WQ03', 'Title QA NEVER returns false PASS when checkedTitles === 0 (returns NO_DATA)', () => {
  const empty = auditTitleTypography({sourceCode: 'export const Video = () => <div />;'});
  assert.equal(empty.status, 'NO_DATA');
  assert.equal(empty.checkedTitles, 0);
  assert.equal(empty.passed, false);
});
test('WQ04', 'Stable Layout QA returns NO_DATA when no source or frameWindows provided', () => {
  const empty = auditStableLayoutAndJitter({});
  assert.equal(empty.status, 'NO_DATA');
  assert.equal(empty.passed, false);
});
test('WQ05', 'Production workflow traces record real title-qa (checkedTitles > 0) & stable-layout-qa PASS', () => {
  for (const slug of ['2026-11-24-giai-ma-cau-truc-du-lieu-stable', '2026-11-24-chart-production-stable']) {
    const tracePath = path.join(ROOT, 'videos', slug, '.work/production-workflow-trace.json');
    assert.ok(fs.existsSync(tracePath), `Missing trace: ${slug}`);
    const trace = JSON.parse(fs.readFileSync(tracePath, 'utf8'));
    const tq = trace.gates.find(g => g.id === 'title-qa');
    const sl = trace.gates.find(g => g.id === 'stable-layout-qa');
    assert.equal(tq.status, 'PASS');
    assert.ok(tq.checkedTitles > 0, `Expected checkedTitles > 0 for ${slug}`);
    assert.equal(sl.status, 'PASS');
  }
});
test('WQ06', 'Both title-refined & stabilized acceptance MP4s exist and pass ffprobe validation', () => {
  for (const slug of ['2026-11-24-giai-ma-cau-truc-du-lieu-stable', '2026-11-24-chart-production-stable']) {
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

// ============================================================================
// FK01–FK04: Factory Inheritance & Persistent Knowledge Tests
// ============================================================================
test('FK01', 'New continuous-canvas template via Template Factory inherits stable-layout-qa & upgraded title-qa', async () => {
  const inherited = getTemplateFactoryInheritedGates({
    slug: 'kinetic-stable-pilot',
    templateId: 'creative/kinetic-stable-pilot',
    technicalCapabilities: {visualOrchestration: {mode: 'continuous-canvas'}},
  }, ROOT);
  assert.ok(inherited.inheritedGates.some(g => g.id === 'stable-layout-qa'));
  assert.ok(inherited.inheritedGates.some(g => g.id === 'title-qa'));
  assert.equal(inherited.inheritedStyleImposed, false);
  const plan = await runTemplateFactory({
    specVersion: '1.0.0',
    slug: 'kinetic-stable-pilot',
    templateId: 'creative/kinetic-stable-pilot',
    displayName: 'Kinetic Stable Pilot',
    description: 'Clean continuous canvas motion editorial.',
    creativePreferences: {
      visualDirection: 'editorial dark',
      storytellingStyle: 'continuous-canvas',
      backgroundStyle: 'slate',
      colorPalette: {bg: '#0F172A', text: '#F8FAFC', accent: '#38BDF8'},
      typography: {heading: 'Be Vietnam Pro', body: 'Be Vietnam Pro'},
      motionCharacteristics: {pacing: 'crisp', transitions: ['depth-fade']},
    },
    technicalCapabilities: {
      supportedRenderTargets: ['remotion-scene-clip'],
      desiredCapabilities: ['template-identity-contract'],
      visualOrchestration: {mode: 'continuous-canvas'},
      cachePreferences: {defaultMode: 'off'},
    },
  }, ROOT, {dryRun: true});
  assert.equal(plan.ok, true);
  assert.ok(plan.inheritedKnowledge.inheritedGates.some(g => g.id === 'stable-layout-qa'));
});
test('FK02', 'Known issues KI-024 through KI-032 registered with root causes & prevention rules', () => {
  const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'engineering-knowledge/known-issues.json'), 'utf8'));
  for (let n = 24; n <= 32; n++) {
    const id = `KI-0${n}`;
    const found = reg.issues.find(i => i.id === id);
    assert.ok(found, `Missing ${id}`);
    assert.ok(found.preventionRule && found.runtimeGate && found.regressionTestRef);
  }
});
test('FK03', 'Contradiction detector passes on live engineering-knowledge', () => {
  assert.equal(detectKnowledgeContradictions(ROOT).ok, true);
});
test('FK04', 'Shared EditorialMotionPrimitives exports ChoreographedTitle, StableEditorialCard, and snapSettled', () => {
  assert.ok(
    sharedPrimitivesSrc.includes('export const ChoreographedTitle') &&
    sharedPrimitivesSrc.includes('export const StableEditorialCard') &&
    sharedPrimitivesSrc.includes('export function snapSettled'),
  );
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
console.log(`\nTITLE_STABILITY_HARDENING_TESTS: passed=${passed} failed=${failed}`);
if (failed > 0) process.exit(1);

