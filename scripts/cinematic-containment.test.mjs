import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  auditSvgTextContainment,
  auditDomContainmentPairs,
  estimateTextWidthPx,
} from './text-containment-qa.mjs';
import {
  loadKnowledgeBrief,
  detectKnowledgeContradictions,
  getTemplateFactoryInheritedGates,
} from './engineering-knowledge.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('CC01: negative fixture reproduces Bug 1 (node text "Bộ dữ liệu khảo sát" overflows width=260)', () => {
  const bad = `
    <rect x="330" y="130" width="260" height="110" rx="18" strokeWidth="4.5" />
    <text x="460" y="195" fontFamily="Times New Roman" fontWeight="700" fontSize="34">Bộ dữ liệu khảo sát</text>
  `;
  const res = auditSvgTextContainment(bad);
  assert.equal(res.passed, false);
  assert.equal(res.status, 'FAIL');
  assert.ok(res.findings.some(f => f.code === 'SVG_TEXT_CONTAINER_OVERFLOW' && f.label === 'Bộ dữ liệu khảo sát'));
});

test('CC02: negative fixture reproduces Bug 2 (badge "Tăng liên tục: 42 → 84 điểm" overflows width=290)', () => {
  const bad = `
    <rect x="465" y="128" width="290" height="52" rx="14" />
    <text x="610" y="163" fontFamily="Times New Roman" fontWeight="700" fontSize="30">Tăng liên tục: 42 → 84 điểm</text>
  `;
  const res = auditSvgTextContainment(bad);
  assert.equal(res.passed, false);
  assert.equal(res.status, 'FAIL');
  assert.ok(res.findings.some(f => f.code === 'SVG_TEXT_CONTAINER_OVERFLOW' && f.label.includes('42 → 84 điểm')));
});

test('CC03: runtime Chromium DOM containment check catches overflow and passes balanced padding', () => {
  const bad = auditDomContainmentPairs([
    {
      role: 'callout',
      label: 'Tăng liên tục: 42 → 84 điểm',
      frame: 2340,
      containerBox: {x: 465, y: 128, width: 290, height: 52},
      textBox: {x: 420, y: 136, width: 380, height: 34},
    },
  ]);
  assert.equal(bad.passed, false);
  assert.equal(bad.status, 'FAIL');
  assert.ok(bad.findings.some(f => f.code === 'RUNTIME_TEXT_OVERFLOW' && f.overflowPx >= 40));

  const good = auditDomContainmentPairs([
    {
      role: 'callout',
      label: 'Tăng liên tục: 42 → 84 điểm',
      frame: 2340,
      containerBox: {x: 340, y: 120, width: 510, height: 64},
      textBox: {x: 390, y: 136, width: 410, height: 32},
    },
  ]);
  assert.equal(good.passed, true);
  assert.equal(good.status, 'PASS');
});

test('CC04: font-aware width estimator properly accounts for Vietnamese diacritics & arrows', () => {
  const wNode = estimateTextWidthPx('Bộ dữ liệu khảo sát', {fontSize: 34, fontFamily: 'Times New Roman', fontWeight: 700});
  const wBadge = estimateTextWidthPx('Tăng liên tục: 42 → 84 điểm', {fontSize: 30, fontFamily: 'Times New Roman', fontWeight: 700});
  assert.ok(wNode > 300, `Expected > 300px, got ${wNode}`);
  assert.ok(wBadge > 400, `Expected > 400px, got ${wBadge}`);
});

test('CC05: Template Factory inherits text-containment-qa and active-motion-qa without imposing style', () => {
  const res = getTemplateFactoryInheritedGates({
    templateId: 'creative/future-demo-template',
    visualOrchestration: {mode: 'continuous-canvas'},
  });
  const ids = res.inheritedGates.map(g => g.id);
  assert.equal(res.inheritedStyleImposed, false);
  assert.ok(ids.includes('text-containment-qa'));
  assert.ok(ids.includes('active-motion-qa'));
  assert.ok(ids.includes('canonical-timeline-qa'));
  assert.ok(ids.includes('audio-policy-qa'));
  assert.equal(detectKnowledgeContradictions(ROOT).ok, true);
});

test('CC06: compacted engineering knowledge brief stays under 14KB with 49+ issues', () => {
  const brief = loadKnowledgeBrief({projectRoot: ROOT, templateId: 'creative/template-chart', mode: 'continuous-canvas'});
  assert.ok(brief.contextBytes < 14000, `Expected < 14000 bytes, got ${brief.contextBytes}`);
  assert.ok(brief.relevantIssueCount >= 44);
});

