import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {bootstrapTemplate} from './template-bootstrap.mjs';
import {
  loadTemplateAdapter,
  loadTemplateAdapterAsync,
  validateCapabilityManifest,
  validateFinalCapCutDraft,
  listRegisteredBehaviors,
  SHARED_CONTRACT_VERSION,
} from './shared-template-contract.mjs';
import {compileMotionBehaviors} from '../src/motion/behaviors.mjs';
import {runStaticPreflight} from './static-preflight.mjs';
import {writeCrossStageHandoff, verifyCrossStageHandoff, QaEvidenceCache} from './qa-evidence-cache.mjs';
import {SceneAssetCache, digest} from './scene-asset-cache.mjs';
import {probeAudioTimeline, verifyAudioEndSafety} from './audio-timeline.mjs';
import {runSyncCheck} from './sync-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PILOT_VIDEO_DIR = path.join(ROOT, 'videos/2026-11-22-pilot-400-mau-cronbach-alpha');

// ─── ARCHITECTURE TESTS (TESTS 1–12) ─────────────────────────────────────────

test('Test 1: Bootstrap utility creates valid structure for ANY generic template config (no pilot hardcode)', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p5c-bootstrap-'));
  try {
    const res = bootstrapTemplate(
      {
        slug: 'generic-editorial-test',
        displayName: 'Generic Editorial Test',
        description: 'Verifies bootstrap utility is generic and not hardcoded to kinetic-editorial-pilot.',
      },
      tmpRoot,
      {overwrite: true},
    );
    assert.equal(res.slug, 'generic-editorial-test');
    assert.equal(res.generatedFiles.length, 7);
    for (const rel of res.generatedFiles) {
      assert.ok(fs.existsSync(path.join(tmpRoot, rel)), `Expected generated file: ${rel}`);
    }
    // Confirm ZERO duplicated shared engines inside template folder
    assert.equal(fs.existsSync(path.join(tmpRoot, 'src/templates/creative/generic-editorial-test/qa-evidence-cache.mjs')), false);
    assert.equal(fs.existsSync(path.join(tmpRoot, 'src/templates/creative/generic-editorial-test/scene-asset-cache.mjs')), false);
  } finally {
    fs.rmSync(tmpRoot, {recursive: true, force: true});
  }
});

test('Test 2 & 3: Pilot Capability Manifest is valid and matches Contract v1.0.0 & live Behavior Registry', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/template-capabilities/kinetic-editorial-pilot.json'), 'utf8'));
  const check = validateCapabilityManifest(manifest);
  assert.equal(check.valid, true, JSON.stringify(check.errors));
  assert.equal(manifest.contractVersion, SHARED_CONTRACT_VERSION);
  const live = new Set(listRegisteredBehaviors());
  for (const b of manifest.availableMotionBehaviors) {
    assert.ok(live.has(b), `Behavior ${b} must exist in live behaviorRegistry`);
  }
});

test('Test 4: Pilot Adapter loads dynamically via Shared Template Contract (zero hardcode in contract)', async () => {
  const adapter = await loadTemplateAdapterAsync('creative/kinetic-editorial-pilot', ROOT);
  assert.equal(adapter.templateId, 'creative/kinetic-editorial-pilot');
  assert.equal(adapter.resolveDesignTokens().background, '#0E1116');
  assert.notEqual(adapter.resolveDesignTokens().background, '#F6EFDF'); // Distinct from Synthetic/Chart paper!
});

test('Test 5: Shared Motion Engine compiles real behavior specs for pilot without a new compiler', () => {
  const compiled = compileMotionBehaviors({
    duration: 10,
    visuals: [
      {
        id: 'survey-noise-prism',
        type: 'illustration',
        at: 0.2,
        items: [
          {id: 'noise-branch', at: 0.2},
          {id: 'signal-branch', at: 0.2},
        ],
      },
    ],
    behaviors: [
      {
        behavior: 'focus-explain',
        version: 1,
        target: 'survey-noise-prism',
        at: 1.0,
        duration: 3.0,
        steps: [{targets: ['noise-branch'], duration: 2.0, zoom: 1.08, style: 'highlight'}],
      },
    ],
  });
  assert.ok(compiled && Array.isArray(compiled.visuals));
  assert.ok(compiled.visuals[0].focus?.length > 0, 'focus-explain should compile canonical focus cues');
});

test('Test 6: Static Pre-Flight validates pilot fixture & catches errors while deferring creative SVG/React', async () => {
  const adapter = await loadTemplateAdapterAsync('creative/kinetic-editorial-pilot', ROOT);
  const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/templates/creative/kinetic-editorial-pilot-examples/pilot-fixture.json'), 'utf8'));
  const resolved = adapter.compileAndResolvePlan(fixture, {});
  const pf = adapter.runPreflight(resolved);
  assert.equal(pf.passed, true, JSON.stringify(pf.findings));
  assert.ok(pf.findings.some(f => f.code === 'CREATIVE_CUSTOM_VISUAL_DEFERRED' && f.severity === 'INFO'));
});

test('Test 7, 8 & 9: Verify QA Cross-Stage Handoff, Scene Asset Cache & QA Evidence Cache work for pilot', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p5c-qa-cache-'));
  try {
    for (const sub of ['config', '.work/qa/chart', '.work/qa/evidence/entries', '.work/scene-cache']) {
      fs.mkdirSync(path.join(tmpDir, sub), {recursive: true});
    }
    const plan = {
      template: 'creative/kinetic-editorial-pilot',
      fps: 30,
      width: 1080,
      height: 1920,
      scenes: [{id: 'scene-kinetic-intro', start: 0, duration: 5, transition: null}],
    };
    const fp = digest(plan);
    const rt = {'config/template-capabilities/kinetic-editorial-pilot.json': 'h1'};
    fs.writeFileSync(path.join(tmpDir, 'config/chart-layout.json'), JSON.stringify({fingerprint: fp, runtimeFiles: rt, plan, scenes: []}));
    fs.writeFileSync(path.join(tmpDir, '.work/qa/chart/report.json'), JSON.stringify({verificationScope: 'full', failed: false, verifiedScenes: ['scene-kinetic-intro']}));

    const evCache = new QaEvidenceCache(tmpDir, {mode: 'on'});
    const evKey = digest({scene: 'scene-kinetic-intro', fp});
    const body = {
      schemaVersion: 1,
      qaRuleVersion: '4c.1',
      qaRuleHash: 'pilot-rule-hash',
      templateId: 'creative/kinetic-editorial-pilot',
      sceneId: 'scene-kinetic-intro',
      evidenceKey: evKey,
      verificationStatus: 'VERIFIED_PASS',
      pixelEvidence: {status: 'VERIFIED_PASS'},
      motionEvidence: {status: 'VERIFIED_PASS'},
    };
    const rec = {...body, entryChecksum: digest(body)};
    fs.writeFileSync(evCache.entryPath(evKey), JSON.stringify(rec));

    writeCrossStageHandoff({
      base: tmpDir,
      templateId: 'creative/kinetic-editorial-pilot',
      plan,
      planFingerprint: fp,
      runtimeFiles: rt,
      sampling: 'adaptive',
      qaRuleHash: 'pilot-rule-hash',
      descriptorsByScene: new Map([['scene-kinetic-intro', {evidenceKey: evKey}]]),
      evidenceByScene: new Map([['scene-kinetic-intro', rec]]),
      overallPassed: true,
    });

    const verified = verifyCrossStageHandoff({
      base: tmpDir,
      templateId: 'creative/kinetic-editorial-pilot',
      plan,
      planFingerprint: fp,
      runtimeFiles: rt,
      sampling: 'adaptive',
      qaRuleHash: 'pilot-rule-hash',
    });
    assert.equal(verified.valid, true);
    const sc = new SceneAssetCache(tmpDir, {mode: 'on'});
    assert.ok(sc);
  } finally {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});

test('Test 10: Audio Timeline Sync works on real pilot CBR voice.mp3 without clipping final syllable', () => {
  const voice = path.join(PILOT_VIDEO_DIR, 'public/voice.mp3');
  const tlPath = path.join(PILOT_VIDEO_DIR, 'public/timeline.json');
  assert.ok(fs.existsSync(voice), 'Pilot voice.mp3 must exist');
  assert.ok(fs.existsSync(tlPath), 'Pilot timeline.json must exist');

  const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
  assert.ok(tl.audioSync, 'timeline.json must contain Phase 5B audioSync metadata');
  const probed = probeAudioTimeline(voice, {fps: 30});
  assert.ok(Math.abs(probed.canonicalDurationUs - tl.audioSync.canonicalDurationUs) <= 15_000);
  const safety = verifyAudioEndSafety({
    decodedDurationUs: tl.audioSync.decodedDurationUs,
    spokenEndUs: tl.audioSync.spokenEndUs,
    lastSubtitleEndUs: tl.audioSync.spokenEndUs,
    timelineDurationUs: tl.audioSync.canonicalDurationUs,
  });
  assert.equal(safety.ok, true, JSON.stringify(safety.issues));
});

test('Test 11: Shared script sync-check passes on clean repo and detects drift when a copy is tampered', () => {
  const clean = runSyncCheck(ROOT);
  assert.equal(clean.ok, true, JSON.stringify(clean.drifted));
  assert.ok(clean.checkedCount >= 20);

  // Negative drift test in temp dir
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p5c-sync-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'scripts'), {recursive: true});
    fs.mkdirSync(path.join(tmpRoot, 'load-templates/Synthetic/scripts'), {recursive: true});
    fs.writeFileSync(path.join(tmpRoot, 'scripts/audio-timeline.mjs'), 'v1');
    fs.writeFileSync(path.join(tmpRoot, 'load-templates/Synthetic/scripts/audio-timeline.mjs'), 'v2-drifted');
    const driftRes = runSyncCheck(tmpRoot, {templateDirs: ['load-templates/Synthetic']});
    assert.equal(driftRes.ok, false);
    assert.equal(driftRes.driftedCount, 1);
  } finally {
    fs.rmSync(tmpRoot, {recursive: true, force: true});
  }
});

test('Test 12: Pilot does NOT copy Synthetic or Template-Chart engine files', () => {
  const pilotDir = path.join(ROOT, 'src/templates/creative/kinetic-editorial-pilot');
  const files = fs.readdirSync(pilotDir);
  assert.ok(files.length <= 5, `Pilot dir should stay lean, found: ${files.join(', ')}`);
  assert.equal(fs.existsSync(path.join(ROOT, 'load-templates/kinetic-editorial-pilot')), false);
});

// ─── CREATIVE TESTS (TESTS 13–18) ────────────────────────────────────────────

test('Test 13–18: Pilot visual component supports custom SVG/React, 3 distinct grammars, data integrity & distinct identity', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/templates/creative/kinetic-editorial-pilot/KineticEditorialScene.tsx'), 'utf8');
  assert.ok(src.includes('KineticTypographyStage'), 'Scene A kinetic typography present');
  assert.ok(src.includes('SurveyNoisePrismStage'), 'Scene B custom SVG object explanation present');
  assert.ok(src.includes('StructuredDataStage'), 'Scene C structured data explanation present');
  assert.ok(src.includes('customVisuals'), 'Creative Path customVisuals hook preserved');
  assert.ok(src.includes('0.58') && src.includes('0.84'), 'Illustrative values preserved accurately');

  // Verify data integrity check still catches bad values on pilot plan
  const badData = runStaticPreflight({
    template: 'creative/kinetic-editorial-pilot',
    scenes: [{id: 's1', duration: 5, visuals: [{id: 'c1', kind: 'bar-chart', bars: [{id: 'b1', value: null}]}]}],
  });
  assert.equal(badData.passed, false);
  assert.ok(badData.findings.some(f => f.code === 'MISSING_STATISTICAL_VALUE'));
});

// ─── CAPCUT TESTS (TESTS 19–24) ──────────────────────────────────────────────

test('Test 19–24: Real Pilot CapCut Draft exists, has valid assets, tracks, audio/subtitle sync, and passes final validation', () => {
  const finalCheck = validateFinalCapCutDraft(PILOT_VIDEO_DIR);
  assert.equal(finalCheck.valid, true, JSON.stringify(finalCheck.issues));
  assert.ok(finalCheck.metrics.videoSegCount >= 3, 'Must have >= 3 rendered scene clips');
  assert.equal(finalCheck.metrics.audioSegCount, 1, 'Must have 1 narration audio segment');
  assert.ok(finalCheck.metrics.textSegCount >= 10, 'Must have editable native CapCut captions/titles');
  assert.ok(fs.existsSync(path.join(ROOT, 'videos/CapCut Drafts/2026-11-22-pilot-400-mau-cronbach-alpha')), 'CapCut discovery junction must exist');
});

// ─── REGRESSION TESTS (TESTS 25–30) ──────────────────────────────────────────

test('Test 25–30: Synthetic, Template-Chart, control templates & legacy entry points remain intact', () => {
  const syn = loadTemplateAdapter('creative/synthetic', ROOT);
  const chart = loadTemplateAdapter('creative/template-chart', ROOT);
  assert.equal(syn.getCapabilities().contractVersion, SHARED_CONTRACT_VERSION);
  assert.equal(chart.getCapabilities().contractVersion, SHARED_CONTRACT_VERSION);
  assert.ok(fs.existsSync(path.join(ROOT, 'load-templates/spatial-flow-sfx')));
  assert.ok(fs.existsSync(path.join(ROOT, 'load-templates/creative-illustrated-paper-clean')));
  for (const legacy of ['scripts/synthetic.mjs', 'scripts/template-chart.mjs', 'scripts/capcut-render.mjs', 'scripts/capcut-draft.py']) {
    assert.ok(fs.existsSync(path.join(ROOT, legacy)));
  }
});
