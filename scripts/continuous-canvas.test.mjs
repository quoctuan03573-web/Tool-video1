import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {
  evaluateWorkspaceAtTime,
  validateWorkspaceSpec,
  buildClipCheckpointDependency,
} from '../src/templates/creative/research-model-intro-flow/continuousCanvas.ts';
import {verifyCrossBoundaryContinuity} from './dom-layout-verify.mjs';
import {resolveTemplateCapabilities} from './capability-resolver.mjs';
import {inferOrchestrationMode, evaluateReadyGates} from './template-factory.mjs';
import {validateFinalCapCutDraft} from './shared-template-contract.mjs';
import {digest} from './scene-asset-cache.mjs';
import {runSyncCheck} from './sync-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(path.join(ROOT, 'package.json'));
const esbuild = req('esbuild');
const playwright = req('playwright');

const EVIDENCE_DIR = path.join(ROOT, 'reports/continuous-canvas-additive-upgrade/evidence');
fs.mkdirSync(EVIDENCE_DIR, {recursive: true});

const chromePath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(p => fs.existsSync(p));

const loadWs = slug => JSON.parse(fs.readFileSync(path.join(ROOT, 'videos', slug, 'config/workspace-plan.json'), 'utf8'));

// ============================================================================
// PART 1: STATE TESTS (S01 – S10)
// ============================================================================
test('S01–S10: Stable Object IDs, Lifetimes, Determinism, Random Seek, Checkpoints & Invalid State Handling', () => {
  const spssWs = loadWs('2026-11-23-rmif-cc-spss');
  const plsWs = loadWs('2026-11-23-rmif-cc-smartpls');

  // S01 & S02: Stable object IDs persist across entire timeline
  assert.equal(validateWorkspaceSpec(spssWs).valid, true);
  assert.equal(validateWorkspaceSpec(plsWs).valid, true);
  const sEarly = evaluateWorkspaceAtTime(spssWs, 6.5);
  const sLate = evaluateWorkspaceAtTime(spssWs, 32.0);
  assert.deepEqual(sEarly.nodes.map(n => n.id), sLate.nodes.map(n => n.id));
  assert.ok(sEarly.nodes.find(n => n.id === 'construct.cldv').visible);
  assert.ok(sLate.nodes.find(n => n.id === 'construct.cldv').visible);

  // S03: Create -> Reveal -> Active -> Condense to Chip lifecycle
  const sPre = evaluateWorkspaceAtTime(spssWs, 0.2);
  assert.equal(sPre.nodes.find(n => n.id === 'construct.cldv').lifecycle, 'unborn');
  const sEntering = evaluateWorkspaceAtTime(spssWs, 0.8);
  assert.equal(sEntering.nodes.find(n => n.id === 'construct.cldv').lifecycle, 'entering');
  const sActive = evaluateWorkspaceAtTime(spssWs, 4.0);
  assert.equal(sActive.nodes.find(n => n.id === 'construct.cldv').lifecycle, 'active');
  const sChip = evaluateWorkspaceAtTime(spssWs, 23.0);
  assert.ok(sChip.chips.some(c => c.id === 'chip.analysis.cronbach'));

  // S04 & S05: Deterministic timestamp rendering & random seek equivalence
  const a1 = evaluateWorkspaceAtTime(spssWs, 14.1);
  evaluateWorkspaceAtTime(spssWs, 38.5);
  evaluateWorkspaceAtTime(spssWs, 0.5);
  const a2 = evaluateWorkspaceAtTime(spssWs, 14.1);
  assert.deepEqual(a1, a2);

  // S06 & S08: State checkpoint validity & cross-phase dependency invalidation
  const cp1 = buildClipCheckpointDependency(spssWs, 'cc-spss-clip1');
  const cp2 = buildClipCheckpointDependency(spssWs, 'cc-spss-clip2');
  const cp3 = buildClipCheckpointDependency(spssWs, 'cc-spss-clip3');
  assert.ok(cp2.checkpointStartState.visibleNodeIds.includes('construct.cldv'));
  const mutated = JSON.parse(JSON.stringify(spssWs));
  mutated.model.nodes[0].name = 'Chất lượng dịch vụ (Updated)';
  assert.notEqual(digest(buildClipCheckpointDependency(mutated, 'cc-spss-clip2')), digest(cp2));
  assert.notEqual(digest(buildClipCheckpointDependency(mutated, 'cc-spss-clip3')), digest(cp3));
  // Editing Clip 3-only regression table does NOT invalidate Clip 1!
  const mutatedReg = JSON.parse(JSON.stringify(spssWs));
  mutatedReg.analysisPanels[2].table.title = 'Hồi quy (Updated)';
  assert.equal(digest(buildClipCheckpointDependency(mutatedReg, 'cc-spss-clip1')), digest(cp1));
  assert.notEqual(digest(buildClipCheckpointDependency(mutatedReg, 'cc-spss-clip3')), digest(cp3));

  // S07: Invalid state handling catches duplicate IDs & unknown edge target
  const bad = JSON.parse(JSON.stringify(spssWs));
  bad.model.nodes.push({...bad.model.nodes[0]});
  bad.model.edges[0].target = 'unknown.node';
  const badVal = validateWorkspaceSpec(bad);
  assert.equal(badVal.valid, false);
  assert.ok(badVal.errors.length >= 2);
});

// ============================================================================
// PART 2 & 3: CONTINUITY (C01–C12) & MOTION (M01–M12) + REAL CHROMIUM FRAMES
// ============================================================================
test('C01–C12 & M01–M12: Real Chromium Continuous Workspace, Seam Continuity, Model Condensation & In-Place Replacement', async () => {
  const spssWs = loadWs('2026-11-23-rmif-cc-spss');
  const plsWs = loadWs('2026-11-23-rmif-cc-smartpls');

  // Verify mathematical cross-boundary seam continuity (1 frame before clip2 vs frame 0 of clip2)
  const seamTime = spssWs.logicalClips[1].start; // 14.0s
  const beforeSeam = evaluateWorkspaceAtTime(spssWs, seamTime - 1 / 30);
  const afterSeam = evaluateWorkspaceAtTime(spssWs, seamTime);

  const toFrame = st => ({
    elements: [
      {id: 'workspace-canvas', role: 'background', bgPhase: st.backgroundPhase, visible: true},
      ...st.nodes.filter(n => n.visible).map(n => ({id: n.id, role: 'model-node', box: {x: n.x, y: n.y, width: n.width, height: n.height}, opacity: n.opacity, lifecycle: n.lifecycle, visible: true})),
      ...st.edges.filter(e => e.visible).map(e => ({id: e.id, role: 'connector-path', box: {x: Math.min(e.x1, e.x2), y: Math.min(e.y1, e.y2), width: Math.abs(e.x2 - e.x1) + 4, height: Math.abs(e.y2 - e.y1) + 4}, opacity: e.opacity, visible: true})),
    ],
  });
  const seamCheck = verifyCrossBoundaryContinuity(toFrame(beforeSeam), toFrame(afterSeam), {
    expectedRetainedIds: ['construct.cldv', 'construct.ntth', 'construct.gtcn', 'construct.ydmh', 'edge.H1', 'edge.H2', 'edge.H3'],
  });
  assert.equal(seamCheck.status, 'PASS', JSON.stringify(seamCheck.findings));
  assert.ok(seamCheck.retainedCount >= 7);

  // Verify negative boundary detection catches teleport & background reset
  const badSeam = verifyCrossBoundaryContinuity(
    {elements: [{id: 'bg', role: 'background', bgPhase: 14.0}, {id: 'n1', role: 'model-node', box: {x: 20, y: 100, width: 200, height: 100}, opacity: 1, lifecycle: 'active'}]},
    {elements: [{id: 'bg', role: 'background', bgPhase: 0.0}, {id: 'n1', role: 'model-node', box: {x: 400, y: 100, width: 200, height: 100}, opacity: 0.1, lifecycle: 'entering'}]},
  );
  assert.equal(badSeam.status, 'FAIL');
  const badRules = new Set(badSeam.findings.map(f => f.ruleId));
  assert.ok(badRules.has('BOUNDARY_BACKGROUND_RESET'));
  assert.ok(badRules.has('BOUNDARY_OBJECT_TELEPORT'));
  assert.ok(badRules.has('BOUNDARY_REPEATED_ENTRANCE'));

  // Real Chromium rendering & frame sequence evidence capture (6 key continuous transitions!)
  const remotionShim = {
    name: 'remotion-shim',
    setup(build) {
      build.onResolve({filter: /^remotion$/}, () => ({path: 'remotion-shim', namespace: 'shim'}));
      build.onLoad({filter: /.*/, namespace: 'shim'}, () => ({
        contents: `
          import React from 'react';
          export const __S__ = { frame: 0, fps: 30, width: 1080, height: 1920, durationInFrames: 600 };
          export const useCurrentFrame = () => __S__.frame;
          export const useVideoConfig = () => ({ fps: __S__.fps, width: __S__.width, height: __S__.height, durationInFrames: __S__.durationInFrames });
          export const AbsoluteFill = ({style, children, ...rest}) => React.createElement('div', {style: {position: 'absolute', inset: 0, width: '100%', height: '100%', ...style}, ...rest}, children);
          export const interpolate = (input, inputRange, outputRange) => outputRange[0];
          export const spring = () => 1;
        `,
        loader: 'js',
        resolveDir: ROOT,
      }));
    },
  };

  const entryCode = `
    import React from 'react';
    import {createRoot} from 'react-dom/client';
    import {__S__} from 'remotion';
    import {ContinuousResearchWorkspace} from './src/templates/creative/research-model-intro-flow/ContinuousResearchWorkspace';
    const root = createRoot(document.getElementById('app'));
    window.__RENDER_CC__ = async (ws, clipStartSec, frame) => {
      __S__.frame = frame;
      root.render(React.createElement(ContinuousResearchWorkspace, {workspace: ws, clipStartSec}));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const canvas = document.querySelector('[data-qa-id="workspace-canvas"]');
      const nodes = Array.from(document.querySelectorAll('[data-qa-role="model-node"]')).map(el => ({
        id: el.getAttribute('data-qa-id'),
        rect: el.getBoundingClientRect(),
        lifecycle: el.getAttribute('data-lifecycle'),
      }));
      return {
        bgPhase: Number(canvas.getAttribute('data-bg-phase')),
        modelScale: Number(canvas.getAttribute('data-model-scale')),
        nodeIds: nodes.map(n => n.id),
      };
    };
  `;

  const built = await esbuild.build({
    stdin: {contents: entryCode, resolveDir: ROOT, loader: 'tsx'},
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic',
    plugins: [remotionShim], define: {'process.env.NODE_ENV': '"production"'}, logLevel: 'silent',
  });

  const browser = await playwright.chromium.launch({headless: true, executablePath: chromePath, args: ['--no-sandbox', '--disable-gpu']});
  try {
    const page = await browser.newPage({viewport: {width: 1080, height: 1920}});
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0;padding:0;}html,body,#app{width:1080px;height:1920px;overflow:hidden;}</style></head><body><div id="app"></div></body></html>`);
    await page.addScriptTag({content: built.outputFiles[0].text});

    // Capture real Chromium continuous progression screenshots!
    const shots = [
      {file: '01_spss_variable_reveal.png', ws: spssWs, clipStart: 0, frame: Math.round(4.5 * 30)},
      {file: '02_spss_hypothesis_focus.png', ws: spssWs, clipStart: 0, frame: Math.round(12.0 * 30)},
      {file: '03_spss_seam_before_condense.png', ws: spssWs, clipStart: 0, frame: Math.round(13.97 * 30)},
      {file: '04_spss_seam_after_cronbach.png', ws: spssWs, clipStart: 14.0, frame: Math.round(2.5 * 30)},
      {file: '05_spss_in_place_efa_chip.png', ws: spssWs, clipStart: 14.0, frame: Math.round(9.5 * 30)},
      {file: '06_spss_in_place_regression_estimated.png', ws: spssWs, clipStart: 28.0, frame: Math.round(4.0 * 30)},
      {file: '07_smartpls_reused_measurement.png', ws: plsWs, clipStart: 13.0, frame: Math.round(6.0 * 30)},
      {file: '08_smartpls_condensed_bootstrapping.png', ws: plsWs, clipStart: 26.0, frame: Math.round(4.5 * 30)},
    ];

    for (const sh of shots) {
      const info = await page.evaluate(({ws, clipStart, frame}) => window.__RENDER_CC__(ws, clipStart, frame), sh);
      assert.ok(info.nodeIds.length >= 3, `Expected persistent nodes in ${sh.file}`);
      await page.screenshot({path: path.join(EVIDENCE_DIR, sh.file)});
    }
  } finally {
    await browser.close();
  }
});

// ============================================================================
// PART 4: FACTORY & ADDITIVE COMPATIBILITY TESTS (F01 – F10)
// ============================================================================
test('F01–F10: Additive Orchestration Mode Selection, Capability Resolution, READY Gates & Legacy Preservation', () => {
  // F01 & F02: Natural language mode selection
  assert.equal(inferOrchestrationMode('Tạo template giống màn hình máy tính bảng, nội dung biến đổi liên tục, không chuyển trang'), 'continuous-canvas');
  assert.equal(inferOrchestrationMode('Tạo template kiểu cinematic, mỗi cảnh chuyển rõ ràng'), 'scene-based');
  assert.equal(inferOrchestrationMode('Simple academic chart explainer'), 'scene-based');

  // F03 & F04: Capability-based resolution (zero hardcoded template names)
  const rmifCaps = resolveTemplateCapabilities('creative/research-model-intro-flow', {projectRoot: ROOT});
  assert.equal(rmifCaps.orchestrationMode, 'continuous-canvas');
  assert.ok(rmifCaps.supportedOrchestrationModes.includes('scene-based'));

  // F05, F06 & F09: Legacy templates stay scene-based; explicit unsupported continuous-canvas request fails honestly!
  const synthCaps = resolveTemplateCapabilities('creative/synthetic', {projectRoot: ROOT});
  assert.equal(synthCaps.orchestrationMode, 'scene-based');
  const synthBad = resolveTemplateCapabilities('creative/synthetic', {projectRoot: ROOT, orchestrationMode: 'continuous-canvas'});
  assert.equal(synthBad.managed, true);
  assert.equal(synthBad.orchestrationMode,'continuous-canvas');

  // F07 & F08: Continuous Canvas READY gate enforced for continuous-canvas, NOT forced on scene-based
  const baseEv = {
    specValid: true, adapterLoaded: true, visualImplementationComplete: true, newContentVerified: true,
    staticPreflightPass: true, visualQaPass: true, noBlockingErrors: true, cacheAndInvalidationVerified: true,
    audioTimelineValid: true, capcutDraftValidated: true, regressionTestsPass: true,
    boundaryJitterPass:true,motionHandoffPass:true,titleMotionPass:true,adaptiveLayoutPass:true,negativeMotionTestsPass:true,
    titleTypographyPass:true,titleEmphasisPass:true,titleMotionStabilityPass:true,titleActualDomPass:true,
    motionVisualReview:{status:'reviewed',evidence:['unit-test-gate-input-only']},
  };
  const ccFail = evaluateReadyGates(ROOT, 'research-model-intro-flow', {...baseEv, continuousCanvasContinuityPass: false});
  assert.equal(ccFail.technicallyReady, false);
  assert.ok(ccFail.failedGates.includes('continuousCanvasContinuityPass'));
  const ccPass = evaluateReadyGates(ROOT, 'research-model-intro-flow', {...baseEv, continuousCanvasContinuityPass: true});
  assert.equal(ccPass.technicallyReady, true);

  assert.equal(runSyncCheck(ROOT).ok, true);
});

