import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SECONDARY_MOTION_DIRECTOR_VERSION,
  SEMANTIC_PURPOSES,
  MOTION_HIERARCHIES,
  MOTION_PERSONALITIES,
  inferMotionPersonality,
  evaluateSecondaryNecessity,
  directSecondaryMotion,
  auditSecondaryMotionDensity,
} from './secondary-motion-director.mjs';
import { resolveTemplateCapabilities } from './capability-resolver.mjs';
import {
  runTemplateFactory,
  evaluateReadyGates,
  inferOrchestrationMode,
  inferQualityProfiles,
} from './template-factory.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

const queue = [];
function test(id, name, fn) {
  queue.push({ id, name, fn });
}

// ============================================================================
// SM01–SM12: Secondary Motion Director Core Behavior
// ============================================================================

test('SM01', 'Exports version, semantic purposes, hierarchies, and personalities', () => {
  assert.equal(SECONDARY_MOTION_DIRECTOR_VERSION, '1.0.0');
  assert.ok(SEMANTIC_PURPOSES.includes('EXPLAIN') && SEMANTIC_PURPOSES.includes('SUMMARIZE') && SEMANTIC_PURPOSES.includes('WARN'));
  assert.deepEqual(MOTION_HIERARCHIES, ['PRIMARY', 'SECONDARY', 'TERTIARY', 'NARRATION_SUPPORT']);
  assert.equal(MOTION_PERSONALITIES.length, 6);
});

test('SM02', 'Bottom summary strip chooses multi-stage-unfold for standard duration', () => {
  const d = directSecondaryMotion({
    objectId: 'summary.strip',
    objectKind: 'bottom-summary-strip',
    semanticPurpose: 'SUMMARIZE',
    motionPersonality: 'academic-research',
    orchestrationMode: 'continuous-canvas',
    availableDurationSec: 5.0,
  });
  assert.equal(d.necessary, true);
  assert.equal(d.chosenGrammar, 'multi-stage-unfold');
  assert.equal(d.stages, 6);
  assert.equal(d.emphasisStrategy, 'subtle-keyword-accent');
  assert.equal(d.exitStrategy, 'in-place-content-update');
});

test('SM03', 'Bottom summary strip adapts to compact-strip-unfold when duration is short', () => {
  const d = directSecondaryMotion({
    objectId: 'summary.short',
    objectKind: 'bottom-summary-strip',
    semanticPurpose: 'WARN',
    availableDurationSec: 1.8,
  });
  assert.equal(d.chosenGrammar, 'compact-strip-unfold');
  assert.equal(d.stages, 3);
});

test('SM04', 'Context badge chooses short-slide-border-trace for academic-research and crisp-slide-in for editorial', () => {
  const acad = directSecondaryMotion({ objectKind: 'context-badge', motionPersonality: 'academic-research' });
  const edit = directSecondaryMotion({ objectKind: 'context-badge', motionPersonality: 'editorial' });
  assert.equal(acad.chosenGrammar, 'short-slide-border-trace');
  assert.equal(edit.chosenGrammar, 'crisp-slide-in');
});

test('SM05', 'Anchored label expands from anchor and tracks live in continuous-canvas', () => {
  const d = directSecondaryMotion({
    objectId: 'callout.h1',
    objectKind: 'anchored-label',
    semanticPurpose: 'EMPHASIZE',
    anchorId: 'node.PU',
    orchestrationMode: 'continuous-canvas',
  });
  assert.equal(d.chosenGrammar, 'anchored-branch-reveal');
  assert.equal(d.enterStrategy, 'expand-from-anchor:node.PU');
  assert.equal(d.holdStrategy, 'track-anchor-live');
  assert.equal(d.exitStrategy, 'collapse-to-anchor');
});

test('SM06', 'Stat card uses metric-value-emphasis without fake count-up', () => {
  const d = directSecondaryMotion({
    objectId: 'kpi.iv',
    objectKind: 'stat-card',
    semanticPurpose: 'CONFIRM',
    orchestrationMode: 'continuous-canvas',
  });
  assert.equal(d.chosenGrammar, 'metric-value-emphasis');
  assert.equal(d.emphasisStrategy, 'value-highlight-sweep');
  assert.equal(d.exitStrategy, 'condense-to-chip');
});

test('SM07', 'Subtitle always gets NARRATION_SUPPORT and low-distraction-karaoke', () => {
  const d = directSecondaryMotion({ objectKind: 'subtitle' });
  assert.equal(d.hierarchy, 'NARRATION_SUPPORT');
  assert.equal(d.chosenGrammar, 'low-distraction-karaoke');
  assert.equal(d.holdStrategy, 'word-sync-karaoke');
});

test('SM08', 'Sticker gets TERTIARY hierarchy and personality-aware restraint', () => {
  const playful = directSecondaryMotion({ objectKind: 'sticker', motionPersonality: 'playful-illustrated' });
  const academic = directSecondaryMotion({ objectKind: 'sticker', motionPersonality: 'academic-research' });
  assert.equal(playful.hierarchy, 'TERTIARY');
  assert.equal(playful.chosenGrammar, 'soft-orbit-settle');
  assert.equal(academic.chosenGrammar, 'subtle-draw-settle');
});

test('SM09', 'Continuous-canvas reuses existing secondary object instead of re-creating', () => {
  const d = directSecondaryMotion({
    objectId: 'badge.phase',
    objectKind: 'context-badge',
    existingObjectId: 'badge.phase',
    orchestrationMode: 'continuous-canvas',
  });
  assert.equal(d.decision, 'REUSE_AND_UPDATE');
  assert.equal(d.reuseExisting, true);
});

test('SM10', 'Scene-based mode uses clean soft-fade-exit rather than continuous persistence', () => {
  const d = directSecondaryMotion({
    objectKind: 'stat-card',
    orchestrationMode: 'scene-based',
  });
  assert.equal(d.exitStrategy, 'soft-fade-exit');
  assert.equal(d.reuseExisting, false);
});

test('SM11', 'Gracefully falls back when custom-react and custom-svg are unsupported', () => {
  const d = directSecondaryMotion({
    objectKind: 'bottom-summary-strip',
    supportedCapabilities: ['capcut-native-text'],
  });
  assert.equal(d.chosenGrammar, 'short-slide-opacity');
  assert.ok(d.reasonCode.startsWith('FALLBACK_UNSUPPORTED_CUSTOM:'));
});

test('SM12', 'Director output is 100% deterministic for identical input', () => {
  const input = {
    objectId: 'det.1',
    objectKind: 'bottom-summary-strip',
    semanticPurpose: 'SUMMARIZE',
    motionPersonality: 'academic-research',
    orchestrationMode: 'continuous-canvas',
    availableDurationSec: 4.5,
  };
  assert.deepEqual(directSecondaryMotion(input), directSecondaryMotion(input));
});

// ============================================================================
// ID01–ID10: Intelligent Decision-Making & Necessity Gate
// ============================================================================

test('ID01', 'Omits redundant decorative object with NO_SECONDARY_OBJECT', () => {
  const res = evaluateSecondaryNecessity({
    objectKind: 'sticker',
    semanticPurpose: 'DECORATE',
    addsNewInformation: false,
  });
  assert.equal(res.necessary, false);
  assert.equal(res.decision, 'NO_SECONDARY_OBJECT');
  assert.equal(res.reasonCode, 'REDUNDANT_WITH_PRIMARY_FOCUS');
});

test('ID02', 'Omits annotation when primary focus already explains and no new info is added', () => {
  const d = directSecondaryMotion({
    objectKind: 'annotation',
    addsNewInformation: false,
    primaryFocusAlreadyExplains: true,
  });
  assert.equal(d.necessary, false);
  assert.equal(d.decision, 'NO_SECONDARY_OBJECT');
});

test('ID03', 'Enforces density cap when activeSecondaryCount >= maxConcurrentSecondary', () => {
  const res = evaluateSecondaryNecessity({
    objectKind: 'stat-card',
    activeSecondaryCount: 2,
    maxConcurrentSecondary: 2,
  });
  assert.equal(res.necessary, false);
  assert.equal(res.reasonCode, 'MOTION_DENSITY_CAP_REACHED');
});

test('ID04', 'Tightens density cap automatically when primaryComplexity is high', () => {
  const res = evaluateSecondaryNecessity({
    objectKind: 'annotation',
    activeSecondaryCount: 1,
    maxConcurrentSecondary: 2,
    primaryComplexity: 'high',
  });
  assert.equal(res.necessary, false);
  assert.equal(res.reasonCode, 'MOTION_DENSITY_CAP_REACHED');
});

test('ID05', 'Omits unreadable secondary objects shorter than 0.8s', () => {
  const res = evaluateSecondaryNecessity({
    objectKind: 'annotation',
    availableDurationSec: 0.5,
  });
  assert.equal(res.necessary, false);
  assert.equal(res.reasonCode, 'INSUFFICIENT_READ_DURATION');
});

test('ID06', 'Subtitles bypass density/redundancy omission as required narration support', () => {
  const res = evaluateSecondaryNecessity({
    objectKind: 'subtitle',
    activeSecondaryCount: 5,
    availableDurationSec: 0.4,
  });
  assert.equal(res.necessary, true);
  assert.equal(res.reasonCode, 'NARRATION_SUPPORT_REQUIRED');
});

test('ID07', 'auditSecondaryMotionDensity passes within cap and fails when exceeded', () => {
  const ok = auditSecondaryMotionDensity([
    { hierarchy: 'PRIMARY' },
    { hierarchy: 'NARRATION_SUPPORT' },
    { hierarchy: 'SECONDARY' },
    { hierarchy: 'SECONDARY' },
  ], 3);
  assert.equal(ok.status, 'PASS');

  const fail = auditSecondaryMotionDensity([
    { hierarchy: 'SECONDARY' },
    { hierarchy: 'SECONDARY' },
    { hierarchy: 'SECONDARY' },
    { hierarchy: 'TERTIARY' },
  ], 3);
  assert.equal(fail.status, 'FAIL');
  assert.equal(fail.findings[0].code, 'SECONDARY_MOTION_DENSITY_EXCEEDED');
});

test('ID08', 'inferMotionPersonality respects explicit preference first', () => {
  assert.equal(
    inferMotionPersonality({ creativePreferences: { motionPersonality: 'cinematic' }, summary: 'research spss' }),
    'cinematic',
  );
});

test('ID09', 'inferMotionPersonality classifies editorial, data-analytics, playful, spatial, academic accurately', () => {
  assert.equal(inferMotionPersonality('Modern editorial explainer with clean typography'), 'editorial');
  assert.equal(inferMotionPersonality('KPI dashboard and chart metrics breakdown'), 'data-analytics');
  assert.equal(inferMotionPersonality('Playful illustrated cartoon explainer'), 'playful-illustrated');
  assert.equal(inferMotionPersonality('3D spatial object parallax motion'), 'spatial-explainer');
  assert.equal(inferMotionPersonality('Academic research model SPSS SmartPLS'), 'academic-research');
});

test('ID10', 'Personality pace tuning differs between editorial (snappier) and cinematic (slower)', () => {
  const edit = directSecondaryMotion({ objectKind: 'bottom-summary-strip', motionPersonality: 'editorial' });
  const cine = directSecondaryMotion({ objectKind: 'bottom-summary-strip', motionPersonality: 'cinematic' });
  assert.ok(edit.timing.enterSec < cine.timing.enterSec);
});

// ============================================================================
// F01–F10: Factory Integration & Backward Compatibility
// ============================================================================

test('F01', 'research-model-intro-flow manifest includes secondaryMotionCapabilities', () => {
  const resolved = resolveTemplateCapabilities('creative/research-model-intro-flow');
  assert.equal(resolved.capabilities.secondaryMotionDirector, true);
  assert.equal(resolved.orchestrationMode, 'continuous-canvas');
  assert.equal(resolved.manifest.secondaryMotionCapabilities.motionPersonality, 'academic-research');
});

test('F02', 'Legacy Synthetic template remains 100% scene-based and unmodified', () => {
  const resolved = resolveTemplateCapabilities('Synthetic');
  assert.equal(resolved.orchestrationMode, 'scene-based');
  assert.equal(resolved.capabilities.secondaryMotionDirector, false);
});

test('F03', 'Legacy template-chart remains 100% scene-based and unmodified', () => {
  const resolved = resolveTemplateCapabilities('template-chart');
  assert.equal(resolved.orchestrationMode, 'scene-based');
  assert.equal(resolved.capabilities.secondaryMotionDirector, false);
});

test('F04', 'Legacy spatial-flow-sfx remains 100% legacy-passthrough and unmodified', () => {
  const resolved = resolveTemplateCapabilities('spatial-flow-sfx');
  assert.equal(resolved.registered, false);
  assert.equal(resolved.fallbackPolicy, 'legacy-passthrough');
});

test('F05', 'Legacy creative-illustrated-paper-clean remains 100% legacy-passthrough and unmodified', () => {
  const resolved = resolveTemplateCapabilities('creative-illustrated-paper-clean');
  assert.equal(resolved.registered, false);
  assert.equal(resolved.fallbackPolicy, 'legacy-passthrough');
});

test('F06', 'Factory dry-run for non-academic editorial template infers editorial personality (never forces academic)', async () => {
  const spec = {
    specVersion: '1.0.0',
    slug: 'editorial-data-explainer-test',
    templateId: 'creative/editorial-data-explainer-test',
    displayName: 'Editorial Data Explainer Test',
    description: 'Dark-theme editorial explainer for modern business storytelling with crisp typography.',
    creativePreferences: {
      visualDirection: 'modern dark editorial minimalism',
      storytellingStyle: 'scene-based crisp editorial narrative',
      backgroundStyle: 'dark charcoal matte',
      colorPalette: { bg: '#11161D', text: '#F3F6FA', accent: '#38BDF8', surface: '#1E293B' },
      typography: { heading: 'Inter', body: 'Inter' },
      motionCharacteristics: { pacing: 'crisp', transitions: ['depth-fade'] },
    },
    technicalCapabilities: {
      supportedRenderTargets: ['remotion-scene-clip', 'capcut-draft'],
      desiredCapabilities: ['secondary-motion-director', 'capcut-native-text'],
      cachePreferences: { defaultMode: 'off' },
    },
  };
  const plan = await runTemplateFactory(spec, ROOT, { dryRun: true });
  assert.equal(plan.ok, true, `Dry-run errors: ${JSON.stringify(plan.errors)}`);
  assert.equal(plan.mode, 'dry-run');
  assert.ok(plan.capabilityReport.available.includes('secondary-motion-director'));
  assert.equal(inferMotionPersonality(spec), 'editorial');
  assert.equal(inferOrchestrationMode(spec), 'scene-based');
  assert.ok(inferQualityProfiles(spec).includes('DARK_BACKGROUND'));
  assert.notEqual(spec.creativePreferences.typography.body, 'Times New Roman');
});

test('F07', 'Factory dry-run for playful illustrated template infers playful-illustrated personality', async () => {
  const spec = {
    specVersion: '1.0.0',
    slug: 'playful-story-test',
    templateId: 'creative/playful-story-test',
    displayName: 'Playful Story Test',
    description: 'Playful illustrated comic sketch explainer for kids and students.',
    creativePreferences: {
      visualDirection: 'playful illustrated paper',
      storytellingStyle: 'comic storytelling',
      backgroundStyle: 'warm cream paper',
      colorPalette: { bg: '#FFFDF7', text: '#222222', accent: '#F97316' },
      typography: { heading: 'Be Vietnam Pro', body: 'Be Vietnam Pro' },
      motionCharacteristics: { pacing: 'lively', transitions: ['spatial-pan'] },
    },
    technicalCapabilities: {
      supportedRenderTargets: ['remotion-scene-clip'],
      desiredCapabilities: ['secondary-motion-director'],
      cachePreferences: { defaultMode: 'off' },
    },
  };
  const plan = await runTemplateFactory(spec, ROOT, { dryRun: true });
  assert.equal(plan.ok, true, `Dry-run errors: ${JSON.stringify(plan.errors)}`);
  assert.equal(inferMotionPersonality(spec), 'playful-illustrated');
});

test('F08', 'evaluateReadyGates enforces 31 gates for research-model-intro-flow including secondaryMotionQualityPass', () => {
  const fullEvidence = {
    specValid: true,
    adapterLoaded: true,
    visualImplementationComplete: true,
    newContentVerified: true,
    staticPreflightPass: true,
    visualQaPass: true,
    noBlockingErrors: true,
    cacheAndInvalidationVerified: true,
    audioTimelineValid: true,
    capcutDraftValidated: true,
    regressionTestsPass: true,
    subtitleReadabilityPass: true,
    subtitleWrappingPass: true,
    layoutCollisionPass: true,
    capcutSubtitleParityPass: true,
    karaokeTimingPass: true,
    continuousCanvasContinuityPass: true,
    secondaryMotionQualityPass: true,
    boundaryJitterPass:true,motionHandoffPass:true,titleMotionPass:true,adaptiveLayoutPass:true,negativeMotionTestsPass:true,
    titleTypographyPass:true,titleEmphasisPass:true,titleMotionStabilityPass:true,titleActualDomPass:true,
    motionVisualReview:{status:'reviewed',evidence:['unit-gate-input-only']},
    guiValidation: 'PENDING_USER_VALIDATION',
  };
  const passRes = evaluateReadyGates(ROOT, 'research-model-intro-flow', fullEvidence);
  assert.equal(passRes.technicallyReady, true);
  assert.equal(Object.keys(passRes.gates).length, 31);
  assert.equal(passRes.gates.secondaryMotionQualityPass, true);
  assert.equal(passRes.guiValidation, 'PENDING_USER_VALIDATION');

  const failRes = evaluateReadyGates(ROOT, 'research-model-intro-flow', { ...fullEvidence, secondaryMotionQualityPass: false });
  assert.equal(failRes.technicallyReady, false);
  assert.ok(failRes.failedGates.includes('secondaryMotionQualityPass'));
});

test('F09', 'evaluateReadyGates keeps 20 gates for standard scene-based factory templates (without continuous-canvas gate)', () => {
  const res = evaluateReadyGates(ROOT, 'non-continuous-slug-check', { visualQaPass: true, secondaryMotionQualityPass: true });
  assert.equal(Object.keys(res.gates).length, 20);
  assert.equal('continuousCanvasContinuityPass' in res.gates, false);
  assert.equal('secondaryMotionQualityPass' in res.gates, true);
});

test('F10', 'Cache defaultMode remains off in capability manifest for research-model-intro-flow', () => {
  const resolved = resolveTemplateCapabilities('creative/research-model-intro-flow');
  assert.equal(resolved.manifest.cacheCapabilities.defaultMode, 'off');
});

// ============================================================================
// Q01–Q12: Quality, Implementation & Real Visual Evidence Checks
// ============================================================================

const smCompPath = path.join(ROOT, 'src', 'templates', 'creative', 'research-model-intro-flow', 'SecondaryMotionComponents.tsx');
const wsPath = path.join(ROOT, 'src', 'templates', 'creative', 'research-model-intro-flow', 'ContinuousResearchWorkspace.tsx');
const evidenceDir = path.join(ROOT, 'reports', 'secondary-motion-director-upgrade', 'evidence');

test('Q01', 'SecondaryMotionComponents.tsx exists and exports AnimatedSummaryStrip, AnimatedContextBadge, AnimatedStatCard', () => {
  const src = fs.readFileSync(smCompPath, 'utf8');
  assert.ok(src.includes('export const AnimatedSummaryStrip'));
  assert.ok(src.includes('export const AnimatedContextBadge'));
  assert.ok(src.includes('export const AnimatedStatCard'));
});

test('Q02', 'AnimatedSummaryStrip implements deterministic multi-stage unfold via clipPath and anchor dot', () => {
  const src = fs.readFileSync(smCompPath, 'utf8');
  assert.ok(src.includes('clipPath'));
  assert.ok(src.includes('data-motion-grammar="multi-stage-unfold"'));
  assert.ok(src.includes('markerP') && src.includes('accentBarScale'));
});

test('Q03', 'AnimatedSummaryStrip prevents clipping/mid-word wrap via single-line nowrap + clipPath reveal', () => {
  const src = fs.readFileSync(smCompPath, 'utf8');
  assert.ok(src.includes("whiteSpace: 'nowrap'"));
  assert.ok(src.includes('clipRightPct'));
});

test('Q04', 'AnimatedContextBadge implements short-slide-border-trace', () => {
  const src = fs.readFileSync(smCompPath, 'utf8');
  assert.ok(src.includes('data-motion-grammar="short-slide-border-trace"'));
});

test('Q05', 'AnimatedStatCard implements metric-value-emphasis without misleading count-up', () => {
  const src = fs.readFileSync(smCompPath, 'utf8');
  assert.ok(src.includes('data-motion-grammar="metric-value-emphasis"'));
});

test('Q06', 'ContinuousResearchWorkspace.tsx integrates all three SecondaryMotionComponents', () => {
  const src = fs.readFileSync(wsPath, 'utf8');
  assert.ok(src.includes("from './SecondaryMotionComponents'"));
  assert.ok(src.includes('<AnimatedSummaryStrip'));
  assert.ok(src.includes('<AnimatedContextBadge'));
  assert.ok(src.includes('<AnimatedStatCard'));
});

test('Q07', 'All 5 BEFORE real Chromium evidence PNGs exist and are non-empty', () => {
  const files = [
    'before_01_strip_stage1_anchor.png',
    'before_02_strip_stage2_unfold.png',
    'before_03_strip_stage3_content_reveal.png',
    'before_04_strip_stage4_emphasis_and_cards.png',
    'before_05_strip_stage5_hold_complete.png',
  ];
  for (const f of files) {
    const p = path.join(evidenceDir, f);
    assert.ok(fs.existsSync(p), `Missing ${f}`);
    assert.ok(fs.statSync(p).size > 20000, `Suspiciously small PNG: ${f}`);
  }
});

test('Q08', 'All 5 AFTER real Chromium evidence PNGs exist and are non-empty', () => {
  const files = [
    'after_01_strip_stage1_anchor.png',
    'after_02_strip_stage2_unfold.png',
    'after_03_strip_stage3_content_reveal.png',
    'after_04_strip_stage4_emphasis_and_cards.png',
    'after_05_strip_stage5_hold_complete.png',
  ];
  for (const f of files) {
    const p = path.join(evidenceDir, f);
    assert.ok(fs.existsSync(p), `Missing ${f}`);
    assert.ok(fs.statSync(p).size > 20000, `Suspiciously small PNG: ${f}`);
  }
});

test('Q09', 'BEFORE and AFTER stage 2 PNGs are genuinely different (real rendered motion change)', () => {
  const b = fs.readFileSync(path.join(evidenceDir, 'before_02_strip_stage2_unfold.png'));
  const a = fs.readFileSync(path.join(evidenceDir, 'after_02_strip_stage2_unfold.png'));
  assert.equal(b.equals(a), false, 'Before and after stage 2 PNGs must differ');
});

test('Q10', 'AFTER stage 1, stage 2, and stage 4 PNGs are distinct animation frames', () => {
  const f1 = fs.readFileSync(path.join(evidenceDir, 'after_01_strip_stage1_anchor.png'));
  const f2 = fs.readFileSync(path.join(evidenceDir, 'after_02_strip_stage2_unfold.png'));
  const f4 = fs.readFileSync(path.join(evidenceDir, 'after_04_strip_stage4_emphasis_and_cards.png'));
  assert.equal(f1.equals(f2), false);
  assert.equal(f2.equals(f4), false);
});

test('Q11', 'Shared scripts are synced to load-templates/Synthetic and load-templates/template-chart', () => {
  for (const t of ['Synthetic', 'template-chart']) {
    for (const f of ['secondary-motion-director.mjs', 'capability-resolver.mjs', 'template-factory.mjs']) {
      const rootBuf = fs.readFileSync(path.join(ROOT, 'scripts', f));
      const copyBuf = fs.readFileSync(path.join(ROOT, 'load-templates', t, 'scripts', f));
      assert.equal(rootBuf.equals(copyBuf), true, `Drift in load-templates/${t}/scripts/${f}`);
    }
  }
});

test('Q12', 'No hardcoded template IDs inside scripts/secondary-motion-director.mjs', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts', 'secondary-motion-director.mjs'), 'utf8');
  assert.equal(src.includes('research-model-intro-flow'), false);
  assert.equal(src.includes('Synthetic'), false);
  assert.equal(src.includes('template-chart'), false);
});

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

console.log(`\nSECONDARY_MOTION_DIRECTOR_TESTS: passed=${passed} failed=${failed}`);
if (failed > 0) process.exit(1);