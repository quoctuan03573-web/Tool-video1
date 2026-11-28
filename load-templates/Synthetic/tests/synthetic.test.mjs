import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {
  resolveSemanticObjectKind,
  suggestObjectsForNarration,
  searchSemanticAssets,
  CANONICAL_OBJECT_KINDS,
} from '../src/templates/creative/synthetic/semanticAssets.mjs';
import {
  buildSvgFromSpec,
  parseSafeSvgNodes,
  validateSvgAsset,
} from '../src/templates/creative/synthetic/assetGenerator.mjs';
import {auditCustomComponentSource} from '../src/templates/creative/synthetic/componentSafety.mjs';
import {generateCreativeDirectorBrief} from '../src/templates/creative/synthetic/storyboardPlanner.mjs';
import {resolvePlan, validatePlan} from '../src/templates/creative/synthetic/timing.mjs';
import {auditAntiFakeMotion, auditAssetCoverage, auditStory} from '../src/templates/creative/synthetic/director.mjs';
import {measureRhythm, assertRhythm} from '../src/templates/creative/synthetic/rhythm.mjs';
import {segmentSubtitles} from '../src/templates/creative/synthetic/subtitles.mjs';
import {applyDeterministicRepairPass} from '../src/templates/creative/synthetic/repairEngine.mjs';
import {interpolateSvgPath, OBJECT_SILHOUETTES} from '../src/templates/creative/synthetic/morphGeometry.ts';
import {assertSyntheticSelection} from '../../../scripts/synthetic-transcribe.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(dir, '..');
const examplesDir = path.join(pkgRoot, 'docs/templates/creative/synthetic-examples');

// 1. Semantic object resolution & strict missing-asset detection tests (§40)
assert.ok(CANONICAL_OBJECT_KINDS.length >= 28, 'Expected at least 28 concrete objects');
assert.equal(resolveSemanticObjectKind('ly trà sữa trân châu'), 'milk-tea');
assert.equal(resolveSemanticObjectKind('giỏ hàng mua sắm'), 'shopping-cart');
assert.equal(resolveSemanticObjectKind('máy quét dữ liệu lỗi'), 'scanner');
assert.equal(resolveSemanticObjectKind('khách hàng đang chọn sản phẩm'), 'customer');
assert.equal(resolveSemanticObjectKind('kính lúp phát hiện ngoại lai'), 'magnifier');
const suggested = suggestObjectsForNarration('Khách hàng mua ly trà sữa tại cửa hàng và bỏ vào giỏ hàng');
assert.ok(suggested.includes('customer') && suggested.includes('milk-tea') && suggested.includes('shopping-cart'));

// Novel entities NOT in the 30 built-in catalog MUST return missing=true (never default to document/laptop!)
const missingRo = searchSemanticAssets('màng lọc RO', {context: 'Hệ thống máy lọc nước RO gia đình'});
assert.equal(missingRo.matched, false);
assert.equal(missingRo.missing, true);
assert.equal(missingRo.bestMatch, null);
assert.equal(missingRo.creationSpec?.suggestedId, 'ro-membrane');

const missingSolar = searchSemanticAssets('tấm pin mặt trời', {context: 'Hệ thống điện mặt trời hòa lưới'});
assert.equal(missingSolar.missing, true);
assert.equal(missingSolar.creationSpec?.suggestedId, 'solar-panel');

// Multi-object situational match
const situation = searchSemanticAssets('Người mua hàng đang lựa chọn sản phẩm tại cửa hàng');
assert.ok(situation.suggestedComposition.includes('customer') && situation.suggestedComposition.includes('store'));

// 2. Dynamic SVG Asset Generator & Safety Validation tests (§9.1, §9.6)
const builtRo = buildSvgFromSpec({
  id: 'unit-ro-membrane',
  name: 'Màng lọc RO',
  layers: [
    {part: 'body', shapes: [{tag: 'rect', x: 40, y: 30, width: 100, height: 120, rx: 12, fill: 'blue', stroke: 'ink'}]},
    {part: 'pulse', motion: 'pulse', shapes: [{tag: 'circle', cx: 90, cy: 90, r: 24, fill: 'teal', stroke: 'ink'}]},
  ],
});
assert.ok(builtRo.svg.includes('<svg') && builtRo.nodes.length === 2);
assert.deepEqual(builtRo.parts, ['body', 'pulse']);
assert.equal(parseSafeSvgNodes(builtRo.svg).viewBox[2], 180);

// Reject malicious / white-box / external SVG payloads
assert.equal(validateSvgAsset('<svg viewBox="0 0 180 180"><script>alert(1)</script></svg>').valid, false);
assert.equal(
  validateSvgAsset('<svg viewBox="0 0 180 180"><rect x="0" y="0" width="180" height="180" fill="#ffffff" /></svg>').valid,
  false,
);
assert.equal(
  validateSvgAsset('<svg viewBox="0 0 180 180"><path d="M0 0 L10 10" onclick="evil()" /></svg>').valid,
  false,
);

// Registered asset becomes searchable with score 1.0
const foundRegistered = searchSemanticAssets('tấm pin mặt trời', {
  registryAssets: [
    {
      id: 'solar-panel',
      name: 'Tấm pin mặt trời',
      description: 'Tấm pin quang điện',
      kind: 'svg',
      tags: ['solar panel', 'tam pin mat troi'],
      semanticRoles: ['source'],
    },
  ],
});
assert.equal(foundRegistered.matched, true);
assert.equal(foundRegistered.bestMatch?.source, 'registry');
assert.equal(foundRegistered.bestMatch?.id, 'solar-panel');

// 3. Component Safety Sandbox tests (§36)
const cleanComponent = auditCustomComponentSource(
  `import React from 'react';
   import {VisualObject} from '../../../../src/templates/creative/synthetic';
   export const customVisuals = { Demo: () => <VisualObject id="a" box={{x:0,y:0,width:10,height:10}} /> };`,
  'clean.tsx',
);
assert.equal(cleanComponent.safe, true, JSON.stringify(cleanComponent.issues));

const unsafeComponent = auditCustomComponentSource(
  `import fs from 'node:fs';
   export const customVisuals = { Bad: () => { const t = Date.now() + Math.random(); fetch('https://x'); return null; } };`,
  'unsafe.tsx',
);
assert.equal(unsafeComponent.safe, false);
assert.ok(unsafeComponent.issues.some(i => i.includes('FORBIDDEN_IMPORT')));
assert.ok(unsafeComponent.issues.some(i => i.includes('Date.now()')));
assert.ok(unsafeComponent.issues.some(i => i.includes('Math.random()')));
assert.ok(unsafeComponent.issues.some(i => i.includes('fetch()')));

// 4. Geometric SVG Path Morphing tests (§11.2, §20.1)
const midPath = interpolateSvgPath(OBJECT_SILHOUETTES.droplet, OBJECT_SILHOUETTES.shield, 0.5, 32);
assert.ok(midPath.startsWith('M ') && midPath.endsWith(' Z'));
assert.notEqual(midPath, OBJECT_SILHOUETTES.droplet);

// 5. AI Creative Director 2.0 & Anti-Fake Motion Audit tests (§8, §16)
const brief = generateCreativeDirectorBrief(
  [
    {id: 'b1', text: 'Nước thô qua bơm tăng áp đi vào màng lọc RO siêu mịn.'},
    {id: 'b2', text: 'Sau màng lọc RO, tỉ lệ sạch đạt 99.4 phần trăm.'},
  ],
  {segments: [{start: 0, end: 5}, {start: 5, end: 10}], captions: []},
  [{id: 'purity', label: 'Độ sạch', value: 99.4}],
  [],
);
assert.equal(brief.summary.totalBlocks, 2);
assert.ok(brief.missingAssets.some(m => m.suggestedId === 'ro-membrane'));
assert.ok(brief.missingAssets.some(m => m.suggestedId === 'pressure-pump'));

const fakeIssues = auditAntiFakeMotion({
  id: 'fake-scene',
  visuals: [
    {
      id: 'v1',
      items: [
        {
          id: 'idle-pulse',
          keyframes: [
            {at: 0.5, scale: 1.03},
            {at: 1.0, scale: 0.98},
            {at: 1.5, scale: 1.03},
            {at: 2.0, scale: 0.99},
          ],
        },
      ],
    },
  ],
});
assert.equal(fakeIssues.length, 1);
assert.equal(fakeIssues[0].code, 'FAKE_MOTION_LOOP');

// 6. Auto-Repair Determinism & Fact-Immutability test (§32)
const brokenPlan = {
  schemaVersion: 2,
  facts: [{id: 'alpha', label: 'Alpha', value: 0.86, kind: 'synthetic', source: 'sim'}],
  scenes: [
    {
      id: 's1',
      transition: {kind: 'iris-reveal', duration: 0.65},
      visuals: [{id: 'v1', type: 'scene-story', items: [{id: 'it1', x: 100, y: 100}, {id: 'it2', x: 100, y: 100}]}],
    },
  ],
};
const {repairedPlan, actions} = applyDeterministicRepairPass(brokenPlan, [
  {scene: 's1', kind: 'SCENE_TRANSITION_FAILURE'},
  {scene: 's1', kind: 'object-overlap'},
]);
assert.equal(repairedPlan.scenes[0].transition.kind, 'paper-slide');
assert.equal(repairedPlan.scenes[0].visuals[0].items[0].x, undefined);
assert.deepEqual(repairedPlan.facts, brokenPlan.facts);
assert.ok(actions.length >= 2);

// 7. Smart flexible subtitle segmentation test
const words = [
  {word: 'Kiểm', start: 0.0, end: 0.25},
  {word: 'tra', start: 0.25, end: 0.45},
  {word: 'độ', start: 0.45, end: 0.65},
  {word: 'tin', start: 0.65, end: 0.85},
  {word: 'cậy', start: 0.85, end: 1.05},
  {word: 'trước', start: 1.05, end: 1.25},
  {word: 'khi', start: 1.25, end: 1.45},
  {word: 'chạy', start: 1.45, end: 1.7},
  {word: 'EFA.', start: 1.7, end: 2.1},
];
const groups = segmentSubtitles(words, {mode: 'karaoke'});
assert.ok(groups.length >= 2, 'Expected multiple semantic subtitle groups');
const flatWords = groups.flatMap(g => g.words);
assert.equal(flatWords.find(w => w.word === 'độ')?.color, 'teal');
assert.equal(flatWords.find(w => w.word === 'EFA.')?.color, 'amber');

// 8. Validate ALL 13 benchmark plans (7 Synthetic 2.0 plans + 6 Synthetic 1.0 plans)
const testFiles = [
  'test-1-spss.json',
  'test-2-marketing.json',
  'test-3-education.json',
  'test-4-device.json',
  'test-5-process.json',
  'test-6-abstract.json',
  'test-7-brand-new-story.json',
  'test-a-spss.json',
  'test-b-buying-behavior.json',
  'test-c-learning-process.json',
  'test-d-growth-comparison.json',
  'test-e-abstract-concept.json',
  'test-f-brand-new-story.json',
];
for (const file of testFiles) {
  const fullPath = path.join(examplesDir, file);
  const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const assetsFile = fullPath.replace(/\.json$/i, '.assets.json');
  const companionRegistry = fs.existsSync(assetsFile)
    ? JSON.parse(fs.readFileSync(assetsFile, 'utf8')).assets.map(a => ({...a, kind: 'svg'}))
    : [];

  // Assert Test 4 & Test 7 explicitly FAIL asset audit WITHOUT their generated assets
  if (file === 'test-4-device.json' || file === 'test-7-brand-new-story.json') {
    const missingCheck = auditAssetCoverage(raw, []);
    assert.ok(missingCheck.length >= 3, `${file} must require dynamic generated SVG assets`);
  }

  const resolved = resolvePlan(raw, {});
  assert.equal(validatePlan(resolved), true, `${file} should pass validatePlan`);
  const story = auditStory(resolved, {registryAssets: companionRegistry});
  assert.equal(story.status, 'passed', `${file} should pass auditStory: ${JSON.stringify(story.issues)}`);
  assert.equal(story.issues.filter(i => i.severity === 'error').length, 0);
  const rhythm = measureRhythm(resolved, []);
  assertRhythm(rhythm);
  console.log(
    `PASS: ${file} (${resolved.scenes.length} scenes, transitions=${resolved.scenes.slice(1).map(s => s.transition?.kind).join(',')})`,
  );
}

// 9. Verify assertSyntheticSelection template guard for transcription profile
const tmpSelDir = fs.mkdtempSync(path.join(os.tmpdir(), 'synthetic-sel-'));
try {
  assert.throws(() => assertSyntheticSelection(tmpSelDir), /Missing template\.txt/);
  fs.writeFileSync(path.join(tmpSelDir, 'template.txt'), 'creative/template-chart\n');
  assert.throws(() => assertSyntheticSelection(tmpSelDir), /synthetic-transcribe requires creative\/synthetic/);
  fs.writeFileSync(path.join(tmpSelDir, 'template.txt'), 'creative/synthetic\n');
  assert.equal(assertSyntheticSelection(tmpSelDir), 'creative/synthetic');
  fs.writeFileSync(path.join(tmpSelDir, 'template.txt'), 'Synthetic\n');
  assert.equal(assertSyntheticSelection(tmpSelDir), 'Synthetic');
} finally {
  fs.rmSync(tmpSelDir, {recursive: true, force: true});
}

console.log('ALL SYNTHETIC 2.0 UNIT TESTS PASSED!');
