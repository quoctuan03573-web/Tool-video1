import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  EVIDENCE_SCHEMA_VERSION,
  QA_RULE_VERSION,
  resolveQaCacheMode,
  computeSceneFrameFingerprints,
  computeSceneMotionFingerprint,
  buildSceneEvidenceDescriptor,
  QaEvidenceCache,
  mergeSyntheticActualMotion,
  mergeTemplateChartActualMotion,
} from './qa-evidence-cache.mjs';
import {digest} from './scene-asset-cache.mjs';
import {buildErrorSummary} from './verify-qa-utils.mjs';

const project = path.resolve(process.cwd());

function makeTempVideo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-ev-test-'));
  const qa = path.join(dir, '.work/qa/chart');
  fs.mkdirSync(qa, {recursive: true});
  fs.mkdirSync(path.join(dir, 'config'), {recursive: true});
  fs.mkdirSync(path.join(dir, 'public'), {recursive: true});
  return {dir, qa};
}

function makePlan() {
  return {
    schemaVersion: 2,
    template: 'creative/synthetic',
    fps: 30,
    width: 1080,
    height: 1920,
    scenes: [
      {
        id: 'scene-1',
        start: 0,
        duration: 5,
        title: 'Scene 1',
        visuals: [{id: 'v1', type: 'scene-story', items: [{id: 'a', label: 'A', at: 0.2, duration: 0.5}]}],
      },
      {
        id: 'scene-2',
        start: 5,
        duration: 5,
        title: 'Scene 2',
        transition: {kind: 'paper-slide', duration: 0.62},
        visuals: [{id: 'v2', type: 'scene-story', items: [{id: 'b', label: 'B', at: 0.3, duration: 0.5}]}],
      },
    ],
  };
}

function writeFakePngs(qa, sceneId, count = 3) {
  const res = [];
  for (let i = 0; i < count; i++) {
    const name = `${sceneId}-${i * 30}.png`;
    fs.writeFileSync(path.join(qa, name), Buffer.from(`fake-png-${sceneId}-${i}`));
    res.push({
      scene: sceneId,
      time: i,
      file: name,
      status: 'rendered',
      issues: [],
      checked: 1,
      objectStates: [{id: 'a', opacity: 1, box: [100 + i * 20, 200, 120, 80]}],
      transitionState: sceneId === 'scene-2' && i === 0 ? {active: true, kind: 'paper-slide', outgoingRendered: true} : null,
    });
  }
  return res;
}

function baseDescriptor(dir, qa, plan, sceneIndex, sceneResults, overrides = {}) {
  const scene = plan.scenes[sceneIndex];
  return buildSceneEvidenceDescriptor({
    project,
    base: dir,
    qaDir: qa,
    templateKind: 'synthetic',
    plan,
    scene,
    sceneIndex,
    subtitles: overrides.subtitles ?? [{start: 0.5, end: 2.5, text: 'hello'}],
    words: overrides.words ?? [{word: 'hello', start: 0.6, end: 1.0}],
    sampling: overrides.sampling ?? 'adaptive',
    cacheKeys: overrides.cacheKeys ?? {globalHash: digest('g1'), sceneHashes: {'scene-1': digest('s1'), 'scene-2': digest('s2')}},
    sceneResults,
    qaRuleHash: overrides.qaRuleHash ?? digest('rule-v1'),
    auditImplVersion: overrides.auditImplVersion ?? digest('impl-v1'),
  });
}

test('1-2. PASS evidence atomic write, checksum verification, and warm hit reuse', async () => {
  const {dir, qa} = makeTempVideo();
  try {
    const plan = makePlan();
    const res1 = writeFakePngs(qa, 'scene-1');
    const cache = new QaEvidenceCache(dir, {mode: 'on'});
    const desc = baseDescriptor(dir, qa, plan, 0, res1);

    assert.equal(cache.inspect(desc).state, 'UNVERIFIED');
    await cache.writeEntry(desc, {
      pixelEvidence: {status: 'VERIFIED_PASS', bgSamplesChecked: 3, bgRgbSum: [720, 690, 640], bgFailures: [], transitionReport: null},
      motionEvidence: {status: 'VERIFIED_PASS', samples: 3, objectStateChanges: 2, stalledIntervals: [], continuityReview: []},
      layoutFindingsSummary: {failedFrames: 0, issueCount: 0, kinds: []},
      detailedFindingsRef: '.work/qa/chart/report.json',
    });

    const hit = cache.inspect(desc);
    assert.equal(hit.state, 'VERIFIED_PASS');
    assert.equal(hit.entry.schemaVersion, EVIDENCE_SCHEMA_VERSION);
    assert.equal(hit.entry.qaRuleVersion, QA_RULE_VERSION);
    assert.equal(hit.entry.frameFingerprints.length, 3);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('3. Failed evidence reuse preserves VERIFIED_FAIL and NEVER promotes to PASS', async () => {
  const {dir, qa} = makeTempVideo();
  try {
    const plan = makePlan();
    const res1 = writeFakePngs(qa, 'scene-1');
    res1[1].status = 'failed';
    res1[1].issues = [{scene: 'scene-1', time: 1, component: 'label-a', kind: 'text-overlap', severity: 'error', box: [10, 20, 100, 40]}];
    const cache = new QaEvidenceCache(dir, {mode: 'on'});
    const desc = baseDescriptor(dir, qa, plan, 0, res1);

    await cache.writeEntry(desc, {
      pixelEvidence: {status: 'VERIFIED_PASS', bgSamplesChecked: 3, bgRgbSum: [720, 690, 640], bgFailures: [], transitionReport: null},
      motionEvidence: {status: 'VERIFIED_FAIL', samples: 3, objectStateChanges: 0, stalledIntervals: [{start: 0, end: 3, spokenWords: 5}], continuityReview: []},
      layoutFindingsSummary: {failedFrames: 1, issueCount: 1, kinds: ['text-overlap']},
      detailedFindingsRef: '.work/qa/chart/report.json',
    });

    const hit = cache.inspect(desc);
    assert.equal(hit.state, 'VERIFIED_FAIL');
    assert.notEqual(hit.state, 'VERIFIED_PASS');
    assert.equal(hit.entry.motionEvidence.stalledIntervals.length, 1);

    const merged = mergeSyntheticActualMotion(plan, ['scene-1'], new Map([['scene-1', hit.entry]]));
    assert.equal(merged.stalledFailures.length, 1);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('4. Corrupt evidence JSON or tampered entryChecksum is rejected as INVALID', async () => {
  const {dir, qa} = makeTempVideo();
  try {
    const plan = makePlan();
    const res1 = writeFakePngs(qa, 'scene-1');
    const cache = new QaEvidenceCache(dir, {mode: 'on'});
    const desc = baseDescriptor(dir, qa, plan, 0, res1);
    await cache.writeEntry(desc, {
      pixelEvidence: {status: 'VERIFIED_PASS', bgSamplesChecked: 3, bgRgbSum: [720, 690, 640], bgFailures: [], transitionReport: null},
      motionEvidence: {status: 'VERIFIED_PASS', samples: 3, objectStateChanges: 2, stalledIntervals: [], continuityReview: []},
      layoutFindingsSummary: {failedFrames: 0, issueCount: 0, kinds: []},
      detailedFindingsRef: '.work/qa/chart/report.json',
    });

    const p = cache.entryPath(desc.evidenceKey);
    // Tamper status from VERIFIED_FAIL/PASS without updating entryChecksum
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    raw.pixelEvidence.bgSamplesChecked = 999;
    fs.writeFileSync(p, JSON.stringify(raw));
    assert.equal(cache.inspect(desc).state, 'INVALID');
    assert.equal(cache.inspect(desc).reason, 'ENTRY_CHECKSUM_MISMATCH');

    // Corrupt JSON completely
    fs.writeFileSync(p, '{corrupt-json');
    assert.equal(cache.inspect(desc).state, 'INVALID');
    assert.equal(cache.inspect(desc).reason, 'CORRUPT_JSON');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('5. Invalidation matrix: QA rule, renderer/audit impl, font/asset, sampling, subtitle, audio/timeline, motion jump, transition, missing PNG', async () => {
  const {dir, qa} = makeTempVideo();
  try {
    const plan = makePlan();
    const res1 = writeFakePngs(qa, 'scene-1');
    const res2 = writeFakePngs(qa, 'scene-2');
    const d1 = baseDescriptor(dir, qa, plan, 0, res1);
    const d2 = baseDescriptor(dir, qa, plan, 1, res2);

    // QA rule change -> different key
    const dRule = baseDescriptor(dir, qa, plan, 0, res1, {qaRuleHash: digest('rule-v2')});
    assert.notEqual(dRule.evidenceKey, d1.evidenceKey);

    // Renderer / audit impl change -> different key
    const dImpl = baseDescriptor(dir, qa, plan, 0, res1, {auditImplVersion: digest('impl-v2')});
    assert.notEqual(dImpl.evidenceKey, d1.evidenceKey);

    // Font / asset global hash change -> different key
    const dFont = baseDescriptor(dir, qa, plan, 0, res1, {cacheKeys: {globalHash: digest('g2-font-change'), sceneHashes: {'scene-1': digest('s1'), 'scene-2': digest('s2')}}});
    assert.notEqual(dFont.evidenceKey, d1.evidenceKey);

    // Sampling strategy change -> different key
    const dSamp = baseDescriptor(dir, qa, plan, 0, res1, {sampling: 'legacy'});
    assert.notEqual(dSamp.evidenceKey, d1.evidenceKey);

    // Subtitle overlap / change -> different layoutConfigHash & key
    const dSub = baseDescriptor(dir, qa, plan, 0, res1, {subtitles: [{start: 0.5, end: 3.1, text: 'changed'}]});
    assert.notEqual(dSub.evidenceKey, d1.evidenceKey);

    // Audio / timeline word offset -> different motionFingerprint & key
    const dAudio = baseDescriptor(dir, qa, plan, 0, res1, {words: [{word: 'hello', start: 1.5, end: 2.0}]});
    assert.notEqual(dAudio.motionFingerprint, d1.motionFingerprint);
    assert.notEqual(dAudio.evidenceKey, d1.evidenceKey);

    // Motion jump (objectStates coordinate shift) -> different motionFingerprint & key
    const resJump = structuredClone(res1);
    resJump[1].objectStates[0].box[0] += 180;
    const dJump = baseDescriptor(dir, qa, plan, 0, resJump);
    assert.notEqual(dJump.motionFingerprint, d1.motionFingerprint);
    assert.notEqual(dJump.evidenceKey, d1.evidenceKey);

    // Scene dependency / transition discontinuity (editing scene-1 invalidates scene-2 motionFingerprint)
    const planMut = structuredClone(plan);
    planMut.scenes[0].visuals[0].items[0].label = 'A-edited';
    const d2After = baseDescriptor(dir, qa, planMut, 1, res2);
    assert.notEqual(d2After.motionFingerprint, d2.motionFingerprint);
    assert.notEqual(d2After.evidenceKey, d2.evidenceKey);

    // PNG pixel change (text clipping / object overlap defect) -> different frameSetDigest & key
    fs.writeFileSync(path.join(qa, res1[1].file), Buffer.from('mutated-pixels-with-overlap'));
    const dPix = baseDescriptor(dir, qa, plan, 0, res1);
    assert.notEqual(dPix.frameSetDigest, d1.frameSetDigest);
    assert.notEqual(dPix.evidenceKey, d1.evidenceKey);

    // Missing PNG asset -> framesOk = false -> INVALID
    fs.unlinkSync(path.join(qa, res1[2].file));
    const dMissing = baseDescriptor(dir, qa, plan, 0, res1);
    assert.equal(dMissing.framesOk, false);
    const cache = new QaEvidenceCache(dir, {mode: 'on'});
    assert.equal(cache.inspect(dMissing).state, 'INVALID');
    assert.equal(cache.inspect(dMissing).reason, 'MISSING_FRAME_FILES');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('6. Concurrent cache writes under per-key lock never corrupt entry', async () => {
  const {dir, qa} = makeTempVideo();
  try {
    const plan = makePlan();
    const res1 = writeFakePngs(qa, 'scene-1');
    const cacheA = new QaEvidenceCache(dir, {mode: 'on'});
    const cacheB = new QaEvidenceCache(dir, {mode: 'on'});
    const desc = baseDescriptor(dir, qa, plan, 0, res1);

    const payload = {
      pixelEvidence: {status: 'VERIFIED_PASS', bgSamplesChecked: 3, bgRgbSum: [720, 690, 640], bgFailures: [], transitionReport: null},
      motionEvidence: {status: 'VERIFIED_PASS', samples: 3, objectStateChanges: 2, stalledIntervals: [], continuityReview: []},
      layoutFindingsSummary: {failedFrames: 0, issueCount: 0, kinds: []},
      detailedFindingsRef: '.work/qa/chart/report.json',
    };

    await Promise.all([
      cacheA.writeEntry(desc, payload),
      cacheB.writeEntry(desc, payload),
      cacheA.writeEntry(desc, payload),
    ]);

    const verified = cacheA.inspect(desc);
    assert.equal(verified.state, 'VERIFIED_PASS');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('7. Mode resolution, security path validation, and Template-Chart merge equivalence', () => {
  const {dir} = makeTempVideo();
  try {
    assert.equal(resolveQaCacheMode(dir), 'off');
    assert.equal(resolveQaCacheMode(dir, 'on'), 'on');
    assert.equal(resolveQaCacheMode(dir, 'refresh'), 'refresh');
    assert.equal(resolveQaCacheMode(dir, 'verify'), 'verify');
    assert.throws(() => resolveQaCacheMode(dir, 'bogus'), /Invalid qa-cache mode/);

    const cache = new QaEvidenceCache(dir, {mode: 'on'});
    assert.throws(() => cache.entryPath('../escape'), /Invalid QA evidence key/);

    const plan = makePlan();
    const mergedTc = mergeTemplateChartActualMotion(
      plan,
      ['scene-1', 'scene-2'],
      new Map([
        ['scene-1', {motionEvidence: {samples: 5, objectStateChanges: 2, stalledIntervals: [], continuityReview: []}}],
        ['scene-2', {motionEvidence: {samples: 6, objectStateChanges: 3, stalledIntervals: [{start: 1, end: 3.5, spokenWords: 5}], continuityReview: []}}],
      ]),
    );
    assert.equal(mergedTc.payload.scenes.length, 2);
    assert.equal(mergedTc.stalledFailures.length, 1);

    const summary = buildErrorSummary([], {
      plan,
      extraErrors: [{scene: 'scene-2', component: 'motion', kind: 'ACTUAL_VISUAL_STALL', start: 1, end: 3.5}],
    });
    assert.equal(summary.groupedErrorCount, 1);
    assert.deepEqual(summary.affectedScenes, ['scene-2']);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

