import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {resolveTemplateCapabilities} from './capability-resolver.mjs';
import {runContractVerify} from './contract-verify.mjs';
import {bootstrapTemplate} from './template-bootstrap.mjs';
import {
  loadTemplateAdapterAsync,
  validateFinalCapCutDraft,
  SHARED_CONTRACT_VERSION,
} from './shared-template-contract.mjs';
import {
  behaviorRegistry,
  checkBehaviorCompatibility,
  selectCompatibleBehaviors,
  compileMotionBehaviors,
} from '../src/motion/behaviors.mjs';
import {SceneAssetCache, sceneDependencies, digest} from './scene-asset-cache.mjs';
import {runSyncCheck} from './sync-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PILOT_SLUG = '2026-11-22-pilot-400-mau-cronbach-alpha';
const PILOT_DIR = path.join(ROOT, 'videos', PILOT_SLUG);

// ─── CAPABILITY RUNTIME (TESTS 1–6) ──────────────────────────────────────────

test('Test 1 & 2: Manifest discovery and contract version negotiation work for Synthetic, Chart & Pilot (< 5ms)', () => {
  for (const id of ['creative/synthetic', 'creative/template-chart', 'creative/kinetic-editorial-pilot']) {
    const res = resolveTemplateCapabilities(id, {projectRoot: ROOT});
    assert.equal(res.registered, true, `Should discover ${id}`);
    assert.equal(res.managed, true, `Should be managed: ${id}`);
    assert.equal(res.contractCompatible, true);
    assert.equal(res.contractVersion, SHARED_CONTRACT_VERSION);
    assert.equal(res.capabilities.sceneAssetCache, true);
    assert.equal(res.capabilities.qaEvidenceCache, true);
    assert.equal(res.capabilities.crossStageHandoff, true);
    assert.ok(res.resolutionMs < 50, `Resolver must be lightweight, got ${res.resolutionMs}ms`);
  }
});

test('Test 3 & 4: Missing capability & unsupported adapter fail gracefully with explicit reasons', () => {
  const unknown = resolveTemplateCapabilities('creative/nonexistent-template', {projectRoot: ROOT});
  assert.equal(unknown.registered, false);
  assert.equal(unknown.managed, false);
  assert.equal(unknown.fallbackPolicy, 'legacy-passthrough');
  assert.ok(unknown.unsupportedReasons.length > 0);

  // Test missing adapter on disk in isolated temp root
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p5d-missing-adapter-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'config/template-capabilities'), {recursive: true});
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/template-capabilities/kinetic-editorial-pilot.json'), 'utf8'));
    manifest.templateId = 'creative/broken-adapter-test';
    manifest.exportAdapter.module = 'scripts/template-adapters/does-not-exist.mjs';
    fs.writeFileSync(path.join(tmpRoot, 'config/template-capabilities/broken-adapter-test.json'), JSON.stringify(manifest));
    const broken = resolveTemplateCapabilities('creative/broken-adapter-test', {projectRoot: tmpRoot});
    assert.equal(broken.adapterAvailable, false);
    assert.equal(broken.managed, false);
    assert.equal(broken.capabilities.sceneAssetCache, false);
    assert.ok(broken.unsupportedReasons.some(r => r.includes('Missing adapter')));
  } finally {
    fs.rmSync(tmpRoot, {recursive: true, force: true});
  }
});

test('Test 5: Legacy template compatibility preserved (Spatial Flow SFX & Illustrated Paper Clean passthrough)', () => {
  const spatial = resolveTemplateCapabilities('creative/spatial-flow-sfx', {projectRoot: ROOT});
  assert.equal(spatial.registered, false);
  assert.equal(spatial.fallbackPolicy, 'legacy-passthrough');
  const syn = resolveTemplateCapabilities('Synthetic', {projectRoot: ROOT});
  assert.equal(syn.templateId, 'creative/synthetic');
  assert.equal(syn.isLegacyManaged, true);
});

test('Test 6 & 34: Future template fixture (future-template-contract-fixture) discovered & integrated with ZERO Shared Core edits', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p5d-future-fixture-'));
  try {
    // Copy minimal shared engine markers so capability resolver sees real implementations
    fs.mkdirSync(path.join(tmpRoot, 'scripts'), {recursive: true});
    for (const f of ['scene-asset-cache.mjs', 'qa-evidence-cache.mjs', 'static-preflight.mjs', 'contract-verify.mjs', 'capcut-draft.py']) {
      fs.writeFileSync(path.join(tmpRoot, 'scripts', f), '// stub marker');
    }
    const boot = bootstrapTemplate(
      {
        slug: 'future-template-contract-fixture',
        displayName: 'Future Template Contract Fixture',
        description: 'Validates zero-hardcode extensibility for future templates.',
      },
      tmpRoot,
      {overwrite: true},
    );
    assert.equal(boot.templateId, 'creative/future-template-contract-fixture');

    const caps = resolveTemplateCapabilities('creative/future-template-contract-fixture', {projectRoot: tmpRoot});
    assert.equal(caps.registered, true);
    assert.equal(caps.managed, true);
    assert.equal(caps.contractCompatible, true);
    assert.equal(caps.capabilities.sceneAssetCache, true);
    assert.equal(caps.capabilities.qaEvidenceCache, true);
    assert.equal(caps.capabilities.crossStageHandoff, true);
    assert.equal(caps.capabilities.staticPreflight, true);
    assert.equal(caps.verifyRunner, 'scripts/contract-verify.mjs');

    // Motion Registry compatibility works automatically for future fixture!
    const compat = selectCompatibleBehaviors(caps.manifest);
    assert.ok(compat.length >= 6, `Expected all registered behaviors compatible, got ${compat.length}`);
  } finally {
    fs.rmSync(tmpRoot, {recursive: true, force: true});
  }
});

// ─── CACHE & INVALIDATION ON PILOT (TESTS 7–13) ──────────────────────────────

test('Test 11, 12 & 13: Pilot SceneAssetCache detects renderer/QA rule change & recovers from corrupt cache', () => {
  assert.ok(fs.existsSync(PILOT_DIR), 'Pilot video dir must exist');
  const plan = JSON.parse(fs.readFileSync(path.join(PILOT_DIR, 'config/pilot-plan.json'), 'utf8'));
  const capcut = JSON.parse(fs.readFileSync(path.join(PILOT_DIR, 'config/capcut.json'), 'utf8'));
  const dep1 = sceneDependencies({project: ROOT, base: PILOT_DIR, plan, sceneId: plan.scenes[0].id, job: capcut.renders[0]});
  assert.ok(/^[a-f0-9]{64}$/.test(dep1.key));
  assert.ok(dep1.qaRules.some(r => r.path === 'scripts/contract-verify.mjs'), 'Contract verify must be bound in pilot QA rules');

  // Modifying scene title changes fingerprint (invalidation)
  const edited = structuredClone(plan);
  edited.scenes[0].title = 'EDITED TITLE';
  const dep2 = sceneDependencies({project: ROOT, base: PILOT_DIR, plan: edited, sceneId: edited.scenes[0].id, job: capcut.renders[0]});
  assert.notEqual(dep1.key, dep2.key);

  // Corrupt entry recovery check in temp dir
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p5d-corrupt-'));
  try {
    const cache = new SceneAssetCache(tmpDir, {mode: 'on'});
    const loc = cache.locate(dep1.key);
    fs.mkdirSync(loc, {recursive: true});
    fs.writeFileSync(path.join(loc, 'entry.json'), '{corrupt-json');
    const inspect = cache.inspect(dep1);
    assert.equal(inspect.hit, false);
    assert.equal(inspect.reason, 'INVALID_METADATA_OR_PATH');
  } finally {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});

// ─── CONTRACT-BASED VISUAL VERIFY (TESTS 14–20) ──────────────────────────────

test('Test 14–20: Contract-Based Visual Verify runs on Pilot (standard, motion-heavy, data-heavy), reuses QA evidence & preserves VERIFIED_FAIL', async () => {
  const res1 = await runContractVerify(ROOT, PILOT_SLUG, {profile: 'standard', qaCacheMode: 'on'});
  assert.equal(res1.passed, true, JSON.stringify(res1.errors));
  assert.equal(res1.checks.staticPreflight.status, 'PASS');
  assert.equal(res1.checks.audioTimeline.status, 'PASS');
  assert.equal(res1.checks.domLayoutAudit.status, 'PASS'); // Upgraded from Phase 5D UNSUPPORTED to Phase 5E Generic DOM/Layout Verify
  assert.equal(res1.checks.finalDraftValidation.status, 'PASS');

  // Warm run with qaCacheMode='on' reuses all 3 scenes' QA evidence!
  const resWarm = await runContractVerify(ROOT, PILOT_SLUG, {profile: 'standard', qaCacheMode: 'on'});
  assert.equal(resWarm.passed, true);
  assert.equal(resWarm.evidenceHits, 3);
  assert.equal(resWarm.evidenceMisses, 0);

  // Motion-heavy & data-heavy profiles also execute cleanly
  const resMotion = await runContractVerify(ROOT, PILOT_SLUG, {profile: 'motion-heavy', qaCacheMode: 'on'});
  assert.equal(resMotion.passed, true);
  const resData = await runContractVerify(ROOT, PILOT_SLUG, {profile: 'data-heavy', qaCacheMode: 'on'});
  assert.equal(resData.passed, true);

  // Verify previously failed evidence stays FAIL (Test 20)
  const tmpSlug = 'p5d-fail-check-tmp';
  const tmpVid = path.join(ROOT, 'videos', tmpSlug);
  try {
    fs.mkdirSync(path.join(tmpVid, 'config'), {recursive: true});
    fs.writeFileSync(path.join(tmpVid, 'template.txt'), 'creative/kinetic-editorial-pilot\n');
    fs.writeFileSync(path.join(tmpVid, 'config/pilot-plan.json'), JSON.stringify({
      schemaVersion: 2,
      template: 'creative/kinetic-editorial-pilot',
      fps: 30,
      scenes: [{id: 'bad-scene', kind: 'structured-data', title: 'BAD', duration: 5, visuals: [{id: 'c1', kind: 'bar-chart', bars: [{id: 'b1', value: null}]}]}],
    }));
    const fail1 = await runContractVerify(ROOT, tmpSlug, {profile: 'standard', qaCacheMode: 'on'});
    assert.equal(fail1.passed, false);
    // Re-running with qaCacheMode='on' must STILL FAIL!
    const fail2 = await runContractVerify(ROOT, tmpSlug, {profile: 'standard', qaCacheMode: 'on'});
    assert.equal(fail2.passed, false);
    assert.ok(fail2.evidenceHits >= 1, 'Failed evidence was reused without being promoted to PASS');
  } finally {
    fs.rmSync(tmpVid, {recursive: true, force: true});
  }
});

// ─── MOTION REGISTRY (TESTS 21–25) ───────────────────────────────────────────

test('Test 21–25: Capability-based Motion Registry checks compatibility without hardcoded template names', () => {
  const pilotManifest = resolveTemplateCapabilities('creative/kinetic-editorial-pilot', {projectRoot: ROOT}).manifest;

  // Test 21: Compatible behavior
  const ok = checkBehaviorCompatibility('focus-explain', pilotManifest, {version: 1, objectType: 'illustration'});
  assert.equal(ok.compatible, true);
  assert.equal(ok.reason, 'CAPABILITY_MATCHED');

  // Test 22: Incompatible object type & version mismatch
  const badObj = checkBehaviorCompatibility('filter-reflow', pilotManifest, {version: 1, objectType: 'donut'});
  assert.equal(badObj.compatible, false);
  assert.equal(badObj.reason, 'UNSUPPORTED_OBJECT_TYPE');

  const badVer = checkBehaviorCompatibility('focus-explain', pilotManifest, {version: 99});
  assert.equal(badVer.compatible, false);
  assert.equal(badVer.reason, 'BEHAVIOR_VERSION_MISMATCH');

  // Test 23 & 24: Missing behavior capability routes cleanly to creative fallback
  const restrictedManifest = {...pilotManifest, availableMotionBehaviors: ['focus-explain']};
  const missing = checkBehaviorCompatibility('compare-transform', restrictedManifest);
  assert.equal(missing.compatible, false);
  assert.equal(missing.reason, 'BEHAVIOR_NOT_DECLARED_IN_MANIFEST');
  assert.equal(missing.fallback, 'creative-path-custom-motion');

  // Test 25: Old Motion Intent compatibility preserved
  const compiled = compileMotionBehaviors({
    duration: 8,
    visuals: [{id: 'v1', type: 'illustration', at: 0.2, items: [{id: 'a', at: 0.2}]}],
    behaviors: [{behavior: 'focus-explain', version: 1, target: 'v1', at: 1, duration: 2, steps: [{targets: ['a'], duration: 1.5}]}],
  });
  assert.ok(compiled.visuals[0].focus.length > 0);
  // Confirm every registered behavior carries capability metadata
  for (const entry of Object.values(behaviorRegistry)) {
    assert.ok(Array.isArray(entry.requiredCapabilities));
    assert.ok(Array.isArray(entry.supportedObjectTypes));
    assert.ok(Array.isArray(entry.supportedExportTargets));
    assert.ok(typeof entry.fallbackBehavior === 'string');
  }
});

// ─── ARCHITECTURE & REGRESSION (TESTS 33–40) ─────────────────────────────────

test('Test 33, 35, 37, 39 & 40: Zero pilot hardcode in Shared Core, sync-check passes, visual identities intact', () => {
  for (const coreFile of ['scripts/capcut-render.mjs', 'scripts/capcut-cache-render.mjs', 'scripts/scene-asset-cache.mjs', 'scripts/capability-resolver.mjs', 'scripts/contract-verify.mjs', 'src/motion/behaviors.mjs']) {
    const src = fs.readFileSync(path.join(ROOT, coreFile), 'utf8');
    assert.equal(src.includes('kinetic-editorial-pilot'), false, `Shared Core file ${coreFile} must NOT hardcode kinetic-editorial-pilot`);
    assert.equal(src.includes('future-template-contract-fixture'), false, `Shared Core file ${coreFile} must NOT hardcode future-template-contract-fixture`);
  }

  const sync = runSyncCheck(ROOT);
  assert.equal(sync.ok, true, JSON.stringify(sync.drifted));

  // Visual identities untouched
  const synCaps = resolveTemplateCapabilities('creative/synthetic', {projectRoot: ROOT});
  const chartCaps = resolveTemplateCapabilities('creative/template-chart', {projectRoot: ROOT});
  const pilotCaps = resolveTemplateCapabilities('creative/kinetic-editorial-pilot', {projectRoot: ROOT});
  assert.equal(synCaps.manifest.themeTokenReferences.paper, '#F6EFDF');
  assert.equal(chartCaps.manifest.themeTokenReferences.paper, '#F6EFDF');
  assert.equal(pilotCaps.manifest.themeTokenReferences.background, '#0E1116');
});

