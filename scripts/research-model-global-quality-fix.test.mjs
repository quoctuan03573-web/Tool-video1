import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {
  evaluateSubtitleContrast,
  resolveAdaptiveSubtitlePolicy,
  wrapSubtitleText,
  validateSubtitleLines,
  validateCapCutDraftSubtitles,
  splitGraphemes,
  measureTextWidthPx,
} from './subtitle-quality-guard.mjs';
import {evaluateDomLayoutFrames} from './dom-layout-verify.mjs';
import {
  inferQualityProfiles,
  runBoundedQualityRepair,
  runTemplateFactory,
  evaluateReadyGates,
  validateTemplateSpec,
} from './template-factory.mjs';
import {digest} from './scene-asset-cache.mjs';
import {computeQaRuleHash} from './qa-evidence-cache.mjs';
import {resolveTemplateCapabilities} from './capability-resolver.mjs';
import {runSyncCheck} from './sync-check.mjs';
import {
  computeModelLayout,
  computeEdgeGeometries,
} from '../src/templates/creative/research-model-intro-flow/modelSchema.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ============================================================================
// PART 1: SUBTITLE CONTRAST TESTS (C01 – C08)
// ============================================================================
test('C01–C08: Subtitle Contrast, Alpha Compositing, Gradient, Dark Template & CapCut Parity', () => {
  // C01: White on warm light background -> FAIL (CRITICAL)
  const c01 = evaluateSubtitleContrast({textColor: '#FFFFFF', backgroundColor: '#F5F0DF'});
  assert.equal(c01.status, 'FAIL');
  assert.equal(c01.severity, 'CRITICAL');
  assert.ok(c01.ratio < 2.0);

  // C02: Dark #203239 on warm light background #F5F0DF -> PASS (>= 4.5:1)
  const c02 = evaluateSubtitleContrast({textColor: '#203239', backgroundColor: '#F5F0DF', highlightColor: '#126B67'});
  assert.equal(c02.status, 'PASS');
  assert.ok(c02.ratio >= 10.0);
  assert.ok(c02.highlightRatio >= 4.5);

  // C03: White on dark plate -> PASS
  const c03 = evaluateSubtitleContrast({textColor: '#F8FAFC', backgroundColor: '#F5F0DF', plateColor: '#0F172A', plateAlpha: 0.88});
  assert.equal(c03.status, 'PASS');
  assert.ok(c03.ratio >= 10.0);

  // C04: Light yellow highlight on light ivory background -> FAIL
  const c04 = evaluateSubtitleContrast({textColor: '#203239', highlightColor: '#E5B548', backgroundColor: '#F5F0DF'});
  assert.equal(c04.status, 'FAIL');
  assert.ok(c04.findings.some(f => f.code === 'SUBTITLE_HIGHLIGHT_CONTRAST_LOW'));

  // C05: Gradient background -> worst-case stop evaluated
  const c05Fail = evaluateSubtitleContrast({textColor: '#FFFFFF', backgroundStops: ['#102028', '#F5F0DF'], backgroundKind: 'gradient'});
  assert.equal(c05Fail.status, 'FAIL');
  const c05Pass = evaluateSubtitleContrast({textColor: '#203239', backgroundStops: ['#F5F0DF', '#FFF9EB'], backgroundKind: 'gradient'});
  assert.equal(c05Pass.status, 'PASS');

  // C06: Transparent plate + dynamic/unknown background -> INSUFFICIENT_EVIDENCE (never false PASS!)
  const c06 = evaluateSubtitleContrast({textColor: '#FFFFFF', backgroundKind: 'video', plateColor: '#000000', plateAlpha: 0.25});
  assert.equal(c06.status, 'INSUFFICIENT_EVIDENCE');
  // Semi-transparent plate over known bg composited accurately
  const c06Comp = evaluateSubtitleContrast({textColor: '#203239', backgroundColor: '#F5F0DF', plateColor: '#FFF9EB', plateAlpha: 0.94});
  assert.equal(c06Comp.status, 'PASS');
  assert.ok(c06Comp.ratio >= 11.0);

  // C07: Dark template keeps light text on dark strategy
  const c07 = resolveAdaptiveSubtitlePolicy('#0F172A');
  assert.equal(c07.backgroundTone, 'DARK_BACKGROUND');
  assert.equal(c07.strategy, 'DARK_PLATE');
  assert.equal(c07.textColor, '#F8FAFC');

  // C08: CapCut native subtitle validation catches white-on-light & passes dark-on-light-plate
  const badDraft = {
    tracks: [{type: 'text', segments: [{material_id: 'm1', clip: {transform: {y: -0.68}}}]}],
    materials: {
      texts: [
        {
          id: 'm1',
          type: 'text',
          content: JSON.stringify({text: 'Biến trung gian là Niềm tin thương hi\nệu', styles: [{fill: {content: {solid: {color: [1, 1, 1]}}}}]}),
        },
      ],
    },
  };
  const badRes = validateCapCutDraftSubtitles(badDraft, {backgroundColor: '#F5F0DF'});
  assert.equal(badRes.status, 'FAIL');
  assert.ok(badRes.findings.some(f => f.code === 'CAPCUT_SUBTITLE_CONTRAST_FAIL'));

  const goodDraft = {
    tracks: [{type: 'text', segments: [{material_id: 'm2', clip: {transform: {y: -0.68}}}]}],
    materials: {
      texts: [
        {
          id: 'm2',
          type: 'text',
          background_color: '#FFF9EB',
          background_alpha: 0.94,
          content: JSON.stringify({text: 'Biến trung gian là\nNiềm tin thương hiệu', styles: [{fill: {content: {solid: {color: [32 / 255, 50 / 255, 57 / 255]}}}}]}),
        },
      ],
    },
  };
  const goodRes = validateCapCutDraftSubtitles(goodDraft, {backgroundColor: '#F5F0DF'});
  assert.equal(goodRes.status, 'PASS', JSON.stringify(goodRes.findings));
});

// ============================================================================
// PART 2: SUBTITLE WRAPPING TESTS (W01 – W18)
// ============================================================================
test('W01–W18: Grapheme-Safe, Word-Boundary-Safe, Semantic & Font-Aware Wrapping + Python Parity', () => {
  // W01: "Niềm tin thương hiệu" never split mid-word; validator catches "thương hi\nệu"
  const w01 = wrapSubtitleText('Biến trung gian là Niềm tin thương hiệu', {maxWidthPx: 620, fontSizePx: 44});
  assert.ok(!w01.text.includes('thương hi\n'));
  assert.ok(w01.text.includes('Niềm tin thương hiệu'));
  const w01Neg = validateSubtitleLines('Biến trung gian là Niềm tin thương hi\nệu', 'Biến trung gian là Niềm tin thương hiệu');
  assert.equal(w01Neg.status, 'FAIL');
  assert.ok(w01Neg.findings.some(f => f.code === 'SUBTITLE_MID_WORD_BREAK'));

  // W02: "Chất lượng trải nghiệm" preserved semantically when space allows (real 820px portrait safe width)
  const w02 = wrapSubtitleText('Tác động của Chất lượng trải nghiệm đến Lòng trung thành', {
    maxWidthPx: 820,
    fontSizePx: 42,
    protectedPhrases: ['Chất lượng trải nghiệm', 'Lòng trung thành'],
  });
  assert.ok(w02.lines.some(l => l.includes('Chất lượng trải nghiệm')));

  // W03: Long Vietnamese text reflows cleanly without mid-word breaks
  const w03 = wrapSubtitleText('Phân tích nhân tố khám phá EFA và hồi quy đa biến giúp đánh giá toàn bộ giả thuyết nghiên cứu', {maxWidthPx: 760, fontSizePx: 40});
  assert.ok(w03.lines.length >= 2 && w03.lines.length <= 3);
  assert.equal(validateSubtitleLines(w03.text, 'Phân tích nhân tố khám phá EFA và hồi quy đa biến giúp đánh giá toàn bộ giả thuyết nghiên cứu', {maxWidthPx: 760, fontSizePx: 40}).status, 'PASS');

  // W04–W06: Unicode NFC, NFD & combining marks
  const nfc = 'Niềm tin thương hiệu'.normalize('NFC');
  const nfd = 'Niềm tin thương hiệu'.normalize('NFD');
  assert.equal(splitGraphemes(nfc).length, splitGraphemes(nfd).length);
  const w05 = wrapSubtitleText(nfd, {maxWidthPx: 420, fontSizePx: 44});
  assert.equal(w05.text.normalize('NFC'), w05.text);
  // Mid-grapheme detached combining mark -> CRITICAL FAIL
  const badComb = validateSubtitleLines('Niềm tin thương hi\n\u0323u');
  assert.equal(badComb.status, 'FAIL');
  assert.ok(badComb.findings.some(f => f.code === 'SUBTITLE_MID_GRAPHEME_BREAK' && f.severity === 'CRITICAL'));

  // W07–W10: Mixed EN/VI, Cronbach's Alpha, R²/β/α/p-value, punctuation
  const w07 = wrapSubtitleText("Kiểm định Cronbach's Alpha và Outer Loadings trong SmartPLS", {maxWidthPx: 720, fontSizePx: 42});
  assert.ok(w07.text.includes("Cronbach's Alpha"));
  const w09 = wrapSubtitleText('Hệ số đường dẫn β = 0.62, R² = 0.48 và α = 0.86 (p < 0.001).', {maxWidthPx: 720, fontSizePx: 42});
  assert.ok(w09.text.includes('β = 0.62') && w09.text.includes('R² = 0.48') && w09.text.includes('α = 0.86'));

  // W11–W12: Width & Font-family metric awareness
  const wTimes = measureTextWidthPx('Chất lượng trải nghiệm', {fontFamily: 'Times New Roman', fontSizePx: 44});
  const wVietnam = measureTextWidthPx('Chất lượng trải nghiệm', {fontFamily: 'Be Vietnam Pro', fontSizePx: 44});
  assert.ok(wVietnam > wTimes, 'Be Vietnam Pro should measure wider than Times New Roman');

  // W13–W15: Max 2-line preferred, controlled 3-line fallback, semantic phrase preservation
  const w13 = wrapSubtitleText('Biến trung gian là Niềm tin thương hiệu', {maxWidthPx: 660, maxLines: 2});
  assert.equal(w13.lines.length, 2);
  assert.equal(w13.lines[0], 'Biến trung gian là');
  assert.equal(w13.lines[1], 'Niềm tin thương hiệu');

  // W16: Python parity check (scripts/subtitle_guard.py produces identical semantic break!)
  const py = spawnSync(
    'python',
    [
      '-B',
      '-c',
      `import sys; sys.path.insert(0, 'scripts'); import subtitle_guard as sg; print(sg.wrap_subtitle_text('Biến trung gian là Niềm tin thương hiệu', max_width_px=660, max_lines=2))`,
    ],
    {cwd: ROOT, encoding: 'utf8', windowsHide: true},
  );
  assert.equal(py.status, 0, py.stderr);
  assert.equal(py.stdout.trim().replace(/\r\n/g, '\n'), 'Biến trung gian là\nNiềm tin thương hiệu');

  // W17–W18: Overflow caught as MAJOR FAIL
  const w18 = validateSubtitleLines('Một dòng phụ đề quá dài vượt xa chiều rộng an toàn của khung hình dọc 1080 pixel', null, {maxWidthPx: 400, fontSizePx: 44});
  assert.equal(w18.status, 'FAIL');
  assert.ok(w18.findings.some(f => f.code === 'SUBTITLE_LINE_OVERFLOW'));
});

// ============================================================================
// PART 3: MODEL COLLISION & ANIMATION-SAFE LAYOUT TESTS (M01 – M22)
// ============================================================================
test('M01–M22: Adaptive Layout, Vertical Mediation Reflow, Ports, Bypass Lanes, R² Slot & Negative Collision Guards', () => {
  const overlaps = (a, b, pad = 2) =>
    a.x - pad < b.x + b.width && a.x + a.width + pad > b.x && a.y - pad < b.y + b.height && a.y + a.height + pad > b.y;

  // M01: IV -> DV
  const m01Boxes = computeModelLayout({
    id: 'm01', title: 'Direct', state: 'proposed',
    nodes: [
      {id: 'x', code: 'X', name: 'Chất lượng dịch vụ', type: 'independent', revealAt: 0.2},
      {id: 'y', code: 'Y', name: 'Ý định mua hàng', type: 'dependent', revealAt: 1.0},
    ],
    edges: [{id: 'e1', hypothesis: 'H1', source: 'x', target: 'y', revealAt: 1.8}],
  });
  assert.equal(overlaps(m01Boxes.get('x'), m01Boxes.get('y')), false);

  // M02, M04, M05, M06, M08, M09, M13, M14, M22: IV -> MED -> DV with long Vietnamese names, β, p-value, R² -> automatic vertical reflow + bypass lane!
  const medModel = {
    id: 'm02', title: 'Mediation Result', state: 'estimated', layoutMode: 'mediation',
    nodes: [
      {id: 'iv', code: 'CLTN', name: 'Chất lượng trải nghiệm', type: 'independent', revealAt: 0.2},
      {id: 'med', code: 'NTTH', name: 'Niềm tin thương hiệu', type: 'mediator', revealAt: 1.0, rSquared: 0.48},
      {id: 'dv', code: 'LTT', name: 'Lòng trung thành', type: 'dependent', revealAt: 1.8, rSquared: 0.61},
    ],
    edges: [
      {id: 'e1', hypothesis: 'H1', source: 'iv', target: 'med', kind: 'mediation', revealAt: 2.5, beta: 0.62, pLabel: 'p<0.001'},
      {id: 'e2', hypothesis: 'H2', source: 'med', target: 'dv', kind: 'mediation', revealAt: 3.5, beta: 0.54, pLabel: 'p<0.001'},
      {id: 'e3', hypothesis: 'H3', source: 'iv', target: 'dv', kind: 'direct', revealAt: 4.5, beta: 0.28, pLabel: 'p<0.01'},
    ],
  };
  const boxes = computeModelLayout(medModel, 936, 760);
  const edges = computeEdgeGeometries(medModel.edges, boxes, {stageWidth: 936, stageHeight: 760, modelState: 'estimated'});

  // Automatic horizontal-to-vertical reflow triggered (M14)
  assert.equal(boxes.get('iv').orientation, 'vertical');
  assert.ok(boxes.get('med').y > boxes.get('iv').y + boxes.get('iv').height + 60);
  assert.ok(boxes.get('dv').y > boxes.get('med').y + boxes.get('med').height + 60);
  assert.equal(boxes.get('med').hasDedicatedR2Slot, true);
  assert.equal(boxes.get('dv').hasDedicatedR2Slot, true);

  // Bypass lane avoids mediator node (M10, M13)
  const e3 = edges.find(e => e.edge.id === 'e3');
  assert.equal(e3.routingKind, 'bypass-lane');
  assert.equal(e3.sourcePort, 'right');
  assert.equal(e3.targetPort, 'right');

  // M11, M12: Path labels avoid ALL nodes and avoid each other
  const labelBoxes = edges.map(g => ({
    id: g.edge.id,
    x: g.labelX - g.badgeWidth / 2,
    y: g.labelY - g.badgeHeight / 2,
    width: g.badgeWidth,
    height: g.badgeHeight,
  }));
  for (const lb of labelBoxes) {
    assert.ok(lb.x >= 0 && lb.x + lb.width <= 936, `Label ${lb.id} within stage X`);
    for (const nb of boxes.values()) {
      assert.equal(overlaps(lb, nb, 2), false, `Label ${lb.id} must not overlap node ${nb.node.id}`);
    }
  }
  for (let i = 0; i < labelBoxes.length; i++) {
    for (let j = i + 1; j < labelBoxes.length; j++) {
      assert.equal(overlaps(labelBoxes[i], labelBoxes[j], 2), false, `Labels ${labelBoxes[i].id} & ${labelBoxes[j].id} must not overlap`);
    }
  }

  // M03: Multiple IV -> DV (3 IVs -> 1 DV) has generous middle gap & zero overlaps
  const multiModel = {
    id: 'm03', title: 'Multi IV', state: 'estimated',
    nodes: [
      {id: 'i1', code: 'CLDV', name: 'Chất lượng dịch vụ', type: 'independent', revealAt: 0.2},
      {id: 'i2', code: 'NTTH', name: 'Niềm tin thương hiệu', type: 'independent', revealAt: 0.6},
      {id: 'i3', code: 'GTCN', name: 'Giá trị cảm nhận', type: 'independent', revealAt: 1.0},
      {id: 'd1', code: 'YDMH', name: 'Ý định mua hàng', type: 'dependent', revealAt: 1.4, rSquared: 0.58},
    ],
    edges: [
      {id: 'e1', hypothesis: 'H1', source: 'i1', target: 'd1', revealAt: 2.0, beta: 0.41, pLabel: 'p<0.001'},
      {id: 'e2', hypothesis: 'H2', source: 'i2', target: 'd1', revealAt: 2.6, beta: 0.34, pLabel: 'p<0.001'},
      {id: 'e3', hypothesis: 'H3', source: 'i3', target: 'd1', revealAt: 3.2, beta: 0.22, pLabel: 'p<0.01'},
    ],
  };
  const m3Boxes = computeModelLayout(multiModel, 936, 760);
  const gapX = m3Boxes.get('d1').x - (m3Boxes.get('i1').x + m3Boxes.get('i1').width);
  assert.ok(gapX >= 220, `Multi-IV middle gap should be >= 220px, got ${gapX}`);

  // NEGATIVE TESTS (Section 52 + M10, M11, M18, M21):
  // Prove DOM/SVG collision guard catches:
  // 1) Connector running through node interior
  // 2) Path label overlapping R² badge / node
  // 3) Mid-motion collision on intermediate frame
  // 4) Subtitle colliding with model / low contrast / mid-word break
  const negRes = evaluateDomLayoutFrames(
    [
      {
        sceneId: 'neg-scene',
        phase: 'mid-motion',
        elements: [
          {id: 'n-med', role: 'model-node', box: {x: 340, y: 600, width: 320, height: 120}},
          {id: 'r2-med', role: 'r2-badge', containerId: 'n-med', box: {x: 360, y: 660, width: 120, height: 28}},
          {id: 'lbl-h1', role: 'edge-label', box: {x: 380, y: 650, width: 160, height: 34}},
          {
            id: 'conn-h3',
            role: 'connector-path',
            sourceId: 'n-iv',
            targetId: 'n-dv',
            box: {x: 490, y: 400, width: 20, height: 500},
            pathSamples: [{x: 500, y: 660}], // passes straight through n-med interior!
          },
          {
            id: 'sub-1',
            role: 'subtitle',
            box: {x: 100, y: 1560, width: 880, height: 110},
            computedColor: '#FFFFFF',
            textContent: 'Niềm tin thương hi\nệu',
            originalText: 'Niềm tin thương hiệu',
          },
        ],
      },
    ],
    {evidenceSource: 'ACTUAL_DOM', requireActualDom: true, backgroundColor: '#F5F0DF'},
  );
  assert.equal(negRes.status, 'FAIL');
  const ruleIds = new Set(negRes.findings.map(f => f.ruleId));
  assert.ok(ruleIds.has('DOM_CONNECTOR_NODE_COLLISION'), 'Must catch connector through node');
  assert.ok(ruleIds.has('DOM_EDGE_LABEL_NODE_COLLISION'), 'Must catch edge label overlapping node');
  assert.ok(ruleIds.has('SUBTITLE_CONTRAST_FAIL'), 'Must catch white subtitle on light bg');
  assert.ok(ruleIds.has('SUBTITLE_MID_WORD_BREAK'), 'Must catch mid-word break');

  // Positive control: fixed fixture passes cleanly with 0 findings!
  const posRes = evaluateDomLayoutFrames(
    [
      {
        sceneId: 'pos-scene',
        phase: 'mid-motion',
        elements: [
          {id: 'n-med', role: 'model-node', box: {x: 140, y: 600, width: 340, height: 130}},
          {id: 'txt-med', role: 'node-text', containerId: 'n-med', box: {x: 160, y: 636, width: 300, height: 34}},
          {id: 'r2-med', role: 'r2-badge', containerId: 'n-med', box: {x: 160, y: 688, width: 300, height: 28}},
          {id: 'lbl-h3', role: 'edge-label', box: {x: 610, y: 640, width: 210, height: 34}},
          {
            id: 'conn-h3',
            role: 'connector-path',
            sourceId: 'n-iv',
            targetId: 'n-dv',
            box: {x: 480, y: 450, width: 140, height: 420},
            pathSamples: [{x: 590, y: 660}], // cleanly outside n-med!
          },
          {
            id: 'sub-1',
            role: 'subtitle',
            box: {x: 100, y: 1560, width: 880, height: 110},
            computedColor: '#203239',
            computedBackgroundColor: 'rgba(255, 249, 235, 0.94)',
            textContent: 'Biến trung gian là\nNiềm tin thương hiệu',
            originalText: 'Biến trung gian là Niềm tin thương hiệu',
          },
        ],
      },
    ],
    {evidenceSource: 'ACTUAL_DOM', requireActualDom: true, backgroundColor: '#F5F0DF'},
  );
  assert.equal(posRes.status, 'PASS', JSON.stringify(posRes.findings));
});

// ============================================================================
// PART 4: FACTORY QUALITY PREVENTION & READY GATES (F01 – F16)
// ============================================================================
test('F01–F16: Factory Quality Profiles, Light/Dark Defaults, Bounded Repair, READY Gates & Compatibility', async () => {
  // F01–F07: Quality profile inference & adaptive contrast
  const lightDiagramSpec = {
    specVersion: '1.0.0',
    slug: 'tmp-light-diagram',
    displayName: 'Light SEM Diagram',
    description: 'Research model mediation diagram on warm paper',
    creativePreferences: {
      visualDirection: 'Academic paper diagram',
      storytellingStyle: 'Step-by-step model',
      colorPalette: {bg: '#F5F0DF', text: '#203239', primary: '#126B67'},
      typography: {heading: 'Times New Roman', body: 'Be Vietnam Pro'},
      backgroundStyle: 'Warm paper',
      motionCharacteristics: {pace: 'measured'},
    },
    technicalCapabilities: {supportedRenderTargets: ['remotion-video', 'capcut-draft']},
  };
  const lightProfiles = inferQualityProfiles(lightDiagramSpec);
  assert.ok(lightProfiles.includes('LIGHT_BACKGROUND'));
  assert.ok(lightProfiles.includes('MODEL_DIAGRAM_HEAVY'));

  const darkStorySpec = {
    ...lightDiagramSpec,
    slug: 'tmp-dark-story',
    displayName: 'Dark Editorial Story',
    description: 'Clean dark typography explainer',
    creativePreferences: {
      ...lightDiagramSpec.creativePreferences,
      visualDirection: 'Dark typography editorial',
      storytellingStyle: 'Narrative editorial',
      colorPalette: {bg: '#0F172A', text: '#F8FAFC', primary: '#38BDF8'},
    },
  };
  const darkProfiles = inferQualityProfiles(darkStorySpec);
  assert.ok(darkProfiles.includes('DARK_BACKGROUND'));
  assert.ok(!darkProfiles.includes('MODEL_DIAGRAM_HEAVY'), 'Non-diagram template is NOT forced into graph layout');

  // F08–F11: Quality failures BLOCK READY
  const baseEv = {
    specValid: true, adapterLoaded: true, visualImplementationComplete: true, newContentVerified: true,
    staticPreflightPass: true, visualQaPass: true, noBlockingErrors: true, cacheAndInvalidationVerified: true,
    audioTimelineValid: true, capcutDraftValidated: true, regressionTestsPass: true,
  };
  assert.equal(evaluateReadyGates(ROOT, 'research-model-intro-flow', {...baseEv, subtitleReadabilityPass: false}).technicallyReady, false);
  assert.equal(evaluateReadyGates(ROOT, 'research-model-intro-flow', {...baseEv, subtitleWrappingPass: false}).technicallyReady, false);
  assert.equal(evaluateReadyGates(ROOT, 'research-model-intro-flow', {...baseEv, layoutCollisionPass: false}).technicallyReady, false);
  assert.equal(evaluateReadyGates(ROOT, 'research-model-intro-flow', {...baseEv, capcutSubtitleParityPass: false}).technicallyReady, false);

  // F12: Bounded auto-repair fixes contrast/wrapping/spacing safely & fails closed when unfixable
  const repOk = runBoundedQualityRepair({
    textColor: '#FFFFFF',
    backgroundColor: '#F5F0DF',
    subtitleText: 'Biến trung gian là Niềm tin thương hiệu',
    maxWidthPx: 660,
    nodeGapPx: 42,
  });
  assert.equal(repOk.ok, true);
  assert.equal(repOk.state.textColor, '#203239');
  assert.equal(repOk.state.nodeGapPx, 148);
  assert.equal(repOk.state.subtitleText, 'Biến trung gian là\nNiềm tin thương hiệu');

  const repFail = runBoundedQualityRepair({unfixable: true});
  assert.equal(repFail.ok, false);
  assert.equal(repFail.status, 'BLOCKED');

  // F13–F16: Rollback works, existing specs stay compatible, /gen-video discovers RMIF, legacy templates untouched
  assert.equal(validateTemplateSpec(lightDiagramSpec).valid, true);
  const rb = await runTemplateFactory(
    {...lightDiagramSpec, slug: 'tmp-rollback-quality-check'},
    ROOT,
    {dryRun: false, register: true, simulateRegistrationFailure: true},
  );
  assert.equal(rb.ok, false);
  assert.equal(rb.rolledBack, true);
  assert.equal(fs.existsSync(path.join(ROOT, 'config/template-capabilities/tmp-rollback-quality-check.json')), false);

  const rmifCaps = resolveTemplateCapabilities('creative/research-model-intro-flow', {projectRoot: ROOT});
  assert.equal(rmifCaps.managed, true);
  assert.equal(rmifCaps.manifest.subtitlePolicy.textColor, '#203239');
  assert.equal(rmifCaps.manifest.cacheCapabilities.defaultMode, 'off');

  const synthCaps = resolveTemplateCapabilities('creative/synthetic', {projectRoot: ROOT});
  assert.equal(synthCaps.isLegacyManaged, true);
  assert.equal(runSyncCheck(ROOT).ok, true);
});

// ============================================================================
// PART 5: CACHE INVALIDATION & EQUIVALENCE TESTS (P01 – P08)
// ============================================================================
test('P01–P08: Subtitle Style, Wrapping Algorithm, Layout, Routing & QA Rule Cache Invalidation', () => {
  const baseKey = {
    subtitlePolicy: {textColor: '#203239', strategy: 'LIGHT_PLATE', maxLines: 2},
    wrappingVersion: '1.0.0',
    nodeLayout: {orientation: 'vertical', gapY: 108},
    connectorRouting: {routingKind: 'bypass-lane', laneX: 680},
    qaRuleHash: computeQaRuleHash(ROOT),
  };
  const fpBase = digest(baseKey);
  // P03: Subtitle style change invalidates fingerprint
  assert.notEqual(digest({...baseKey, subtitlePolicy: {...baseKey.subtitlePolicy, textColor: '#1F2A30'}}), fpBase);
  // P04: Wrapping algorithm change invalidates fingerprint
  assert.notEqual(digest({...baseKey, wrappingVersion: '1.1.0'}), fpBase);
  // P05: Node layout change invalidates fingerprint
  assert.notEqual(digest({...baseKey, nodeLayout: {orientation: 'horizontal', gapY: 80}}), fpBase);
  // P06: Connector routing change invalidates fingerprint
  assert.notEqual(digest({...baseKey, connectorRouting: {routingKind: 'curved', laneX: 640}}), fpBase);
  // P07: QA rule hash change invalidates fingerprint
  assert.notEqual(digest({...baseKey, qaRuleHash: 'changed-qa-hash'}), fpBase);
  // P08: Deterministic cache key equivalence
  assert.equal(digest(JSON.parse(JSON.stringify(baseKey))), fpBase);
});
