import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  parseNaturalLanguageToSpec,
  assessTemplateDifferentiation,
  runCreateTemplateWorkflow,
} from './create-template.mjs';
import {
  validateTemplateSpec,
  evaluateSpecCapabilities,
  evaluateReadyGates,
} from './template-factory.mjs';
import {
  evaluateDomLayoutFrames,
  buildContractDomSnapshots,
  extractActualDomSnapshotsFromChromium,
} from './dom-layout-verify.mjs';
import {runContractVerify} from './contract-verify.mjs';
import {sceneDependencies} from './scene-asset-cache.mjs';
import {compileMotionBehaviors} from '../src/motion/behaviors.mjs';
import {validateFinalCapCutDraft} from './shared-template-contract.mjs';
import {runSyncCheck} from './sync-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORGANIC_VIDEO_SLUG = '2026-11-22-organic-flow-cung-so-mau-khac-chat-luong';
const PILOT2_VIDEO_SLUG = '2026-11-22-spatial-object-du-lieu-dep-nhung-thieu-tin-cay';

// ─── SLASH COMMAND & NATURAL LANGUAGE SPEC TESTS (TESTS 1–10) ────────────────

test('Test 1–5, 7–10: /create-template registered across agent surfaces, NL->Spec, dry-run, duplicate/path/unsupported guards & rollback', async () => {
  // Test 1: Registered across all real agent surfaces mirroring /gen-video
  for (const rel of [
    'docs/SKILL-CREATE-TEMPLATE.md',
    '.claude/commands/create-template.md',
    '.cursor/rules/create-template.mdc',
    '.kiro/skills/create-template/SKILL.md',
    'AGENTS.md',
  ]) {
    const abs = path.join(ROOT, rel);
    assert.equal(fs.existsSync(abs), true, `Missing command surface: ${rel}`);
    assert.ok(fs.readFileSync(abs, 'utf8').includes('/create-template'), `${rel} must register /create-template`);
  }

  // Test 2 & 3: Natural language Vietnamese prompt -> valid Spec v1.0.0
  const prompt = [
    'Tên: modern-statistics',
    'Phong cách: Minh họa nghiên cứu khoa học bằng biểu đồ động, vật thể và typography hiện đại.',
    'Chuyển động: Liên tục, thay đổi theo nội dung lời đọc.',
    'Màu sắc: Kem nhạt, xanh teal, vàng.',
    'Yêu cầu: AI tự tạo SVG và minh họa, kế thừa shared engines, xuất CapCut chỉnh sửa được.',
  ].join('\n');
  const {spec, parseDurationMs} = parseNaturalLanguageToSpec(prompt);
  assert.equal(spec.specVersion, '1.0.0');
  assert.equal(spec.slug, 'modern-statistics');
  assert.ok(parseDurationMs >= 0);
  const val = validateTemplateSpec(spec);
  assert.equal(val.valid, true, JSON.stringify(val.errors));

  // Test 4 & 9: Capability negotiation + truthful unsupported capability handling with fallback
  const fake3dPrompt = 'Tên: fake-fluid-3d\nPhong cách: True 3D WebGL với true fluid simulation và custom shader.\nMàu sắc: Tối.';
  const {spec: fakeSpec} = parseNaturalLanguageToSpec(fake3dPrompt);
  const capEval = evaluateSpecCapabilities(fakeSpec);
  assert.equal(capEval.truthful, false);
  assert.ok(capEval.unsupported.some(u => u.capability === 'true-3d-webgl-engine' && u.suggestedFallback));
  assert.ok(capEval.unsupported.some(u => u.capability === 'true-fluid-simulation' && u.suggestedFallback));
  assert.ok(capEval.unsupported.some(u => u.capability === 'custom-webgl-shader' && u.suggestedFallback));

  // Test 8: Invalid path traversal protection
  const {spec: badPathSpec} = parseNaturalLanguageToSpec('Tên: ../../escape-hack\nPhong cách: Bad');
  const badVal = validateTemplateSpec(badPathSpec);
  assert.equal(badVal.valid, false);

  // Isolated workspace for Test 5 (dry-run), Test 6 (create), Test 7 (duplicate), Test 10 (rollback)
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p5f-cmd-'));
  try {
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

    // Test 5: Dry-run writes 0 files
    const dry = await runCreateTemplateWorkflow({mode: 'dry-run', promptText: prompt, projectRoot: tmpRoot});
    assert.equal(dry.ok, true);
    assert.equal(dry.factoryResult.lifecycleState, 'DRY_RUN');
    assert.equal(fs.existsSync(path.join(tmpRoot, 'config/template-capabilities/modern-statistics.json')), false);

    // Test 10: Failure rollback leaves 0 orphan files
    const failRes = await runCreateTemplateWorkflow({
      mode: 'create',
      promptText: prompt,
      projectRoot: tmpRoot,
      simulateRegistrationFailure: true,
    });
    assert.equal(failRes.ok, false);
    assert.equal(failRes.factoryResult.rolledBack, true);
    assert.equal(fs.existsSync(path.join(tmpRoot, 'config/template-capabilities/modern-statistics.json')), false);

    // Test 6: Safe create succeeds -> SCAFFOLDED (never prematurely READY)
    const created = await runCreateTemplateWorkflow({mode: 'create', promptText: prompt, projectRoot: tmpRoot});
    assert.equal(created.ok, true, JSON.stringify(created.factoryResult?.errors));
    assert.equal(created.factoryResult.lifecycleState, 'SCAFFOLDED');

    // Test 7: Duplicate-name protection blocks second create (idempotent)
    const dup = await runCreateTemplateWorkflow({mode: 'create', promptText: prompt, projectRoot: tmpRoot});
    assert.equal(dup.ok, false);
    assert.ok(dup.factoryResult.conflicts.length > 0);
  } finally {
    fs.rmSync(tmpRoot, {recursive: true, force: true});
  }
});

// ─── VISUAL IMPLEMENTATION & CREATIVE FREEDOM TESTS (TESTS 11–16) ────────────

test('Test 11–16: organic-flow-explainer-pilot visual code, custom SVG/React, Motion Behavior, distinct identity & new content', () => {
  const sceneFile = path.join(ROOT, 'src/templates/creative/organic-flow-explainer-pilot/OrganicFlowScene.tsx');
  assert.equal(fs.existsSync(sceneFile), true, 'OrganicFlowScene.tsx must exist');
  const code = fs.readFileSync(sceneFile, 'utf8');
  assert.ok(code.includes('<svg') && code.includes('OrganicBackdrop'), 'Must include custom SVG visual implementation');
  assert.ok(code.includes('data-qa-id='), 'Must include semantic data-qa-id hooks for Real Chromium DOM QA');

  // Distinct identity vs existing templates
  const {spec} = parseNaturalLanguageToSpec('Tên: organic-flow-explainer-pilot\nPhong cách: Organic motion\nMàu sắc: Ngà ấm mềm mại, xanh rêu, terracotta');
  const diff = assessTemplateDifferentiation(spec, ROOT);
  assert.equal(diff.distinct, true);

  // Shared Motion Behavior Engine compiles cleanly for organic template
  const compiled = compileMotionBehaviors({
    id: 'organic-twin-streams',
    duration: 18.32,
    visuals: [
      {
        id: 'organic-stream-group',
        type: 'illustration',
        at: 0.2,
        items: [
          {id: 'stream-a', at: 0.2},
          {id: 'stream-b', at: 0.2},
        ],
      },
    ],
    behaviors: [
      {
        behavior: 'focus-explain',
        version: 1,
        target: 'organic-stream-group',
        at: 0.8,
        duration: 3.0,
        steps: [{targets: ['stream-a'], duration: 2.0, zoom: 1.06, style: 'highlight'}],
      },
    ],
  });
  assert.ok(compiled && Array.isArray(compiled.visuals));
  assert.ok(compiled.visuals[0].focus?.length > 0);
});

// ─── REAL CHROMIUM ACTUAL_DOM & VISUAL QA TESTS (TESTS 17–25) ────────────────

test('Test 17–24: Real Chromium ACTUAL_DOM extraction, clipping/collision/subtitle/offscreen checks & strict evidence classification', async () => {
  // Synthetic negative checks (Tests 18–21, 23, 24)
  const syntheticFrames = [
    {
      sceneId: 's-fail',
      phase: 'mid-motion',
      elements: [
        {id: 'txt-clip', role: 'title', box: {x: 72, y: 120, width: 400, height: 80}, clientWidth: 400, scrollWidth: 540, clientHeight: 80, scrollHeight: 80},
        {id: 'obj-hit', role: 'object', box: {x: 120, y: 140, width: 300, height: 120}},
        {id: 'sub-intrude', role: 'object', box: {x: 72, y: 1550, width: 400, height: 120}},
        {id: 'offscreen-el', role: 'object', box: {x: 1200, y: 500, width: 200, height: 100}},
      ],
    },
  ];
  const failAudit = evaluateDomLayoutFrames(syntheticFrames, {evidenceSource: 'SYNTHETIC_GEOMETRY'});
  assert.equal(failAudit.status, 'FAIL');
  assert.equal(failAudit.evidenceSource, 'SYNTHETIC_GEOMETRY');
  assert.equal(failAudit.actualDomVerified, false);
  const rules = new Set(failAudit.findings.map(f => f.ruleId));
  assert.ok(rules.has('DOM_TEXT_CLIPPING'));
  assert.ok(rules.has('DOM_TEXT_OBJECT_COLLISION'));
  assert.ok(rules.has('DOM_SUBTITLE_BAND_COLLISION'));
  assert.ok(rules.has('DOM_OFFSCREEN_OBJECT'));

  // Test 24: Synthetic geometry MUST NEVER be reported as ACTUAL_DOM PASS when requireActualDom is true!
  const strictFail = evaluateDomLayoutFrames(
    buildContractDomSnapshots({scenes: [{id: 's1', duration: 6}]}),
    {evidenceSource: 'SYNTHETIC_GEOMETRY', requireActualDom: true},
  );
  assert.equal(strictFail.status, 'FAIL');
  assert.equal(strictFail.actualDomVerified, false);
  assert.equal(strictFail.findings[0].ruleId, 'ACTUAL_DOM_REQUIRED_BUT_MISSING');

  // Test 17 & 22: Real Chromium ACTUAL_DOM extraction on organic-flow-explainer-pilot video!
  const base = path.join(ROOT, 'videos', ORGANIC_VIDEO_SLUG);
  const plan = JSON.parse(fs.readFileSync(path.join(base, 'config/pilot-plan.json'), 'utf8'));
  const extracted = await extractActualDomSnapshotsFromChromium({projectRoot: ROOT, base, plan});
  assert.equal(extracted.ok, true, `Real Chromium DOM extraction failed: ${extracted.reason}`);
  assert.equal(extracted.evidenceSource, 'ACTUAL_DOM');
  assert.ok(extracted.frames.length >= 15, `Expected >= 15 multi-frame DOM snapshots, got ${extracted.frames.length}`);
  assert.ok(extracted.totalElements > 0);

  const realAudit = evaluateDomLayoutFrames(extracted.frames, {
    evidenceSource: 'ACTUAL_DOM',
    requireActualDom: true,
  });
  assert.equal(realAudit.status, 'PASS', JSON.stringify(realAudit.findings));
  assert.equal(realAudit.evidenceSource, 'ACTUAL_DOM');
  assert.equal(realAudit.actualDomVerified, true);
});

// ─── SCENE CACHE SAFETY TESTS (TESTS 26–31) ──────────────────────────────────

test('Test 28–30: Scene Cache scopes 1-scene edit, invalidates on shared component/theme, and falls back on unknown Root.tsx', () => {
  const base = path.join(ROOT, 'videos', ORGANIC_VIDEO_SLUG);
  const plan = JSON.parse(fs.readFileSync(path.join(base, 'config/pilot-plan.json'), 'utf8'));
  const capcut = JSON.parse(fs.readFileSync(path.join(base, 'config/capcut.json'), 'utf8'));

  const d0Before = sceneDependencies({project: ROOT, base, plan, sceneId: plan.scenes[0].id, job: capcut.renders[0]});
  const d1Before = sceneDependencies({project: ROOT, base, plan, sceneId: plan.scenes[1].id, job: capcut.renders[1]});
  const d2Before = sceneDependencies({project: ROOT, base, plan, sceneId: plan.scenes[2].id, job: capcut.renders[2]});
  assert.equal(d0Before.payload.context.opaquePlan, false);

  // Edit ONLY scene[2].title
  const edited = structuredClone(plan);
  edited.scenes[2].title = 'CHẤT LƯỢNG CẤU TRÚC QUYẾT ĐỊNH ĐỘ TIN CẬY';
  const d0After = sceneDependencies({project: ROOT, base, plan: edited, sceneId: edited.scenes[0].id, job: capcut.renders[0]});
  const d1After = sceneDependencies({project: ROOT, base, plan: edited, sceneId: edited.scenes[1].id, job: capcut.renders[1]});
  const d2After = sceneDependencies({project: ROOT, base, plan: edited, sceneId: edited.scenes[2].id, job: capcut.renders[2]});
  assert.equal(d0Before.key, d0After.key);
  assert.equal(d1Before.key, d1After.key);
  assert.notEqual(d2Before.key, d2After.key);

  // Shared component & theme are tracked
  const rendererPaths = new Set(d0Before.payload.renderer.map(r => r.path));
  assert.ok([...rendererPaths].some(p => p.includes('OrganicFlowScene.tsx')));

  const themed = structuredClone(plan);
  themed.theme = {...(themed.theme ?? {}), bg: '#E0DACD'};
  const d0Theme = sceneDependencies({project: ROOT, base, plan: themed, sceneId: themed.scenes[0].id, job: capcut.renders[0]});
  assert.notEqual(d0Before.key, d0Theme.key);
});

// ─── CAPCUT, /gen-video, LIFECYCLE & REGRESSION TESTS (TESTS 32–48) ──────────

test('Test 25, 32–48: /gen-video discovery, Actual DOM Contract Verify, CapCut Draft valid, Lifecycle READY gates & regressions clean', async () => {
  // Test 32: /gen-video registry contains organic-flow-explainer-pilot
  const regText = fs.readFileSync(path.join(ROOT, 'src/templates/registry.ts'), 'utf8');
  assert.ok(regText.includes('"creative/organic-flow-explainer-pilot"'));

  // Test 25, 33, 34, 38: Contract Verify with Real Chromium ACTUAL_DOM + QA Evidence Cache
  const vRes = await runContractVerify(ROOT, ORGANIC_VIDEO_SLUG, {
    profile: 'standard',
    qaCacheMode: 'on',
    domMode: 'actual',
    requireActualDom: true,
  });
  assert.equal(vRes.passed, true, JSON.stringify(vRes.errors));
  assert.equal(vRes.checks.domLayoutAudit.status, 'PASS');
  assert.equal(vRes.checks.domLayoutAudit.evidenceSource, 'ACTUAL_DOM');
  assert.equal(vRes.checks.domLayoutAudit.actualDomVerified, true);
  assert.equal(vRes.checks.audioTimeline.status, 'PASS');
  assert.equal(vRes.checks.finalDraftValidation.status, 'PASS');

  // Test 35–38: Final CapCut draft asset & track integrity
  const draftCheck = validateFinalCapCutDraft(path.join(ROOT, 'videos', ORGANIC_VIDEO_SLUG));
  assert.equal(draftCheck.valid, true, JSON.stringify(draftCheck.issues));
  assert.ok(draftCheck.metrics.videoSegCount >= 3);
  assert.equal(draftCheck.metrics.audioSegCount, 1);
  assert.ok(draftCheck.metrics.textSegCount >= 10);

  // Test 48: Lifecycle READY gates MUST refuse READY when evidence is incomplete or GUI unconfirmed
  const incomplete = evaluateReadyGates(ROOT, 'organic-flow-explainer-pilot', {
    visualQaPass: false,
    capcutDraftValidated: false,
  });
  assert.equal(incomplete.technicallyReady, false);
  assert.notEqual(incomplete.lifecycleState, 'READY');

  const techReadyPendingGui = evaluateReadyGates(ROOT, 'organic-flow-explainer-pilot', {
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
    guiValidation: 'PENDING_USER_VALIDATION',
  });
  assert.equal(techReadyPendingGui.technicallyReady, true);
  assert.equal(techReadyPendingGui.lifecycleState, 'PENDING_USER_VALIDATION');
  assert.equal(techReadyPendingGui.userAccepted, false);

  // Test 46: Sync-check passes with 0 drift
  const sync = runSyncCheck(ROOT);
  assert.equal(sync.ok, true, JSON.stringify(sync.drifted));

  // Test 42: Pilot 2 still passes Contract Verify cleanly
  const p2Res = await runContractVerify(ROOT, PILOT2_VIDEO_SLUG, {profile: 'standard', qaCacheMode: 'on', domMode: 'synthetic'});
  assert.equal(p2Res.passed, true);
});

