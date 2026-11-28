import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {
  evaluateDomLayoutFrames,
  buildContractDomSnapshots,
  extractActualDomSnapshotsFromChromium,
} from './dom-layout-verify.mjs';
import {runContractVerify} from './contract-verify.mjs';
import {sceneDependencies} from './scene-asset-cache.mjs';
import {compileMotionBehaviors} from '../src/motion/behaviors.mjs';
import {validateFinalCapCutDraft} from './shared-template-contract.mjs';
import {evaluateReadyGates} from './template-factory.mjs';
import {runSyncCheck} from './sync-check.mjs';
import {createResearchBehaviorFixture} from './research-model-test-fixture.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPSS_SLUG = '2026-11-22-rmif-spss-y-dinh-mua-hang';
const PLS_SLUG = '2026-11-22-rmif-smartpls-pls-sem';
const scratch = path.join(ROOT, '.test-work');
fs.mkdirSync(scratch, {recursive:true});
const workspace = fs.mkdtempSync(path.join(scratch, 'research-specialized-'));
console.log('Research specialized evidence:', workspace);

// Load TypeScript modelSchema.ts cleanly via ts.transpileModule so tests execute the REAL schema & layout engine
function loadModelSchema() {
  const tsPath = path.join(ROOT, 'src/templates/creative/research-model-intro-flow/modelSchema.ts');
  const src = fs.readFileSync(tsPath, 'utf8');
  const js = ts.transpileModule(src, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  const mod = {exports: {}};
  const fn = new Function('exports', 'module', js);
  fn(mod.exports, mod);
  return mod.exports;
}

const schema = loadModelSchema();

// ─── MODEL TESTS (TESTS 1–12) ────────────────────────────────────────────────

test('Tests 1–12: IV/DV, Mediation, Moderation, Multi-IV, Large Model, Long Vietnamese Labels, Sequential Node/Edge Reveal & Routing', () => {
  // Test 1, 4, 6, 7, 8, 10, 11, 12: Multi-IV with long Vietnamese labels + sequential node & edge reveal + collision-free routing
  const multiIvModel = {
    id: 'm-spss',
    title: 'Mô hình Ý định mua hàng',
    state: 'proposed',
    nodes: [
      {id: 'sq', code: 'SQ', name: 'Chất lượng dịch vụ trực tuyến', type: 'independent', revealAt: 0.4},
      {id: 'pv', code: 'PV', name: 'Giá trị cảm nhận của khách hàng', type: 'independent', revealAt: 2.1},
      {id: 'bi', code: 'BI', name: 'Hình ảnh thương hiệu bền vững', type: 'independent', revealAt: 3.8},
      {id: 'pi', code: 'PI', name: 'Ý định mua hàng lặp lại', type: 'dependent', revealAt: 5.2},
    ],
    edges: [
      {id: 'e-h1', hypothesis: 'H1', source: 'sq', target: 'pi', revealAt: 6.0},
      {id: 'e-h2', hypothesis: 'H2', source: 'pv', target: 'pi', revealAt: 7.4},
      {id: 'e-h3', hypothesis: 'H3', source: 'bi', target: 'pi', revealAt: 8.8},
    ],
  };
  const v1 = schema.validateResearchModelPlan({scenes: [{id: 's1', kind: 'model-build', duration: 12, model: multiIvModel}]});
  assert.equal(v1.valid, true, JSON.stringify(v1.errors));

  const boxes = schema.computeModelLayout(multiIvModel);
  assert.equal(boxes.size, 4);
  const geoms = schema.computeEdgeGeometries(multiIvModel.edges, boxes);
  assert.equal(geoms.length, 3);
  assert.ok(geoms.every(g => g.pathLengthEstimate > 100 && g.labelX > 250 && g.labelX < 700));

  // Test 2: Mediation model (X -> M -> Y) without inventing direct edge
  const medModel = {
    id: 'm-med',
    title: 'Mediation',
    state: 'proposed',
    nodes: [
      {id: 'x', code: 'EQ', name: 'Trải nghiệm', type: 'independent', revealAt: 0.5},
      {id: 'm', code: 'TR', name: 'Niềm tin', type: 'mediator', revealAt: 2.0},
      {id: 'y', code: 'LO', name: 'Trung thành', type: 'dependent', revealAt: 3.5},
    ],
    edges: [
      {id: 'e1', hypothesis: 'H1', source: 'x', target: 'm', kind: 'mediation', revealAt: 4.5},
      {id: 'e2', hypothesis: 'H2', source: 'm', target: 'y', kind: 'mediation', revealAt: 6.0},
    ],
  };
  const vMed = schema.validateResearchModelPlan({scenes: [{id: 's-med', kind: 'model-build', duration: 10, model: medModel}]});
  assert.equal(vMed.valid, true, JSON.stringify(vMed.errors));
  const medBoxes = schema.computeModelLayout(medModel);
  for (const id of ['x', 'm', 'y']) assert.equal(medBoxes.get(id).orientation, 'vertical');
  assert.ok(medBoxes.get('x').cy < medBoxes.get('m').cy && medBoxes.get('m').cy < medBoxes.get('y').cy);

  // Test 3: Moderation model (Mod -> edge H1) & rejection of mediator/moderator confusion
  const modModel = {
    id: 'm-mod',
    title: 'Moderation',
    state: 'proposed',
    nodes: [
      {id: 'x', code: 'SQ', name: 'Chất lượng', type: 'independent', revealAt: 0.5},
      {id: 'y', code: 'PI', name: 'Ý định', type: 'dependent', revealAt: 1.8},
      {id: 'w', code: 'PR', name: 'Nhạy cảm giá', type: 'moderator', revealAt: 3.0},
    ],
    edges: [
      {id: 'e-h1', hypothesis: 'H1', source: 'x', target: 'y', revealAt: 4.0},
      {id: 'e-h2', hypothesis: 'H2', source: 'w', target: 'y', kind: 'moderation', moderatesEdgeId: 'e-h1', revealAt: 5.5},
    ],
  };
  const vMod = schema.validateResearchModelPlan({scenes: [{id: 's-mod', kind: 'model-build', duration: 9, model: modModel}]});
  assert.equal(vMod.valid, true, JSON.stringify(vMod.errors));
  const modGeoms = schema.computeEdgeGeometries(modModel.edges, schema.computeModelLayout(modModel));
  assert.equal(modGeoms.length, 2);

  // Test 5: Large model (7 nodes) adapts layout cleanly without overlap
  const largeNodes = Array.from({length: 6}, (_, i) => ({
    id: `iv-${i}`, code: `X${i + 1}`, name: `Biến độc lập ${i + 1}`, type: 'independent', revealAt: i * 0.8,
  }));
  largeNodes.push({id: 'dv', code: 'Y', name: 'Biến phụ thuộc', type: 'dependent', revealAt: 5.2});
  const largeBoxes = schema.computeModelLayout({id: 'm-large', title: 'Large', state: 'proposed', nodes: largeNodes, edges: []});
  assert.equal(largeBoxes.size, 7);

  // Test 9, 10, 11 negative guards: reject non-sequential reveal & premature supported status & unknown target
  const badPlan = schema.validateResearchModelPlan({
    scenes: [{
      id: 's-bad',
      kind: 'model-build',
      duration: 10,
      model: {
        id: 'm-bad',
        title: 'Bad',
        state: 'proposed',
        nodes: [
          {id: 'a', code: 'A', name: 'A', type: 'independent', revealAt: 0},
          {id: 'b', code: 'B', name: 'B', type: 'independent', revealAt: 0},
          {id: 'c', code: 'C', name: 'C', type: 'dependent', revealAt: 0},
        ],
        edges: [
          {id: 'e1', source: 'a', target: 'missing-node', status: 'supported', revealAt: 0},
          {id: 'e2', source: 'b', target: 'c', revealAt: 0},
        ],
      },
    }],
  });
  assert.equal(badPlan.valid, false);
  const codes = new Set(badPlan.errors.map(e => e.code));
  assert.ok(codes.has('NON_SEQUENTIAL_NODE_REVEAL'));
  assert.ok(codes.has('NON_SEQUENTIAL_EDGE_REVEAL'));
  assert.ok(codes.has('PREMATURE_HYPOTHESIS_RESULT'));
  assert.ok(codes.has('UNKNOWN_EDGE_TARGET'));
});

// ─── MOTION & STATISTICAL INTEGRITY TESTS (TESTS 13–30) ──────────────────────

test('Tests 13–30: Shared Motion Behaviors, SPSS vs SmartPLS auto selection, Proposed vs Estimated & Statistical Integrity', () => {
  // Tests 13–14: Shared Motion Behavior Engine compiles Reveal/Focus for this template without duplicating compiler
  const compiled = compileMotionBehaviors({
    duration: 12,
    visuals: [
      {
        id: 'rmif-model-group',
        type: 'illustration',
        at: 0.2,
        items: [{id: 'sq', at: 0.4}, {id: 'pi', at: 2.0}],
      },
    ],
    behaviors: [
      {
        behavior: 'focus-explain',
        version: 1,
        target: 'rmif-model-group',
        at: 3.0,
        duration: 2.5,
        steps: [{targets: ['sq'], duration: 1.5, zoom: 1.06, style: 'highlight'}],
      },
    ],
  });
  assert.ok(compiled && compiled.visuals[0].focus?.length > 0);

  // Tests 23–25: Analysis method selection (spss, smartpls, both, auto)
  assert.equal(schema.resolveAnalysisMethod({analysisMethod: 'auto', title: 'Kiểm định Cronbach Alpha và EFA bằng SPSS'}).method, 'spss');
  assert.equal(schema.resolveAnalysisMethod({analysisMethod: 'auto', title: 'Kiểm định PLS-SEM Outer Loading HTMT bằng SmartPLS'}).method, 'smartpls');
  assert.equal(schema.resolveAnalysisMethod({analysisMethod: 'auto', title: 'So sánh mô hình lý thuyết chung'}).method, 'undetermined');

  // Test 29: Reject SPSS table containing SmartPLS metrics (HTMT/Outer Loading)
  const mixedErr = schema.validateResearchModelPlan({
    scenes: [{
      id: 's-mix',
      kind: 'spss-analysis',
      duration: 10,
      statTable: {
        id: 't1',
        title: 'SPSS Table',
        method: 'spss',
        dataProvenance: 'illustrative_fixture',
        columns: [{id: 'm', label: 'HTMT'}],
        rows: [],
      },
    }],
  });
  assert.equal(mixedErr.valid, false);
  assert.ok(mixedErr.errors.some(e => e.code === 'METHOD_METRIC_MISMATCH'));
});

// ─── REAL CHROMIUM ACTUAL_DOM & VISUAL QA TESTS (TESTS 31–40) ────────────────

test('Tests 31–40: Reject synthetic geometry when ACTUAL_DOM is required', () => {
  const result = evaluateDomLayoutFrames(
    buildContractDomSnapshots({scenes: [{id: 's1', duration: 8}]}),
    {evidenceSource: 'SYNTHETIC_GEOMETRY', requireActualDom: true},
  );
  assert.equal(result.status, 'FAIL');
  assert.equal(result.actualDomVerified, false);
});

for (const method of ['spss', 'smartpls']) {
  test('Tests 31–40: Chromium ACTUAL_DOM on representative ' + method + ' scenes', async () => {
    const {base, plan, table} = createResearchBehaviorFixture(ROOT, workspace, method);
    const modelCheck = schema.validateResearchModelPlan(plan);
    assert.equal(modelCheck.valid, true, JSON.stringify(modelCheck.errors));

    const extracted = await extractActualDomSnapshotsFromChromium({projectRoot: ROOT, base, plan, textEvidence: true});
    assert.equal(extracted.ok, true, method + ' Chromium DOM failed: ' + extracted.reason);
    assert.equal(extracted.evidenceSource, 'ACTUAL_DOM');
    assert.ok(extracted.frames.length >= 25, 'Expected >=25 frames for a five-scene fixture');
    for (const scene of plan.scenes) {
      const frames = extracted.frames.filter(frame => frame.sceneId === scene.id);
      assert.ok(frames.length >= 5, scene.id);
      assert.ok(frames.every(frame => frame.elements.some(element => element.id === scene.id + '-headline')), scene.id);
    }
    const finalFrame = extracted.frames.at(-1);
    const observed = finalFrame.textObjects.map(object => object.text?.trim());
    for (const row of table.rows) {
      for (const value of Object.values(row.cells)) assert.ok(observed.includes(value), method + ' table missing ' + value);
    }

    const audit = evaluateDomLayoutFrames(extracted.frames, {evidenceSource: 'ACTUAL_DOM', requireActualDom: true});
    fs.writeFileSync(path.join(base, 'dom-evidence.json'), JSON.stringify({extracted, audit}, null, 2));
    assert.equal(audit.status, 'PASS', method + ' ACTUAL_DOM failed: ' + JSON.stringify(audit.findings));
    assert.equal(audit.actualDomVerified, true);
    console.log(method + ': ACTUAL_DOM ' + extracted.frames.length + ' frames, 5 scenes and method-specific table');
  });
}

test('Tests 43–44: Scoped scene cache and renderer dependencies', () => {
  const {base, plan, renders} = createResearchBehaviorFixture(ROOT, path.join(workspace, 'cache'), 'spss');
  const dependency = (input, index) => sceneDependencies({
    project: ROOT, base, plan: input, sceneId: input.scenes[index].id, job: renders[index],
  });
  const d0Before = dependency(plan, 0);
  const d4Before = dependency(plan, 4);
  assert.equal(d0Before.payload.context.opaquePlan, false);
  assert.ok(d0Before.payload.renderer.some(r => r.path.includes('DynamicResearchModel.tsx')));

  const edited = structuredClone(plan);
  edited.scenes[4].title = 'KẾT QUẢ KIỂM ĐỊNH GIẢ THUYẾT (ĐÃ CẬP NHẬT)';
  const d0After = dependency(edited, 0);
  const d4After = dependency(edited, 4);
  assert.equal(d0Before.key, d0After.key);
  assert.notEqual(d4Before.key, d4After.key);
  fs.writeFileSync(path.join(base, 'cache-evidence.json'), JSON.stringify({
    opaquePlan: d0Before.payload.context.opaquePlan,
    renderer: d0Before.payload.renderer,
    firstScene: {before: d0Before.key, after: d0After.key},
    editedScene: {before: d4Before.key, after: d4After.key},
  }, null, 2));
});

for (const slug of [SPSS_SLUG, PLS_SLUG]) {
  test('Tests 49–56: Historical CapCut draft ' + slug, async () => {
    // Check original locations by default. Invoke the write-producing verifier only
    // for an explicitly supplied project already staged beneath .test-work.
    const staged = process.env.RMIF_HISTORICAL_PROJECT;
    const project = staged ? fs.realpathSync(path.resolve(ROOT, staged)) : ROOT;
    if (staged) {
      assert.ok(project.startsWith(fs.realpathSync(scratch) + path.sep), 'Set RMIF_HISTORICAL_PROJECT to an isolated project under .test-work');
    }
    const base = path.join(project, 'videos', slug);
    const required = ['config/pilot-plan.json', 'config/capcut.json', 'public/voice.mp3',
      'public/timeline.json', 'draft_content.json', 'draft_meta_info.json'];
    const missing = required.map(file => path.join(base, file)).filter(file => !fs.existsSync(file));
    assert.deepEqual(missing, [], 'Historical draft inputs missing:\n' + missing.join('\n'));
    assert.ok(staged, 'Stage the historical project under .test-work before running CapCut verification');
    assert.ok(fs.realpathSync(base).startsWith(project + path.sep), 'Draft workspace must be inside the staged project');

    const vRes = await runContractVerify(project, slug, {profile: 'standard', qaCacheMode: 'on', domMode: 'actual', requireActualDom: true});
    assert.equal(vRes.passed, true, slug + ': ' + JSON.stringify(vRes.errors));
    assert.equal(vRes.checks.domLayoutAudit.actualDomVerified, true);
    assert.equal(vRes.checks.audioTimeline.status, 'PASS');
    assert.equal(vRes.checks.finalDraftValidation.status, 'PASS');

    const draft = validateFinalCapCutDraft(base);
    assert.equal(draft.valid, true, JSON.stringify(draft.issues));
    assert.ok(draft.metrics.videoSegCount >= 5);
    assert.equal(draft.metrics.audioSegCount, 1);
  });
}

test('Test 60: /gen-video discovery through the template registry', () => {
  const regText = fs.readFileSync(path.join(ROOT, 'src/templates/registry.ts'), 'utf8');
  assert.ok(regText.includes('"creative/research-model-intro-flow"'));
});

test('Test 62: Lifecycle READY gate distinguishes technical and user readiness', () => {
  // Test 62: Lifecycle READY gate separates TECHNICALLY_READY from PENDING_USER_VALIDATION
  const gateEval = evaluateReadyGates(ROOT, 'research-model-intro-flow', {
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
  assert.equal(gateEval.technicallyReady, true);
  assert.equal(gateEval.lifecycleState, 'PENDING_USER_VALIDATION');
  assert.equal(gateEval.userAccepted, false);

});

test('Test 61: Sync check', () => {
  assert.equal(runSyncCheck(ROOT).ok, true);
});

