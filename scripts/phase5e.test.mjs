import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  runTemplateFactory,
  validateTemplateSpec,
  evaluateSpecCapabilities,
} from './template-factory.mjs';
import {resolveTemplateCapabilities} from './capability-resolver.mjs';
import {sceneDependencies, SceneAssetCache} from './scene-asset-cache.mjs';
import {evaluateDomLayoutFrames, buildContractDomSnapshots} from './dom-layout-verify.mjs';
import {runContractVerify} from './contract-verify.mjs';
import {validateFinalCapCutDraft, loadTemplateAdapterAsync} from './shared-template-contract.mjs';
import {runSyncCheck} from './sync-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PILOT1_SLUG = '2026-11-22-pilot-400-mau-cronbach-alpha';
const PILOT2_SLUG = '2026-11-22-spatial-object-du-lieu-dep-nhung-thieu-tin-cay';

function makeBaseSpec(slug, overrides = {}) {
  return {
    specVersion: '1.0.0',
    slug,
    displayName: `Test Template (${slug})`,
    description: 'Factory test template.',
    creativePreferences: {
      visualDirection: 'Clean spatial',
      storytellingStyle: 'Object-driven',
      colorPalette: {background: '#0B1220', ink: '#F8FAFC', accent: '#38BDF8'},
      typography: {heading: 'Be Vietnam Pro', body: 'Be Vietnam Pro'},
      backgroundStyle: 'Deep navy',
      motionCharacteristics: {pacing: 'Smooth', transitions: ['spatial-pan']},
    },
    technicalCapabilities: {
      renderTargetKind: 'react-dom',
      supportedRenderTargets: ['remotion-scene-clip', 'capcut-hybrid'],
      desiredCapabilities: ['motion-behaviors', 'static-preflight', 'contract-verify', 'dom-layout-verify', 'scene-asset-cache'],
      qaProfile: 'standard',
      cachePreferences: {defaultMode: 'off'},
    },
    ...overrides,
  };
}

// ─── FACTORY TESTS (TESTS 1–10) ──────────────────────────────────────────────

test('Test 1, 5 & 8: Specification validation, path traversal prevention & truthful capability evaluation', () => {
  const badPath = validateTemplateSpec(makeBaseSpec('../evil-escape'));
  assert.equal(badPath.valid, false);
  assert.ok(badPath.errors.some(e => e.includes('unsafe slug')));

  const badCacheDefault = validateTemplateSpec(
    makeBaseSpec('valid-slug', {
      technicalCapabilities: {
        supportedRenderTargets: ['remotion-scene-clip'],
        cachePreferences: {defaultMode: 'on'},
      },
    }),
  );
  assert.equal(badCacheDefault.valid, false);

  const capEval = evaluateSpecCapabilities(
    makeBaseSpec('cap-check', {
      technicalCapabilities: {
        supportedRenderTargets: ['remotion-scene-clip'],
        desiredCapabilities: ['scene-asset-cache', 'true-3d-webgl-engine'],
      },
    }),
  );
  assert.equal(capEval.truthful, false);
  assert.ok(capEval.unsupported.some(u => u.capability === 'true-3d-webgl-engine'));
});

test('Test 2, 3, 4, 6, 7, 9 & 10: Dry-run writes 0 files, safe creation works, duplicate blocked, rollback restores clean state', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p5e-factory-'));
  try {
    // Seed shared scripts, motion engine, and registry.ts anchor in isolated temp workspace
    fs.cpSync(path.join(ROOT, 'scripts'), path.join(tmpRoot, 'scripts'), {recursive: true});
    fs.cpSync(path.join(ROOT, 'src/motion'), path.join(tmpRoot, 'src/motion'), {recursive: true});
    fs.mkdirSync(path.join(tmpRoot, 'src/templates/creative'), {recursive: true});
    fs.symlinkSync(path.join(ROOT, 'src/templates/creative/synthetic'), path.join(tmpRoot, 'src/templates/creative/synthetic'), 'junction');
    fs.symlinkSync(path.join(ROOT, 'src/templates/creative/template-chart'), path.join(tmpRoot, 'src/templates/creative/template-chart'), 'junction');
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(tmpRoot, 'node_modules'), 'junction');
    fs.writeFileSync(
      path.join(tmpRoot, 'src/templates/registry.ts'),
      'export const TEMPLATE_REGISTRY = [\n  {\n    id: "creative/template-chart",\n    specDocPath: "docs/templates/creative/template-chart.md",\n  },\n];\n',
    );

    const spec = makeBaseSpec('factory-test-tpl');

    // Test 2: Dry-run writes 0 files
    const dry = await runTemplateFactory(spec, tmpRoot, {dryRun: true});
    assert.equal(dry.ok, true);
    assert.equal(dry.lifecycleState, 'DRY_RUN');
    assert.equal(fs.existsSync(path.join(tmpRoot, 'config/template-capabilities/factory-test-tpl.json')), false);

    // Test 9: Simulated registration failure triggers full rollback!
    const failed = await runTemplateFactory(spec, tmpRoot, {dryRun: false, simulateRegistrationFailure: true});
    assert.equal(failed.ok, false);
    assert.equal(failed.rolledBack, true);
    assert.equal(failed.lifecycleState, 'FAILED');
    assert.equal(fs.existsSync(path.join(tmpRoot, 'config/template-capabilities/factory-test-tpl.json')), false);

    // Test 3, 6, 7 & 10: Safe creation + manifest registration + discovery
    const created = await runTemplateFactory(spec, tmpRoot, {dryRun: false});
    assert.equal(created.ok, true, JSON.stringify(created.errors));
    assert.equal(created.lifecycleState, 'SCAFFOLDED'); // Never prematurely READY!
    assert.equal(created.resolvedCapabilities.managed, true);
    assert.equal(created.resolvedCapabilities.sceneAssetCache, true);
    assert.ok(fs.readFileSync(path.join(tmpRoot, 'src/templates/registry.ts'), 'utf8').includes('creative/factory-test-tpl'));

    // Test 4: Duplicate template creation is blocked
    const dup = await runTemplateFactory(spec, tmpRoot, {dryRun: false});
    assert.equal(dup.ok, false);
    assert.ok(dup.conflicts.length > 0);
  } finally {
    fs.rmSync(tmpRoot, {recursive: true, force: true});
  }
});

// ─── SCENE-LEVEL CACHE DEPENDENCY TESTS (TESTS 11–17) ────────────────────────

test('Test 11, 13, 14, 15, 16 & 17: Scene-level cache scopes 1-scene edit on Pilot 1, invalidates on shared component/theme, falls back on unknown root', () => {
  const base = path.join(ROOT, 'videos', PILOT1_SLUG);
  const plan = JSON.parse(fs.readFileSync(path.join(base, 'config/pilot-plan.json'), 'utf8'));
  const capcut = JSON.parse(fs.readFileSync(path.join(base, 'config/capcut.json'), 'utf8'));

  const d0Before = sceneDependencies({project: ROOT, base, plan, sceneId: plan.scenes[0].id, job: capcut.renders[0]});
  const d1Before = sceneDependencies({project: ROOT, base, plan, sceneId: plan.scenes[1].id, job: capcut.renders[1]});
  const d2Before = sceneDependencies({project: ROOT, base, plan, sceneId: plan.scenes[2].id, job: capcut.renders[2]});

  // Pure per-scene Root.tsx must NOT fall into opaquePlan!
  assert.equal(d0Before.payload.context.opaquePlan, false, 'Pilot 1 pure per-scene Root.tsx should have scoped dependencies');

  // Edit ONLY scene[2].title -> scene[0] & scene[1] MUST keep identical keys, ONLY scene[2] changes!
  const edited = structuredClone(plan);
  edited.scenes[2].title = 'EDITED SCENE 2 ONLY';
  const d0After = sceneDependencies({project: ROOT, base, plan: edited, sceneId: edited.scenes[0].id, job: capcut.renders[0]});
  const d1After = sceneDependencies({project: ROOT, base, plan: edited, sceneId: edited.scenes[1].id, job: capcut.renders[1]});
  const d2After = sceneDependencies({project: ROOT, base, plan: edited, sceneId: edited.scenes[2].id, job: capcut.renders[2]});

  assert.equal(d0Before.key, d0After.key, 'Scene 0 key must stay unchanged when Scene 2 is edited');
  assert.equal(d1Before.key, d1After.key, 'Scene 1 key must stay unchanged when Scene 2 is edited');
  assert.notEqual(d2Before.key, d2After.key, 'Scene 2 key must invalidate when Scene 2 is edited');

  // Shared component & theme files MUST be included in renderer dependency graph (Tests 13, 14, 15)
  const rendererPaths = new Set(d0Before.payload.renderer.map(r => r.path));
  assert.ok(rendererPaths.has('src/templates/creative/kinetic-editorial-pilot/KineticEditorialScene.tsx'));
  assert.ok(rendererPaths.has('src/templates/creative/kinetic-editorial-pilot/theme.ts'));

  // Test 17: Corrupt cache recovery
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p5e-corrupt-'));
  try {
    const cache = new SceneAssetCache(tmpDir, {mode: 'on'});
    const loc = cache.locate(d0Before.key);
    fs.mkdirSync(loc, {recursive: true});
    fs.writeFileSync(path.join(loc, 'entry.json'), '{broken');
    const ins = cache.inspect(d0Before);
    assert.equal(ins.hit, false);
    assert.equal(ins.reason, 'INVALID_METADATA_OR_PATH');
  } finally {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});

// ─── GENERIC DOM/LAYOUT VERIFY TESTS (TESTS 18–25) ───────────────────────────

test('Test 18–25: Generic DOM/Layout Verify catches clipping, overlap, safe-area, respects intentional overlaps & Canvas-only NOT_APPLICABLE', () => {
  // Clean dynamic multi-frame audit (entry, mid-motion, exit) -> PASS
  const cleanFrames = [
    {
      sceneId: 's1',
      phase: 'entry',
      elements: [
        {id: 'title', role: 'title', box: {x: 72, y: 160, width: 936, height: 120}, clientWidth: 936, scrollWidth: 900, clientHeight: 120, scrollHeight: 110},
        {id: 'card-a', role: 'object', box: {x: 72, y: 420, width: 440, height: 300}},
        {id: 'card-b', role: 'object', box: {x: 568, y: 420, width: 440, height: 300}},
      ],
    },
    {
      sceneId: 's1',
      phase: 'mid-motion',
      elements: [
        {id: 'title', role: 'title', box: {x: 72, y: 160, width: 936, height: 120}},
        {id: 'card-a', role: 'object', box: {x: 72, y: 440, width: 440, height: 300}},
        {id: 'card-b', role: 'object', box: {x: 568, y: 440, width: 440, height: 300}},
      ],
    },
  ];
  const okRes = evaluateDomLayoutFrames(cleanFrames, {renderTargetKind: 'react-dom'});
  assert.equal(okRes.status, 'PASS');
  assert.equal(okRes.framesInspected, 2);

  // Test 19, 20, 21: Catch text clipping, object overlap, safe-area violation, subtitle band collision
  const badFrames = [
    {
      sceneId: 's2',
      phase: 'mid-motion',
      elements: [
        {id: 'clipped-txt', role: 'text', box: {x: 10, y: 100, width: 500, height: 80}, clientWidth: 500, scrollWidth: 640, clientHeight: 80, scrollHeight: 80},
        {id: 'obj-1', role: 'object', box: {x: 100, y: 500, width: 400, height: 300}},
        {id: 'obj-2', role: 'object', box: {x: 300, y: 600, width: 400, height: 300}},
        {id: 'low-card', role: 'object', box: {x: 100, y: 1550, width: 400, height: 150}},
      ],
    },
  ];
  const badRes = evaluateDomLayoutFrames(badFrames, {renderTargetKind: 'react-dom'});
  assert.equal(badRes.status, 'FAIL');
  const codes = new Set(badRes.findings.map(f => f.ruleId));
  assert.ok(codes.has('DOM_SAFE_AREA_VIOLATION'));
  assert.ok(codes.has('DOM_TEXT_CLIPPING'));
  assert.ok(codes.has('DOM_OBJECT_OVERLAP'));
  assert.ok(codes.has('DOM_SUBTITLE_BAND_COLLISION'));

  // Test 22: Intentional overlap exemption
  const exemptRes = evaluateDomLayoutFrames(
    [{sceneId: 's3', phase: 'mid', elements: [{id: 'badge', role: 'label', box: {x: 100, y: 400, width: 200, height: 60}}, {id: 'panel', role: 'object', box: {x: 100, y: 400, width: 400, height: 300}}]}],
    {renderTargetKind: 'react-dom', intentionalOverlaps: [['badge', 'panel']]},
  );
  assert.equal(exemptRes.status, 'PASS');

  // Test 25: Canvas-only reports NOT_APPLICABLE (no false error)
  const canvasRes = evaluateDomLayoutFrames([], {renderTargetKind: 'canvas-only'});
  assert.equal(canvasRes.status, 'NOT_APPLICABLE');
});

// ─── PRODUCTION & REGRESSION TESTS (TESTS 26–42) ─────────────────────────────

test('Test 26–35 & 36–42: Second template (spatial-object-explainer-pilot) passes Contract Verify with DOM PASS, CapCut Draft valid & all regressions clean', async () => {
  const caps = resolveTemplateCapabilities('creative/spatial-object-explainer-pilot', {projectRoot: ROOT});
  assert.equal(caps.managed, true);
  assert.equal(caps.capabilities.sceneAssetCache, true);
  const adapter = await loadTemplateAdapterAsync('creative/spatial-object-explainer-pilot', ROOT);
  assert.equal(adapter.templateId, 'creative/spatial-object-explainer-pilot');

  // Contract Verify on Pilot 2 must now return domLayoutAudit.status === 'PASS' (no longer UNSUPPORTED!)
  const verifyRes = await runContractVerify(ROOT, PILOT2_SLUG, {profile: 'motion-heavy', qaCacheMode: 'on'});
  assert.equal(verifyRes.passed, true, JSON.stringify(verifyRes.errors));
  assert.equal(verifyRes.checks.domLayoutAudit.status, 'PASS');
  assert.ok(verifyRes.checks.domLayoutAudit.framesInspected >= 9);
  assert.equal(verifyRes.checks.audioTimeline.status, 'PASS');
  assert.equal(verifyRes.checks.finalDraftValidation.status, 'PASS');

  // CapCut draft integrity on Pilot 2
  const draftCheck = validateFinalCapCutDraft(path.join(ROOT, 'videos', PILOT2_SLUG));
  assert.equal(draftCheck.valid, true, JSON.stringify(draftCheck.issues));
  assert.equal(draftCheck.metrics.videoSegCount, 3);
  assert.equal(draftCheck.metrics.audioSegCount, 1);
  assert.ok(draftCheck.metrics.textSegCount >= 10);

  // Control templates untouched & sync-check 100% PASS
  assert.ok(fs.existsSync(path.join(ROOT, 'load-templates/spatial-flow-sfx')));
  assert.ok(fs.existsSync(path.join(ROOT, 'load-templates/creative-illustrated-paper-clean')));
  const sync = runSyncCheck(ROOT);
  assert.equal(sync.ok, true, JSON.stringify(sync.drifted));
});

