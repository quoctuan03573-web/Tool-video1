import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {
  computeVisualFingerprint,
  computeVisualSimilarity,
  auditVisualDiversity,
  auditVisualSemantics,
} from './visual-diversity-guard.mjs';
import {
  computeSweptBounds,
  auditTrajectoryAndCollisions,
  routeConnectorAvoidingObstacles,
  auditConnectorRouting,
  auditPrimaryMotionAndHolds,
  validateGraphicContracts,
} from './geometry-motion-qa.mjs';
import {
  resolveUnifiedDurationContract,
  runEarlyAggregatedPreflight,
} from './static-preflight.mjs';
import {resolveTemplateCapabilities} from './capability-resolver.mjs';
import {auditSecondaryMotionDensity} from './secondary-motion-director.mjs';
import {runTemplateFactory} from './template-factory.mjs';
import {probeAudioTimeline} from './audio-timeline.mjs';
import {videoWorkspace} from './video-workspace.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const queue = [];
function test(id, name, fn) {
  queue.push({id, name, fn});
}

// ============================================================================
// VD01–VD10: Visual Diversity & Repetition Prevention Tests
// ============================================================================

test('VD01', 'Duplicate signature visual detection catches unjustified copy', () => {
  const plan = {
    scenes: [
      {id: 's1', semanticMechanism: 'cronbach-alpha', visuals: [{id: 'v1', visualArchetype: 'node-grid', layoutPattern: 'radial-grid', motionSignature: 'pop-in', interactionPattern: 'directed-links'}]},
      {id: 's2', semanticMechanism: 'htmt', visuals: [{id: 'v2', visualArchetype: 'node-grid', layoutPattern: 'radial-grid', motionSignature: 'pop-in', interactionPattern: 'directed-links'}]},
    ],
  };
  const res = auditVisualDiversity(plan);
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'LABEL_ONLY_REUSE_DIFFERENT_MECHANISM');
});

test('VD02', 'Same renderer with distinct layout, motion & mechanism passes', () => {
  const plan = {
    scenes: [
      {id: 's1', semanticMechanism: 'cronbach-alpha', visuals: [{id: 'v1', type: 'custom', visualArchetype: 'consistency-meter', layoutPattern: 'radial-alignment', motionSignature: 'tune-converge', interactionPattern: 'harmonic-sync'}]},
      {id: 's2', semanticMechanism: 'efa', visuals: [{id: 'v2', type: 'custom', visualArchetype: 'factor-cluster-map', layoutPattern: 'bipartite-clusters', motionSignature: 'cluster-group', interactionPattern: 'factor-loading'}]},
    ],
  };
  const res = auditVisualDiversity(plan);
  assert.equal(res.passed, true);
  assert.equal(res.unjustifiedRepeatCount, 0);
});

test('VD03', 'Same signature animation reused without reason fails', () => {
  const plan = {
    scenes: [
      {id: 's1', visuals: [{id: 'v1', visualArchetype: 'survey-funnel', layoutPattern: 'top-down', motionSignature: 'drop-filter', interactionPattern: 'sieve'}]},
      {id: 's2', visuals: [{id: 'v2', visualArchetype: 'survey-funnel', layoutPattern: 'top-down', motionSignature: 'drop-filter', interactionPattern: 'sieve'}]},
    ],
  };
  const res = auditVisualDiversity(plan);
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'DUPLICATE_SIGNATURE_VISUAL');
});

test('VD04', 'Intentional object reuse with valid exception is allowed', () => {
  const plan = {
    scenes: [
      {id: 's1', visuals: [{id: 'v1', visualArchetype: 'comparison-scale', layoutPattern: 'balance', motionSignature: 'tilt-compare', interactionPattern: 'weigh'}]},
      {id: 's2', repetitionException: 'before-after-compare', repetitionReason: 'Compare pre/post outlier removal', visuals: [{id: 'v2', visualArchetype: 'comparison-scale', layoutPattern: 'balance', motionSignature: 'tilt-compare', interactionPattern: 'weigh'}]},
    ],
  };
  const res = auditVisualDiversity(plan);
  assert.equal(res.passed, true);
});

test('VD05', 'Persistent object transformation sharing semanticId lineage is allowed', () => {
  const plan = {
    scenes: [
      {id: 's1', semanticMechanism: 'survey-screening', visuals: [{id: 'v1', semanticId: 'survey.deck', visualArchetype: 'survey-deck', layoutPattern: 'stack', motionSignature: 'inspect', interactionPattern: 'scan'}]},
      {id: 's2', semanticMechanism: 'outlier-detection', visuals: [{id: 'v2', carryFrom: 'survey.deck', visualArchetype: 'survey-deck', layoutPattern: 'stack', motionSignature: 'inspect', interactionPattern: 'scan'}]},
    ],
  };
  const res = auditVisualDiversity(plan);
  assert.equal(res.passed, true);
});

test('VD06', 'Visual fingerprint ignores label/color-only swaps (structural similarity = 1.0)', () => {
  const fpA = computeVisualFingerprint({id: 'a', visuals: [{visualArchetype: 'bar-chart', layoutPattern: 'vertical-bars', motionSignature: 'grow', interactionPattern: 'compare', label: 'Alpha', color: '#006C65'}]});
  const fpB = computeVisualFingerprint({id: 'b', visuals: [{visualArchetype: 'bar-chart', layoutPattern: 'vertical-bars', motionSignature: 'grow', interactionPattern: 'compare', label: 'Beta', color: '#E5B548'}]});
  assert.equal(computeVisualSimilarity(fpA, fpB), 1);
});

test('VD07', 'Synthetic visual diversity passes across 6 distinct SPSS/SmartPLS mechanisms', () => {
  const plan = {
    scenes: [
      {id: 's1', semanticMechanism: 'survey-screening', visuals: [{visualArchetype: 'survey-belt', layoutPattern: 'conveyor', motionSignature: 'inspect-eject', interactionPattern: 'filter'}]},
      {id: 's2', semanticMechanism: 'cronbach-alpha', visuals: [{visualArchetype: 'consistency-gauge', layoutPattern: 'radial-tuning', motionSignature: 'wave-align', interactionPattern: 'coherence'}]},
      {id: 's3', semanticMechanism: 'efa-cross-loading', visuals: [{visualArchetype: 'factor-cross-matrix', layoutPattern: 'two-factor-bridge', motionSignature: 'split-pull', interactionPattern: 'multi-factor-cross-link', hasCrossLoadingLinks: true}]},
      {id: 's4', semanticMechanism: 'regression', visuals: [{visualArchetype: 'slope-vector', layoutPattern: 'axis-fit', motionSignature: 'fit-slope', interactionPattern: 'predict'}]},
      {id: 's5', semanticMechanism: 'htmt', visuals: [{visualArchetype: 'discriminant-matrix', layoutPattern: 'ratio-grid', motionSignature: 'threshold-scan', interactionPattern: 'boundary-check'}]},
      {id: 's6', semanticMechanism: 'measurement-model', visuals: [{visualArchetype: 'latent-indicator-tree', layoutPattern: 'left-right-sem', motionSignature: 'construct-wire', interactionPattern: 'outer-load'}]},
    ],
  };
  const res = auditVisualDiversity(plan);
  assert.equal(res.passed, true);
  assert.equal(res.uniqueArchetypes.length, 6);
});

test('VD08', 'Chart visual diversity passes across bar, histogram, scatter, coefficient & table', () => {
  const plan = {
    scenes: [
      {id: 'c1', visuals: [{dataKind: 'group-comparison', chartType: 'bar', layoutPattern: 'grouped-vertical', motionSignature: 'rank-reorder', interactionPattern: 'compare'}]},
      {id: 'c2', visuals: [{dataKind: 'distribution', chartType: 'histogram', layoutPattern: 'bell-bins', motionSignature: 'density-sweep', interactionPattern: 'tail-flag'}]},
      {id: 'c3', visuals: [{dataKind: 'correlation', chartType: 'scatter', layoutPattern: 'xy-cloud', motionSignature: 'point-cluster', interactionPattern: 'covary'}]},
      {id: 'c4', visuals: [{dataKind: 'coefficients', chartType: 'coefficient-plot', layoutPattern: 'forest-ci', motionSignature: 'ci-expand', interactionPattern: 'effect-size'}]},
      {id: 'c5', visuals: [{dataKind: 'test-result', chartType: 'stat-table', layoutPattern: 'row-ledger', motionSignature: 'row-focus', interactionPattern: 'audit'}]},
    ],
  };
  assert.equal(auditVisualDiversity(plan).passed, true);
  assert.equal(auditVisualSemantics(plan).passed, true);
});

test('VD09', 'Label-only reuse across unrelated concepts (Alpha vs EFA vs Regression) fails', () => {
  const plan = {
    scenes: [
      {id: 'a', semanticMechanism: 'cronbach-alpha', visuals: [{visualArchetype: 'circle-net', layoutPattern: 'grid', motionSignature: 'fade', interactionPattern: 'links'}]},
      {id: 'b', semanticMechanism: 'efa', visuals: [{visualArchetype: 'circle-net', layoutPattern: 'grid', motionSignature: 'fade', interactionPattern: 'links'}]},
      {id: 'c', semanticMechanism: 'regression', visuals: [{visualArchetype: 'circle-net', layoutPattern: 'grid', motionSignature: 'fade', interactionPattern: 'links'}]},
    ],
  };
  const res = auditVisualDiversity(plan);
  assert.equal(res.passed, false);
  assert.ok(res.unjustifiedRepeatCount >= 2);
});

test('VD10', 'Repetition budget warning triggers when same signature exceeds budget', () => {
  const plan = {
    scenes: [
      {id: 's1', visuals: [{visualArchetype: 'bar', layoutPattern: 'v', motionSignature: 'grow-reset', interactionPattern: 'c'}]},
      {id: 's2', repetitionException: 'pedagogical-callback', visuals: [{visualArchetype: 'bar', layoutPattern: 'v', motionSignature: 'grow-reset', interactionPattern: 'c'}]},
      {id: 's3', visuals: [{visualArchetype: 'bar', layoutPattern: 'v', motionSignature: 'grow-reset', interactionPattern: 'c'}]},
    ],
  };
  const res = auditVisualDiversity(plan, {maxSignatureReuseBudget: 2});
  assert.ok(res.findings.some(f => f.code === 'REPETITION_BUDGET_EXCEEDED'));
});

// ============================================================================
// G01–G10: Geometry, Swept Bounds, Collisions, Connectors & Graphic Contract
// ============================================================================

test('G01', 'Swept SVG bounds detects rejected survey sheet exceeding right boundary mid-trajectory', () => {
  const res = auditTrajectoryAndCollisions({
    movingObjects: [{id: 'survey.rejected', x: 760, y: 500, width: 220, height: 140, to: {x: 880, y: 500}}],
  });
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'SVG_TRAJECTORY_OUT_OF_BOUNDS');
});

test('G02', 'Object scaling during trajectory expands swept bounds and is caught when overflowing', () => {
  const swept = computeSweptBounds({x: 800, y: 500, width: 200, height: 120, scale: 1.0, to: {x: 800, y: 500, scale: 1.4}});
  assert.ok(swept.envelope.right > 1032);
  const res = auditTrajectoryAndCollisions({
    movingObjects: [{id: 'card.zoom', x: 800, y: 500, width: 200, height: 120, scale: 1.0, to: {x: 800, y: 500, scale: 1.4}}],
  });
  assert.equal(res.passed, false);
});

test('G03', 'Rotated object bounds accounts for diagonal expansion (45 deg)', () => {
  const swept = computeSweptBounds({x: 400, y: 400, width: 200, height: 100, rotationDeg: 45});
  assert.ok(swept.envelope.width > 205 && swept.envelope.height > 205);
});

test('G04', 'Moving survey sheet colliding with Longstring / Response Time / Mahalanobis text zone fails', () => {
  const res = auditTrajectoryAndCollisions({
    movingObjects: [{id: 'survey.1', x: 120, y: 600, width: 180, height: 120, to: {x: 560, y: 600}}],
    textZones: [{id: 'label.longstring', x: 340, y: 580, width: 180, height: 60}],
  });
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'MOVING_OBJECT_TEXT_COLLISION');
});

test('G05', 'Moving object entering subtitle safe band (y: 1510..1790) fails', () => {
  const res = auditTrajectoryAndCollisions({
    movingObjects: [{id: 'drop.item', x: 400, y: 1200, width: 160, height: 120, to: {x: 400, y: 1560}}],
  });
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'OBJECT_SUBTITLE_COLLISION');
});

test('G06', 'Connector passing through an intermediate node fails audit', () => {
  const res = auditConnectorRouting({
    nodes: [
      {id: 'n1', x: 100, y: 500, width: 160, height: 80},
      {id: 'nMid', x: 400, y: 500, width: 160, height: 80},
      {id: 'n2', x: 700, y: 500, width: 160, height: 80},
    ],
    connectors: [{id: 'c1', sourceId: 'n1', targetId: 'n2'}],
  });
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'CONNECTOR_NODE_COLLISION');
});

test('G07', 'Connector crossing "Khái niệm" label fails audit, and obstacle-aware router bypasses it cleanly', () => {
  const src = {id: 'n1', x: 100, y: 500, width: 160, height: 80};
  const tgt = {id: 'n2', x: 700, y: 500, width: 160, height: 80};
  const lbl = {id: 'lbl.khai-niem', x: 410, y: 515, width: 140, height: 50};

  const badAudit = auditConnectorRouting({
    nodes: [src, tgt],
    labels: [lbl],
    connectors: [{id: 'c.bad', sourceId: 'n1', targetId: 'n2'}],
  });
  assert.equal(badAudit.passed, false);
  assert.equal(badAudit.findings[0].code, 'CONNECTOR_LABEL_COLLISION');

  const routed = routeConnectorAvoidingObstacles(src, tgt, [lbl]);
  assert.notEqual(routed.mode, 'straight');
  const goodAudit = auditConnectorRouting({
    nodes: [src, tgt],
    labels: [lbl],
    connectors: [{id: 'c.good', sourceId: 'n1', targetId: 'n2', points: routed.points}],
  });
  assert.equal(goodAudit.passed, true);
});

test('G08', 'Detached connector anchor is rejected', () => {
  const res = auditConnectorRouting({
    nodes: [
      {id: 'n1', x: 100, y: 500, width: 160, height: 80},
      {id: 'n2', x: 700, y: 500, width: 160, height: 80},
    ],
    connectors: [{id: 'c.detached', sourceId: 'n1', targetId: 'n2', points: [{x: 340, y: 540}, {x: 620, y: 540}]}],
  });
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'CONNECTOR_DETACHED_ANCHOR');
});

test('G09', 'Valid Custom SVG Graphic Contract passes early validation', () => {
  const res = validateGraphicContracts({
    scenes: [{
      id: 's1',
      visuals: [{
        id: 'svg.alpha',
        type: 'custom',
        graphicContract: {
          id: 'gc.alpha',
          bounds: {x: 72, y: 380, width: 936, height: 640},
          coordinateSystem: 'canvas-1080x1920',
          viewBox: '0 0 936 640',
          qaTarget: 'primary-visual',
        },
      }],
    }],
  });
  assert.equal(res.passed, true);
});

test('G10', 'Unbounded or missing custom graphic contract fails fast before render', () => {
  const res = validateGraphicContracts({
    scenes: [{
      id: 's1',
      visuals: [
        {id: 'svg.missing', type: 'custom'},
        {id: 'svg.unbounded', type: 'custom', graphicContract: {id: 'gc.2', bounds: {x: 0, y: 0, width: 0, height: -5}, viewBox: 'bad'}},
      ],
    }],
  });
  assert.equal(res.passed, false);
  assert.ok(res.findings.some(f => f.code === 'MISSING_GRAPHIC_CONTRACT'));
  assert.ok(res.findings.some(f => f.code === 'UNBOUNDED_CUSTOM_GRAPHIC'));
  assert.ok(res.findings.some(f => f.code === 'INVALID_GRAPHIC_VIEWBOX'));
});

// ============================================================================
// M01–M10: Actual Primary Motion, Intentional Holds & Continuity Tests
// ============================================================================

test('M01', 'Actual primary visual motion across frames passes', () => {
  const samples = [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0].map(t => ({time: t, primaryDisplacementPx: 14, secondaryDisplacementPx: 2}));
  assert.equal(auditPrimaryMotionAndHolds({id: 's1', duration: 3.0}, samples).passed, true);
});

test('M02', 'Secondary-only motion (ticker/magnifying glass) while primary stalls > 2s fails', () => {
  const samples = [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0].map(t => ({time: t, primaryDisplacementPx: 0, secondaryDisplacementPx: 8}));
  const res = auditPrimaryMotionAndHolds({id: 's1', duration: 3.0}, samples);
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'SECONDARY_ONLY_MOTION_PRIMARY_STALL');
});

test('M03', 'Declared intentional reading hold (2.6s with reason & readingTarget) is accepted', () => {
  const samples = [
    {time: 0, primaryDisplacementPx: 12},
    {time: 1.0, primaryDisplacementPx: 10},
    {time: 2.0, primaryDisplacementPx: 0},
    {time: 3.0, primaryDisplacementPx: 0},
    {time: 4.0, primaryDisplacementPx: 0},
    {time: 4.6, primaryDisplacementPx: 0},
    {time: 5.5, primaryDisplacementPx: 14},
    {time: 6.5, primaryDisplacementPx: 12},
  ];
  const res = auditPrimaryMotionAndHolds({
    id: 's.compare',
    duration: 6.5,
    intentionalHolds: [{start: 2.0, end: 4.6, reason: 'Allow viewer to read comparison scale labels', readingTarget: 'scale-labels'}],
  }, samples);
  assert.equal(res.passed, true);
  assert.equal(res.totalHoldSec, 2.6);
});

test('M04', 'Undeclared primary visual stall (> 2s) and blanket hold masking are detected', () => {
  const samples = [0, 1, 2, 3, 4].map(t => ({time: t, primaryDisplacementPx: 0}));
  const undeclared = auditPrimaryMotionAndHolds({id: 's.stall', duration: 4}, samples);
  assert.equal(undeclared.passed, false);
  assert.equal(undeclared.findings[0].code, 'UNDECLARED_PRIMARY_VISUAL_STALL');

  const blanket = auditPrimaryMotionAndHolds({
    id: 's.blanket',
    duration: 4,
    intentionalHolds: [{start: 0, end: 3.8, reason: 'lazy', readingTarget: 'all'}],
  }, samples);
  assert.equal(blanket.passed, false);
  assert.equal(blanket.findings[0].code, 'EXCESSIVE_INTENTIONAL_HOLD_MASKING');
});

test('M05', 'Continuous Canvas capability preserved for research-model-intro-flow', () => {
  const caps = resolveTemplateCapabilities('creative/research-model-intro-flow');
  assert.equal(caps.orchestrationMode, 'continuous-canvas');
});

test('M06', 'No sentence-boundary reset in ContinuousResearchWorkspace global timebase', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/templates/creative/research-model-intro-flow/ContinuousResearchWorkspace.tsx'), 'utf8');
  assert.ok(src.includes('const globalTime = clipStartSec + frame / Math.max(1, fps);'));
});

test('M07', 'Swept bounds rejects large sudden teleport jump into unsafe region', () => {
  const res = auditTrajectoryAndCollisions({
    movingObjects: [{id: 'obj.jump', x: 100, y: 400, width: 120, height: 80, to: {x: 1120, y: 400}}],
  });
  assert.equal(res.passed, false);
});

test('M08', 'Unified motion timeline validates non-negative duration and integer frame alignment', () => {
  const dur = resolveUnifiedDurationContract({duration: 12.0}, {fps: 30, endingHoldSec: 0.5, scenes: [{start: 0, duration: 12.5}]});
  assert.equal(dur.passed, true);
  assert.equal(dur.targetFrames, 375);
});

test('M09', 'Continuous canvas keeps persistent background across logical clips (no clip-boundary flash)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/templates/creative/research-model-intro-flow/ContinuousResearchWorkspace.tsx'), 'utf8');
  assert.ok(src.includes('data-bg-phase={state.backgroundPhase.toFixed(3)}'));
});

test('M10', 'Motion density guard passes within cap and catches overcrowding', () => {
  assert.equal(auditSecondaryMotionDensity([{hierarchy: 'PRIMARY'}, {hierarchy: 'SECONDARY'}, {hierarchy: 'SECONDARY'}], 3).status, 'PASS');
  assert.equal(auditSecondaryMotionDensity([{hierarchy: 'SECONDARY'}, {hierarchy: 'SECONDARY'}, {hierarchy: 'SECONDARY'}, {hierarchy: 'TERTIARY'}], 3).status, 'FAIL');
});

// ============================================================================
// S01–S08: Semantic Visual Accuracy & Scientific Integrity Tests
// ============================================================================

test('S01', 'EFA cross-loading rejects isolated groups and passes genuine multi-factor links', () => {
  const bad = auditVisualSemantics({
    scenes: [{id: 'efa.bad', semanticMechanism: 'efa-cross-loading', visuals: [{id: 'v1', edges: [{source: 'x1', target: 'F1'}, {source: 'x2', target: 'F2'}]}]}],
  });
  assert.equal(bad.passed, false);
  assert.equal(bad.findings[0].code, 'SEMANTIC_CROSS_LOADING_MISMATCH');

  const good = auditVisualSemantics({
    scenes: [{id: 'efa.good', semanticMechanism: 'efa-cross-loading', visuals: [{id: 'v1', edges: [{source: 'x3', target: 'F1'}, {source: 'x3', target: 'F2'}]}]}],
  });
  assert.equal(good.passed, true);
});

test('S02', 'Cronbach Alpha visual distinct from EFA passes diversity & semantic checks', () => {
  const plan = {
    scenes: [
      {id: 'alpha', semanticMechanism: 'cronbach-alpha', visuals: [{visualArchetype: 'internal-consistency-rings', layoutPattern: 'concentric', motionSignature: 'align-phase', interactionPattern: 'coherence'}]},
      {id: 'efa', semanticMechanism: 'efa', visuals: [{visualArchetype: 'factor-cluster-loading', layoutPattern: 'bipartite', motionSignature: 'group-pull', interactionPattern: 'loading'}]},
    ],
  };
  assert.equal(auditVisualDiversity(plan).passed, true);
  assert.equal(auditVisualSemantics(plan).passed, true);
});

test('S03', 'EFA framed as regression line plot is caught as semantic error', () => {
  const res = auditVisualSemantics({
    scenes: [{id: 'efa.reg', semanticMechanism: 'efa', visuals: [{visualArchetype: 'regression-line-plot'}]}],
  });
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'SEMANTIC_EFA_AS_REGRESSION');
});

test('S04', 'Correlation framed as causal arrows is caught as semantic error', () => {
  const res = auditVisualSemantics({
    scenes: [{id: 'corr.causal', semanticMechanism: 'correlation', visuals: [{visualArchetype: 'causal-arrow-model'}]}],
  });
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'SEMANTIC_CORRELATION_AS_CAUSALITY');
});

test('S05', 'Measurement model relationships & HTMT distinct archetypes pass', () => {
  const plan = {
    scenes: [
      {id: 'htmt', semanticMechanism: 'htmt', visuals: [{visualArchetype: 'htmt-ratio-matrix', layoutPattern: 'upper-triangle', motionSignature: 'threshold-check', interactionPattern: 'discriminant'}]},
      {id: 'mm', semanticMechanism: 'measurement-model', visuals: [{visualArchetype: 'outer-loading-tree', layoutPattern: 'construct-to-items', motionSignature: 'wire-loadings', interactionPattern: 'reflective'}]},
    ],
  };
  assert.equal(auditVisualDiversity(plan).passed, true);
  assert.equal(auditVisualSemantics(plan).passed, true);
});

test('S06', 'Fabricated statistical results on proposed model are rejected', () => {
  const res = auditVisualSemantics({
    scenes: [{id: 'prop.fake', modelState: 'proposed', visuals: [{fabricatedEmpiricalResults: true}]}],
  });
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'FABRICATED_STATISTICAL_RESULTS');
});

test('S07', 'User-provided data provenance passes; fabricated provenance fails', () => {
  const ok = runEarlyAggregatedPreflight({
    scenes: [{id: 's1', visuals: [{visualArchetype: 'bar', layoutPattern: 'v', motionSignature: 'grow'}]}],
    facts: [{id: 'f.n400', value: 400, provenance: 'user-provided'}],
  });
  assert.equal(ok.passed, true);

  const bad = runEarlyAggregatedPreflight({
    scenes: [{id: 's1', visuals: [{visualArchetype: 'bar', layoutPattern: 'v', motionSignature: 'grow'}]}],
    facts: [{id: 'f.fake', value: 0.92, provenance: 'fabricated'}],
  });
  assert.equal(bad.passed, false);
  assert.ok(bad.findings.some(f => f.code === 'FABRICATED_FACT_EVIDENCE'));
});

test('S08', 'Chart type vs data kind mismatch (bar for scatter relationship) is caught', () => {
  const res = auditVisualSemantics({
    scenes: [{id: 'c.bad', visuals: [{dataKind: 'relationship', chartType: 'bar'}]}],
  });
  assert.equal(res.passed, false);
  assert.equal(res.findings[0].code, 'CHART_TYPE_DATA_MISMATCH');
});

// ============================================================================
// P01–P18: Pipeline, Contracts, Cache, Runners, Context & MP4 Tests
// ============================================================================

test('P01', 'Synthetic & Chart Root.tsx templates explicitly type calculateMetadata props (never unknown)', () => {
  const synRoot = fs.readFileSync(path.join(ROOT, 'docs/templates/creative/synthetic-examples/Root.tsx'), 'utf8');
  const chRoot = fs.readFileSync(path.join(ROOT, 'docs/templates/creative/template-chart-examples/Root.tsx'), 'utf8');
  assert.ok(synRoot.includes('const typedProps = props as ChartCompositionProps;'));
  assert.ok(chRoot.includes('const typedProps = props as ChartCompositionProps;'));
});

test('P02', 'Remotion Composition defaultProps in Root.tsx templates pass typed ChartPlan', () => {
  const synRoot = fs.readFileSync(path.join(ROOT, 'docs/templates/creative/synthetic-examples/Root.tsx'), 'utf8');
  assert.ok(synRoot.includes('const plan = data as ChartPlan;'));
  assert.ok(synRoot.includes('React.FC<ChartCompositionProps>'));
});

test('P03', 'Plan schema preflight catches empty scenes early', () => {
  const res = runEarlyAggregatedPreflight({scenes: []});
  assert.equal(res.passed, false);
  assert.ok(res.findings.some(f => f.code === 'EMPTY_SCENES'));
});

test('P04', 'Evidence preflight catches missing fact provenance early', () => {
  const res = runEarlyAggregatedPreflight({
    scenes: [{id: 's1', visuals: [{visualArchetype: 'bar', layoutPattern: 'v', motionSignature: 'grow'}]}],
    facts: [{id: 'f.400', value: 400}],
  });
  assert.equal(res.passed, false);
  assert.ok(res.findings.some(f => f.code === 'MISSING_FACT_EVIDENCE'));
});

test('P05', 'Unified duration contract catches truncated narration and blind +60 frame mismatch', () => {
  const trunc = resolveUnifiedDurationContract({duration: 60}, {fps: 30, scenes: [{start: 0, duration: 55}]});
  assert.equal(trunc.passed, false);
  assert.equal(trunc.errors[0].code, 'NARRATION_TRUNCATED_BY_PLAN');

  const extra60 = resolveUnifiedDurationContract({duration: 60}, {fps: 30, endingHoldSec: 0, scenes: [{start: 0, duration: 62}]});
  assert.equal(extra60.passed, false);
  assert.equal(extra60.errors[0].code, 'DURATION_CONTRACT_MISMATCH');
});

test('P06', 'Missing graphic contract is reported early in runEarlyAggregatedPreflight', () => {
  const res = runEarlyAggregatedPreflight({scenes: [{id: 's1', visuals: [{id: 'v1', type: 'custom'}]}]});
  assert.equal(res.passed, false);
  assert.ok(res.findings.some(f => f.code === 'MISSING_GRAPHIC_CONTRACT'));
});

test('P07', 'Aggregated validation returns ALL errors in ONE pass (duration + evidence + contract + diversity)', () => {
  const res = runEarlyAggregatedPreflight({
    fps: 30,
    audioDurationSec: 30,
    facts: [{id: 'f1', value: 400}],
    scenes: [
      {id: 's1', start: 0, duration: 10, semanticMechanism: 'cronbach-alpha', visuals: [{id: 'v1', type: 'custom', visualArchetype: 'net', layoutPattern: 'g', motionSignature: 'm', interactionPattern: 'i'}]},
      {id: 's2', start: 10, duration: 10, semanticMechanism: 'htmt', visuals: [{id: 'v2', visualArchetype: 'net', layoutPattern: 'g', motionSignature: 'm', interactionPattern: 'i'}]},
    ],
  });
  assert.equal(res.passed, false);
  const cats = new Set(res.findings.map(f => f.category));
  assert.ok(cats.has('duration') && cats.has('evidence') && cats.has('graphic-contract') && cats.has('visual-diversity'));
});

test('P08', 'Scene Asset Cache dependency module tracks per-scene AST imports cleanly', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/scene-asset-cache.mjs'), 'utf8');
  assert.ok(src.includes('sourceGraph(') && src.includes('sceneDependencies('));
});

test('P09', 'Shared scripts are synced across root, Synthetic, and template-chart (0 drift)', () => {
  for (const t of ['Synthetic', 'template-chart']) {
    for (const f of ['visual-diversity-guard.mjs', 'geometry-motion-qa.mjs', 'static-preflight.mjs', 'template-factory.mjs']) {
      assert.equal(
        fs.readFileSync(path.join(ROOT, 'scripts', f)).equals(fs.readFileSync(path.join(ROOT, 'load-templates', t, 'scripts', f))),
        true,
        `Drift in load-templates/${t}/scripts/${f}`,
      );
    }
  }
});

test('P10', 'Targeted scene QA supports single-scene verification via video.mjs --still & --frames', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/video.mjs'), 'utf8');
  assert.ok(src.includes("'--still'") && src.includes("'--frames'"));
});

test('P11', 'Full-video acceptance integrates validateFinalMp4 in video.mjs --render', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/video.mjs'), 'utf8');
  assert.ok(src.includes('validateFinalMp4(') && src.includes('FINAL_MP4_VALIDATION_FAILED'));
});

test('P12', 'Test runner separation excludes scripts/*.test.mjs from Vitest and defines distinct npm scripts', () => {
  const vitestCfg = fs.readFileSync(path.join(ROOT, 'vitest.config.ts'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.ok(vitestCfg.includes("'scripts/*.test.mjs'"));
  assert.ok(pkg.scripts['test:vitest'] && pkg.scripts['test:node'] && pkg.scripts['test:python'] && pkg.scripts['test:hardening']);
});

test('P13', 'MP4 progress reporting caps render stage at 90% and reports 100% only after mux & verify', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/video.mjs'), 'utf8');
  assert.ok(src.includes('Math.min(90,') && src.includes("[MP4:${stage}]") && src.includes('mp4-render-timing.json'));
});

test('P14', 'Rendered Synthetic & Chart acceptance MP4s exist, decode, and match audio-derived duration', () => {
  const fixtures = [
    {slug:process.env.P14_SYNTHETIC_FIXTURE ?? '2026-11-24-synthetic-hardening-acceptance', template:'creative/synthetic'},
    {slug:process.env.P14_CHART_FIXTURE ?? '2026-11-24-chart-hardening-acceptance', template:'creative/template-chart'},
  ];
  assert.notEqual(fixtures[0].slug, fixtures[1].slug, 'P14 requires distinct Synthetic and Chart slugs');
  for (const {slug, template} of fixtures) {
    const {base, outputDir, workDir, publicDir} = videoWorkspace(ROOT, slug);
    const mp4 = path.join(outputDir, 'video.mp4');
    const timing = path.join(workDir, 'mp4-render-timing.json');
    const voice = path.join(publicDir, 'voice.mp3');
    const spec = path.join(base, 'spec.json');
    assert.ok(fs.existsSync(mp4), `Missing MP4: ${mp4}`);
    assert.ok(fs.statSync(mp4).size > 100_000, `MP4 too small: ${slug}`);
    assert.ok(fs.existsSync(timing), `Missing render timing report: ${timing}`);
    assert.ok(fs.existsSync(voice), `Missing source narration: ${voice}`);
    assert.ok(fs.existsSync(spec), `Missing video spec: ${spec}`);
    const meta = JSON.parse(fs.readFileSync(timing, 'utf8'));
    assert.equal(meta.validation.ok, true);
    assert.equal(meta.validation.width, 1080);
    assert.equal(meta.validation.height, 1920);
    assert.equal(meta.validation.audioCodec, 'aac');
    const media = JSON.parse(execFileSync('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,duration',
      '-of', 'json', mp4,
    ], {encoding: 'utf8'}));
    const video = media.streams.find(stream => stream.codec_type === 'video');
    assert.deepEqual([video?.width, video?.height], [1080, 1920], mp4);
    assert.deepEqual(media.streams.filter(stream => stream.codec_type === 'audio').map(stream => stream.codec_name), ['aac'], mp4);
    execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', mp4, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-']);
    const [frames, seconds] = video.r_frame_rate.split('/').map(Number);
    const fps = frames / seconds;
    assert.ok(Number.isFinite(fps) && fps > 0, `Invalid frame rate: ${mp4}`);
    const voiceSec = probeAudioTimeline(voice, {fps}).canonicalDurationSec;
    const plan = JSON.parse(fs.readFileSync(spec, 'utf8').replace(/^\uFEFF/, ''));
    assert.equal((plan.template ?? plan.templateId), template, spec);
    const durationSec = Number(media.format.duration);
    const videoSec = Number(video.duration);
    const duration = resolveUnifiedDurationContract({duration: voiceSec}, {...plan, fps, scenes: [], duration: videoSec});
    assert.ok(duration.passed && Number.isFinite(videoSec) && videoSec > 0, `${mp4}: ${JSON.stringify(duration.errors)}`);
    assert.ok(Math.abs(durationSec - videoSec) <= 1 / fps, `Container duration differs from video stream: ${mp4}`);
    console.log(`[P14 media] ${JSON.stringify({slug, mp4, voice, voiceSec, durationSec, videoSec, fps, targetSec: duration.targetDurationSec})}`);
  }
});

test('P15', 'Compact context contract exists and enforces scope-aware retrieval', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs/gen-video/compact-context.md'), 'utf8');
  assert.ok(doc.includes('ai-context.mjs') && doc.includes('visual-director-brief.json'));
});

test('P16', 'Scene-Based compatibility preserved as default for Synthetic and template-chart', () => {
  assert.equal(resolveTemplateCapabilities('Synthetic').orchestrationMode, 'scene-based');
  assert.equal(resolveTemplateCapabilities('template-chart').orchestrationMode, 'scene-based');
});

test('P17', 'Continuous Canvas compatibility preserved for research-model-intro-flow', () => {
  const caps = resolveTemplateCapabilities('creative/research-model-intro-flow');
  assert.equal(caps.orchestrationMode, 'continuous-canvas');
  assert.equal(caps.capabilities.secondaryMotionDirector, true);
});

test('P18', 'Template Factory inherits visual-diversity-guard & geometry-motion-qa opt-in without breaking non-academic specs', async () => {
  const plan = await runTemplateFactory({
    specVersion: '1.0.0',
    slug: 'modern-explainer-check',
    templateId: 'creative/modern-explainer-check',
    displayName: 'Modern Explainer Check',
    description: 'Clean editorial explainer with visual diversity and geometry safety.',
    creativePreferences: {
      visualDirection: 'clean editorial',
      storytellingStyle: 'scene-based',
      backgroundStyle: 'slate dark',
      colorPalette: {bg: '#0F172A', text: '#F8FAFC', accent: '#38BDF8'},
      typography: {heading: 'Inter', body: 'Inter'},
      motionCharacteristics: {pacing: 'crisp', transitions: ['depth-fade']},
    },
    technicalCapabilities: {
      supportedRenderTargets: ['remotion-scene-clip'],
      desiredCapabilities: ['visual-diversity-guard', 'geometry-motion-qa', 'secondary-motion-director'],
      cachePreferences: {defaultMode: 'off'},
    },
  }, ROOT, {dryRun: true});
  assert.equal(plan.ok, true);
  assert.ok(plan.capabilityReport.available.includes('visual-diversity-guard'));
  assert.ok(plan.capabilityReport.available.includes('geometry-motion-qa'));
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
console.log(`\nSYNTHETIC_CHART_HARDENING_TESTS: passed=${passed} failed=${failed}`);
if (failed > 0) process.exit(1);
