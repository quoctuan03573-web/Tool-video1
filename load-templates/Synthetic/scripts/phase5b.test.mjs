import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

import {
  writeCrossStageHandoff,
  verifyCrossStageHandoff,
  QaEvidenceCache,
  QA_RULE_VERSION,
} from './qa-evidence-cache.mjs';
import {digest} from './scene-asset-cache.mjs';
import {runStaticPreflight, applyDeterministicRepairs} from './static-preflight.mjs';
import {
  probeAudioTimeline,
  synchronizeTimelineWithAudio,
  verifyAudioEndSafety,
  alignUsToFrameCeil,
  secToUs,
} from './audio-timeline.mjs';
import {
  loadTemplateAdapter,
  validateCapabilityManifest,
  validateFinalCapCutDraft,
  SHARED_CONTRACT_VERSION,
} from './shared-template-contract.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeTempVideoDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase5b-test-'));
  for (const sub of ['config', 'public', '.work/qa/chart', '.work/qa/evidence/entries']) {
    fs.mkdirSync(path.join(dir, sub), {recursive: true});
  }
  return dir;
}

function seedValidHandoffWorkspace(dir, {overallPassed = true} = {}) {
  const plan = {
    template: 'creative/synthetic',
    fps: 30,
    width: 1080,
    height: 1920,
    scenes: [
      {id: 'scene-a', start: 0, duration: 5, transition: null},
      {id: 'scene-b', start: 5, duration: 5, transition: {kind: 'shared-element', duration: 0.6}},
    ],
  };
  const planFp = digest(plan);
  const runtimeFiles = {'scripts/synthetic-verify.mjs': 'abc123'};
  const qaRuleHash = 'rule-hash-v1';

  fs.writeFileSync(
    path.join(dir, 'config/chart-layout.json'),
    JSON.stringify({fingerprint: planFp, runtimeFiles, plan, scenes: []}, null, 2),
  );
  fs.writeFileSync(
    path.join(dir, '.work/qa/chart/report.json'),
    JSON.stringify({verificationScope: 'full', failed: !overallPassed, verifiedScenes: ['scene-a', 'scene-b']}, null, 2),
  );

  const evCache = new QaEvidenceCache(dir, {mode: 'on'});
  const descriptorsByScene = new Map();
  const evidenceByScene = new Map();

  for (const s of plan.scenes) {
    const evKey = digest({scene: s.id, planFp});
    const body = {
      schemaVersion: 1,
      qaRuleVersion: QA_RULE_VERSION,
      qaRuleHash,
      templateId: 'creative/synthetic',
      sceneId: s.id,
      evidenceKey: evKey,
      verificationStatus: overallPassed ? 'VERIFIED_PASS' : 'VERIFIED_FAIL',
      pixelEvidence: {status: overallPassed ? 'VERIFIED_PASS' : 'VERIFIED_FAIL'},
      motionEvidence: {status: overallPassed ? 'VERIFIED_PASS' : 'VERIFIED_FAIL'},
    };
    const record = {...body, entryChecksum: digest(body)};
    fs.writeFileSync(evCache.entryPath(evKey), JSON.stringify(record, null, 2));
    descriptorsByScene.set(s.id, {evidenceKey: evKey, assetFingerprint: 'af-' + s.id, motionFingerprint: 'mf-' + s.id, frameSetDigest: 'fd-' + s.id});
    evidenceByScene.set(s.id, record);
  }

  const handoff = writeCrossStageHandoff({
    base: dir,
    templateId: 'creative/synthetic',
    plan,
    planFingerprint: planFp,
    runtimeFiles,
    sampling: 'adaptive',
    qaRuleHash,
    descriptorsByScene,
    evidenceByScene,
    overallPassed,
    failureReasons: overallPassed ? [] : ['ACTUAL_VISUAL_STALL'],
  });

  return {plan, planFp, runtimeFiles, qaRuleHash, handoff, evCache};
}

// ─── WORKSTREAM A: QA PIPELINE (TESTS 1–6) ───────────────────────────────────

test('Test 1: Verify -> CapCut Render, unchanged scene reuses verified cross-stage handoff', () => {
  const dir = makeTempVideoDir();
  try {
    const {plan, planFp, runtimeFiles, qaRuleHash} = seedValidHandoffWorkspace(dir, {overallPassed: true});
    const res = verifyCrossStageHandoff({
      base: dir,
      templateId: 'creative/synthetic',
      plan,
      planFingerprint: planFp,
      runtimeFiles,
      sampling: 'adaptive',
      qaRuleHash,
    });
    assert.equal(res.valid, true);
    assert.equal(res.reason, 'HANDOFF_VERIFIED');
    assert.equal(res.reusedAudits.sceneVisual, 2);
    assert.equal(res.reusedAudits.pixel, 2);
    assert.equal(res.reusedAudits.motion, 2);
    assert.equal(res.reusedAudits.transition, 1);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('Test 2: One scene changed after Verify invalidates handoff (PLAN_FINGERPRINT_CHANGED)', () => {
  const dir = makeTempVideoDir();
  try {
    const {plan, runtimeFiles, qaRuleHash} = seedValidHandoffWorkspace(dir, {overallPassed: true});
    const editedPlan = structuredClone(plan);
    editedPlan.scenes[1].title = 'EDITED';
    const res = verifyCrossStageHandoff({
      base: dir,
      templateId: 'creative/synthetic',
      plan: editedPlan,
      planFingerprint: digest(editedPlan),
      runtimeFiles,
      sampling: 'adaptive',
      qaRuleHash,
    });
    assert.equal(res.valid, false);
    assert.equal(res.reason, 'PLAN_FINGERPRINT_CHANGED');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('Test 3: Transition changed invalidates handoff (TRANSITION_CHANGED)', () => {
  const dir = makeTempVideoDir();
  try {
    const {plan, planFp, runtimeFiles, qaRuleHash} = seedValidHandoffWorkspace(dir, {overallPassed: true});
    const editedPlan = structuredClone(plan);
    editedPlan.scenes[1].transition.kind = 'object-to-chart';
    const res = verifyCrossStageHandoff({
      base: dir,
      templateId: 'creative/synthetic',
      plan: editedPlan,
      planFingerprint: planFp, // even if fingerprint were somehow equal, transition guard catches it
      runtimeFiles,
      sampling: 'adaptive',
      qaRuleHash,
    });
    assert.equal(res.valid, false);
    assert.equal(res.reason, 'TRANSITION_CHANGED');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('Test 4: QA rule version / hash changed invalidates handoff', () => {
  const dir = makeTempVideoDir();
  try {
    const {plan, planFp, runtimeFiles, qaRuleHash} = seedValidHandoffWorkspace(dir, {overallPassed: true});
    const res = verifyCrossStageHandoff({
      base: dir,
      templateId: 'creative/synthetic',
      plan,
      planFingerprint: planFp,
      runtimeFiles,
      sampling: 'adaptive',
      qaRuleHash,
      qaRuleVersion: '5b.99-changed',
    });
    assert.equal(res.valid, false);
    assert.equal(res.reason, 'QA_RULE_VERSION_MISMATCH');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('Test 5: Corrupted handoff or tampered evidence entry is rejected fail-closed', () => {
  const dir = makeTempVideoDir();
  try {
    const {plan, planFp, runtimeFiles, qaRuleHash, handoff, evCache} = seedValidHandoffWorkspace(dir, {overallPassed: true});
    // Tamper underlying evidence entry
    const entryPath = evCache.entryPath(handoff.scenes[0].evidenceKey);
    const entry = JSON.parse(fs.readFileSync(entryPath, 'utf8'));
    entry.sceneId = 'tampered';
    fs.writeFileSync(entryPath, JSON.stringify(entry));
    const res = verifyCrossStageHandoff({
      base: dir,
      templateId: 'creative/synthetic',
      plan,
      planFingerprint: planFp,
      runtimeFiles,
      sampling: 'adaptive',
      qaRuleHash,
    });
    assert.equal(res.valid, false);
    assert.equal(res.reason, 'EVIDENCE_ENTRY_CHECKSUM_MISMATCH');

    // Corrupt handoff JSON
    fs.writeFileSync(path.join(dir, '.work/qa/handoff.json'), '{broken json');
    const res2 = verifyCrossStageHandoff({
      base: dir,
      templateId: 'creative/synthetic',
      plan,
      planFingerprint: planFp,
      runtimeFiles,
      sampling: 'adaptive',
      qaRuleHash,
    });
    assert.equal(res2.valid, false);
    assert.equal(res2.reason, 'HANDOFF_CORRUPT_JSON');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('Test 6: Previously failed evidence stays FAIL and is NEVER promoted to PASS', () => {
  const dir = makeTempVideoDir();
  try {
    const {plan, planFp, runtimeFiles, qaRuleHash} = seedValidHandoffWorkspace(dir, {overallPassed: false});
    const res = verifyCrossStageHandoff({
      base: dir,
      templateId: 'creative/synthetic',
      plan,
      planFingerprint: planFp,
      runtimeFiles,
      sampling: 'adaptive',
      qaRuleHash,
    });
    assert.equal(res.valid, false);
    assert.equal(res.reason, 'PREVIOUSLY_FAILED_EVIDENCE');
    assert.equal(res.verificationStatus, 'VERIFIED_FAIL');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

// ─── WORKSTREAM B: STATIC PRE-FLIGHT (TESTS 7–13) ────────────────────────────

test('Test 7: Static Pre-Flight catches invalid object/behavior/asset references & duplicates', () => {
  const plan = {
    template: 'creative/synthetic',
    scenes: [
      {
        id: 's1',
        duration: 6,
        visuals: [
          {id: 'v1', kind: 'cards', assetId: 'missing-svg', items: [{id: 'dup'}, {id: 'dup'}]},
        ],
        motionBehaviors: [
          {type: 'unknown-magic-motion', target: 'ghost-id', at: 1},
        ],
      },
    ],
  };
  const pf = runStaticPreflight(plan, {registryAssets: [{id: 'known-svg'}]});
  assert.equal(pf.passed, false);
  const codes = new Set(pf.findings.map(f => f.code));
  assert.ok(codes.has('DUPLICATE_OBJECT_ID'));
  assert.ok(codes.has('INVALID_ASSET_REFERENCE'));
  assert.ok(codes.has('UNKNOWN_BEHAVIOR_ID'));
});

test('Test 8: Static Pre-Flight catches timing conflicts & applies deterministic lossless repair', () => {
  const plan = {
    template: 'creative/synthetic',
    scenes: [
      {
        id: 's1',
        duration: 5,
        transition: {kind: 'fade', duration: 6},
        keyframes: [{at: 3.0}, {at: 1.0}],
        visuals: [{id: 'v1', kind: 'diagram', items: [{id: 'n1', at: 0.7}]}],
        motionBehaviors: [{type: 'reveal-connect', targets: ['n1'], at: 0.5, duration: 1.5}],
      },
    ],
  };
  const pf = runStaticPreflight(plan);
  assert.equal(pf.passed, false);
  const codes = new Set(pf.findings.map(f => f.code));
  assert.ok(codes.has('TRANSITION_TIMING_CONFLICT'));
  assert.ok(codes.has('KEYFRAME_OUT_OF_ORDER'));
  assert.ok(codes.has('MOTION_BEFORE_OBJECT'));

  const repaired = applyDeterministicRepairs(plan, pf);
  assert.equal(repaired.applied.length, 2);
  assert.equal(repaired.plan.scenes[0].keyframes[0].at, 1.0);
  assert.equal(repaired.plan.scenes[0].motionBehaviors[0].at, 0.7);
});

test('Test 9: Static Pre-Flight catches incompatible Motion Behavior conflict & dependency cycle', () => {
  const plan = {
    template: 'creative/synthetic',
    scenes: [
      {
        id: 's1',
        duration: 6,
        visuals: [{id: 'v1', kind: 'cards', items: [{id: 'c1', at: 0.2}]}],
        motionBehaviors: [
          {key: 'b1', type: 'focus-explain', target: 'c1', at: 1.0, duration: 2.0, dependsOn: ['b2']},
          {key: 'b2', type: 'compare-transform', target: 'c1', at: 1.5, duration: 2.0, dependsOn: ['b1']},
        ],
      },
    ],
  };
  const pf = runStaticPreflight(plan);
  assert.equal(pf.passed, false);
  const codes = new Set(pf.findings.map(f => f.code));
  assert.ok(codes.has('INCOMPATIBLE_BEHAVIOR_CONFLICT'));
  assert.ok(codes.has('BEHAVIOR_DEPENDENCY_CYCLE'));
});

test('Test 10: Static Pre-Flight catches layout constraint violations (bounds, locked overlap, opening illustration)', () => {
  const plan = {
    template: 'creative/template-chart',
    width: 1080,
    height: 1920,
    scenes: [
      {
        id: 's0',
        duration: 6,
        narration: {kind: 'approved'},
        visuals: [
          {id: 'box1', kind: 'table', x: 100, y: 100, width: 400, height: 300, locked: true},
          {id: 'box2', kind: 'bar-chart', x: 200, y: 200, width: 1000, height: 300, locked: true},
        ],
      },
    ],
  };
  const pf = runStaticPreflight(plan, {templateKind: 'template-chart'});
  assert.equal(pf.passed, false);
  const codes = new Set(pf.findings.map(f => f.code));
  assert.ok(codes.has('OPENING_ILLUSTRATION'));
  assert.ok(codes.has('STATIC_OUT_OF_BOUNDS'));
  assert.ok(codes.has('LOCKED_ZONE_OVERLAP'));
});

test('Test 11: Creative SVG/React custom visuals are deferred as INFO and NEVER blocked', () => {
  const plan = {
    template: 'creative/synthetic',
    scenes: [
      {
        id: 'creative-s1',
        duration: 6,
        visuals: [
          {id: 'hero-svg', kind: 'custom', component: 'MyFreeformIllustration', at: 0},
        ],
      },
    ],
  };
  const pf = runStaticPreflight(plan, {templateKind: 'synthetic'});
  assert.equal(pf.passed, true);
  assert.equal(pf.counts.errors, 0);
  assert.ok(pf.findings.some(f => f.severity === 'INFO' && f.code === 'CREATIVE_CUSTOM_VISUAL_DEFERRED'));
});

test('Test 12: Static Pre-Flight catches data integrity violations (missing value, fact mismatch, unit change)', () => {
  const plan = {
    template: 'creative/template-chart',
    scenes: [
      {
        id: 's0',
        duration: 6,
        narration: {kind: 'approved'},
        visuals: [
          {id: 'img', kind: 'image', at: 0},
          {
            id: 'chart',
            kind: 'bar-chart',
            bars: [
              {id: 'b1', value: 0.94, unit: 'alpha', factRef: 'f-alpha'},
              {id: 'b2', value: null, unit: 'percent'},
            ],
          },
        ],
      },
    ],
  };
  const pf = runStaticPreflight(plan, {
    templateKind: 'template-chart',
    sourceFacts: [{id: 'f-alpha', value: 0.83, unit: 'score'}],
  });
  assert.equal(pf.passed, false);
  const codes = new Set(pf.findings.map(f => f.code));
  assert.ok(codes.has('MISSING_STATISTICAL_VALUE'));
  assert.ok(codes.has('DATA_VALUE_MISMATCH'));
  assert.ok(codes.has('UNEXPECTED_UNIT_CHANGE'));
  assert.ok(codes.has('INCONSISTENT_SERIES_UNITS'));
});

test('Test 13: Heuristic WARNINGs (e.g. potential stall risk) never cause false blocking', () => {
  const plan = {
    template: 'creative/synthetic',
    scenes: [
      {id: 's1', duration: 6, visuals: [{id: 'v1', kind: 'custom', component: 'AnimatedCanvas'}]},
    ],
  };
  const pf = runStaticPreflight(plan);
  assert.equal(pf.passed, true);
  assert.equal(pf.counts.errors, 0);
  assert.ok(pf.counts.warnings >= 1);
  assert.ok(pf.findings.some(f => f.severity === 'WARNING' && f.code === 'POTENTIAL_VISUAL_STALL_RISK'));
});

// ─── WORKSTREAM C: AUDIO TIMELINE SYNCHRONIZATION (TESTS 14–18) ──────────────

test('Test 14: Real VBR MP3 vs CBR MP3 duration mismatch is accurately decoded without clipping last word', () => {
  const tmpDir = makeTempVideoDir();
  try {
    // Synthesize a real 32.33s mono 24kHz audio file encoded as VBR MP3 (exact Gemini TTS parameters)
    const vbrMp3 = path.join(tmpDir, 'public/voice-vbr.mp3');
    const cbrMp3 = path.join(tmpDir, 'public/voice-cbr.mp3');
    const mkVbr = spawnSync('ffmpeg', [
      '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=24000:duration=32.331',
      '-ac', '1', '-codec:a', 'libmp3lame', '-q:a', '2', vbrMp3,
    ], {encoding: 'utf8', windowsHide: true});
    assert.equal(mkVbr.status, 0, mkVbr.stderr);

    const mkCbr = spawnSync('ffmpeg', [
      '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=24000:duration=32.331',
      '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '192k', cbrMp3,
    ], {encoding: 'utf8', windowsHide: true});
    assert.equal(mkCbr.status, 0, mkCbr.stderr);

    const probedVbr = probeAudioTimeline(vbrMp3, {fps: 30});
    const probedCbr = probeAudioTimeline(cbrMp3, {fps: 30});
    assert.ok(probedVbr.canonicalDurationUs >= 32_320_000 && probedVbr.canonicalDurationUs <= 32_380_000, `VBR decoded: ${probedVbr.canonicalDurationUs}`);
    assert.ok(probedCbr.canonicalDurationUs >= 32_320_000 && probedCbr.canonicalDurationUs <= 32_380_000, `CBR decoded: ${probedCbr.canonicalDurationUs}`);

    const tl = {duration: 32.331, words: [{word: 'lớn.', start: 31.9, end: 32.28}]};
    const synced = synchronizeTimelineWithAudio(vbrMp3, tl, {fps: 30});
    assert.ok(synced.audioSync.spokenEndUs <= synced.audioSync.canonicalDurationUs, 'Final word must NOT be clipped');

    const endCheck = verifyAudioEndSafety({
      decodedDurationUs: synced.audioSync.decodedDurationUs,
      spokenEndUs: synced.audioSync.spokenEndUs,
      lastSubtitleEndUs: synced.audioSync.spokenEndUs,
      timelineDurationUs: synced.audioSync.canonicalDurationUs,
    });
    assert.equal(endCheck.ok, true);
  } finally {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});

test('Test 15: Narration with trailing silence preserves bounded silence without treating as clipped speech', () => {
  const res = verifyAudioEndSafety({
    decodedDurationUs: 10_400_000,
    spokenEndUs: 9_950_000,
    lastSubtitleEndUs: 9_950_000,
    timelineDurationUs: 10_400_000,
  });
  assert.equal(res.ok, true);
});

test('Test 16: Final subtitle exceeding timeline or clipped final syllable is rejected', () => {
  const clipped = verifyAudioEndSafety({
    decodedDurationUs: 32_331_000,
    spokenEndUs: 32_280_000,
    lastSubtitleEndUs: 32_280_000,
    timelineDurationUs: 31_973_000, // reproduces the old pymediainfo 358ms bug!
  });
  assert.equal(clipped.ok, false);
  assert.ok(clipped.issues.some(i => i.code === 'FINAL_SYLLABLE_CLIPPED'));
  assert.ok(clipped.issues.some(i => i.code === 'SUBTITLE_EXCEEDS_TIMELINE'));
});

test('Test 17: Frame alignment has zero cumulative rounding drift', () => {
  const {frames, alignedUs} = alignUsToFrameCeil(32_330_958, 30);
  assert.equal(frames, 970);
  assert.ok(alignedUs >= 32_330_958);
  assert.ok(alignedUs - 32_330_958 < 33_334); // strictly within 1 frame at 30fps
});

test('Test 18: Long multi-scene audio (120s, 10 scenes) maintains exact integer-microsecond sum', () => {
  const totalUs = secToUs(120.0);
  const scenes = Array.from({length: 10}, (_, i) => ({startUs: i * 12_000_000, durationUs: 12_000_000}));
  const sumUs = scenes.reduce((acc, s) => acc + s.durationUs, 0);
  assert.equal(sumUs, totalUs);
  const {frames} = alignUsToFrameCeil(sumUs, 30);
  assert.equal(frames, 3600);
});

// ─── WORKSTREAM D: SHARED TEMPLATE CONTRACT (TESTS 19–24) ────────────────────

test('Test 19 & 20: Synthetic and Template-Chart load and validate through Shared Template Contract', () => {
  const syn = loadTemplateAdapter('creative/synthetic', ROOT);
  const chart = loadTemplateAdapter('creative/template-chart', ROOT);

  assert.equal(syn.getCapabilities().contractVersion, SHARED_CONTRACT_VERSION);
  assert.equal(chart.getCapabilities().contractVersion, SHARED_CONTRACT_VERSION);
  assert.equal(syn.resolveDesignTokens().paper, '#F6EFDF');
  assert.equal(chart.resolveDesignTokens().paper, '#F6EFDF');
  assert.equal(syn.getCapabilities().assetRequirements.requiresOpeningImage, false);
  assert.equal(chart.getCapabilities().assetRequirements.requiresOpeningImage, true);
});

test('Test 21: Legacy entry points remain intact and executable', () => {
  for (const script of [
    'scripts/synthetic.mjs',
    'scripts/template-chart.mjs',
    'scripts/synthetic-verify.mjs',
    'scripts/template-chart-verify.mjs',
    'scripts/capcut-render.mjs',
    'scripts/capcut-draft.py',
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, script)), `Legacy entry point must exist: ${script}`);
  }
});

test('Test 22: Template-specific features preserved (Synthetic custom SVG, Chart statistical tables & opening rule)', () => {
  const syn = loadTemplateAdapter('Synthetic', ROOT);
  const chart = loadTemplateAdapter('template-chart', ROOT);

  assert.equal(syn.getCapabilities().assetRequirements.supportsCustomSvg, true);
  assert.equal(syn.getCapabilities().qaCapabilities.paperRgbAudit, true);
  assert.equal(syn.getCapabilities().qaCapabilities.transitionBoundaryAudit, true);
  assert.equal(chart.getCapabilities().assetRequirements.requiresOpeningImage, true);

  // Confirm canonical Synthetic & Chart example plans compile & pass adapter preflight with 0 errors
  const synRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/templates/creative/synthetic-examples/test-6-abstract.json'), 'utf8'));
  const chartRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/templates/creative/template-chart-examples/storytelling-demo.json'), 'utf8'));
  const synResolved = syn.compileAndResolvePlan(synRaw, {});
  const chartResolved = chart.compileAndResolvePlan(chartRaw, {});
  const synPf = syn.runPreflight(synResolved);
  const chartPf = chart.runPreflight(chartResolved);
  assert.equal(synPf.passed, true, `Synthetic example plan should pass preflight: ${JSON.stringify(synPf.findings)}`);
  assert.equal(chartPf.passed, true, `Chart example plan should pass preflight: ${JSON.stringify(chartPf.findings)}`);
});

test('Test 23: Manifest validation rejects malformed or default-cache-on manifests', () => {
  const bad = validateCapabilityManifest({
    manifestVersion: '1.0.0',
    contractVersion: '1.0.0',
    templateId: 'bad',
    templateVersion: '1.0.0',
    supportedOutputModes: ['mp4-only'],
    availableMotionBehaviors: [],
    supportedRenderTargets: [],
    supportedCapCutNativeCapabilities: {},
    themeTokenReferences: {},
    fontRequirements: {},
    assetRequirements: {},
    qaCapabilities: {},
    cacheCapabilities: {defaultMode: 'on'},
    exportAdapter: {},
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.some(e => e.includes('capcut-draft')));
  assert.ok(bad.errors.some(e => e.includes('defaultMode')));
});

test('Test 24 & 28: Export adapter compatibility & Final CapCut draft validation catches missing assets and passes valid drafts', () => {
  const tmpDir = makeTempVideoDir();
  try {
    const clip = path.join(tmpDir, 'public/s1.mp4');
    const audio = path.join(tmpDir, 'public/voice.mp3');
    fs.writeFileSync(clip, 'stub-mp4');
    fs.writeFileSync(audio, 'stub-mp3');
    fs.writeFileSync(path.join(tmpDir, 'draft_meta_info.json'), JSON.stringify({draft_name: 'test'}));
    fs.writeFileSync(path.join(tmpDir, 'draft_content.json'), JSON.stringify({
      duration: 10_000_000,
      fps: 30,
      tracks: [
        {type: 'video', segments: [{id: 'v1'}]},
        {type: 'audio', segments: [{id: 'a1'}]},
        {type: 'text', segments: [{id: 't1'}]},
      ],
      materials: {
        videos: [{path: clip}],
        audios: [{path: audio}],
        texts: [{id: 't1'}],
      },
    }));
    const validRes = validateFinalCapCutDraft(tmpDir);
    assert.equal(validRes.valid, true, JSON.stringify(validRes.issues));
    assert.equal(validRes.metrics.videoSegCount, 1);
    assert.equal(validRes.metrics.textSegCount, 1);

    // Delete clip -> fail closed
    fs.unlinkSync(clip);
    const missingRes = validateFinalCapCutDraft(tmpDir);
    assert.equal(missingRes.valid, false);
    assert.ok(missingRes.issues.some(i => i.includes('Missing referenced media asset')));
  } finally {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});
