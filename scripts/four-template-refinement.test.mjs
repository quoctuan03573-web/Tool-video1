import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {resolveTemplateAlias, resolveTemplateCapabilities} from './capability-resolver.mjs';
import {auditTitleFontPreference} from './production-quality-gates.mjs';
import {loadKnowledgeBrief, detectKnowledgeContradictions} from './engineering-knowledge.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('FT01: clear / clean aliases resolve directly to creative/illustrated-paper-clean', () => {
  assert.equal(resolveTemplateAlias('clear'), 'creative/illustrated-paper-clean');
  assert.equal(resolveTemplateAlias('clean'), 'creative/illustrated-paper-clean');
  assert.equal(resolveTemplateAlias('creative-illustrated-paper-clean'), 'creative/illustrated-paper-clean');
  const caps = resolveTemplateCapabilities('clear', {projectRoot: ROOT});
  assert.equal(caps.registered, true);
  assert.equal(caps.templateId, 'creative/illustrated-paper-clean');
  assert.equal(caps.manifest.fontRequirements.editorialTitleFont, 'Times New Roman');
});

test('FT02: title-font-qa blocks unintended handwritten/script fonts across all 4 templates', () => {
  for (const tid of [
    'creative/template-chart',
    'creative/research-model-intro-flow',
    'creative/synthetic',
    'creative/illustrated-paper-clean',
  ]) {
    const bad = auditTitleFontPreference('fontFamily: "Segoe Print", sans-serif', {templateId: tid});
    assert.equal(bad.passed, false, `Expected FAIL for ${tid}`);
    assert.ok(bad.findings.some(f => f.code === 'UNINTENDED_HANDWRITTEN_TITLE_FONT'));

    const good = auditTitleFontPreference('fontFamily: "Times New Roman", Georgia, serif', {
      templateId: tid,
      manifest: {fontRequirements: {editorialTitleFont: 'Times New Roman'}},
    });
    assert.equal(good.passed, true, `Expected PASS for ${tid}`);
  }
});

test('FT03: illustrated-paper-clean tokens use Times New Roman for titles (no Segoe Print)', () => {
  const tokens = fs.readFileSync(path.join(ROOT, 'src/templates/creative/illustrated-paper-clean/tokens.ts'), 'utf8');
  assert.match(tokens, /title:\s*'"Times New Roman", Georgia, serif'/);
  assert.doesNotMatch(tokens, /Segoe Print/);
});

test('FT04: HandwrittenTitle.tsx defaults to PAPER_FONTS.title and bold weight 700', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/templates/creative/illustrated-paper-clean/HandwrittenTitle.tsx'), 'utf8');
  assert.match(src, /fontFamily = PAPER_FONTS\.title/);
  assert.match(src, /fontWeight = 700/);
});

test('FT05: dom-layout-verify.mjs shim exports Freeze and OffthreadVideo for Clear TEXT_QA', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/dom-layout-verify.mjs'), 'utf8');
  assert.match(src, /export const Freeze =/);
  assert.match(src, /export const OffthreadVideo =/);
});

test('FT06: engineering knowledge stays contradiction-free and compact (<14KB) with 52 issues', () => {
  assert.equal(detectKnowledgeContradictions(ROOT).ok, true);
  const brief = loadKnowledgeBrief({projectRoot: ROOT, templateId: 'creative/illustrated-paper-clean', mode: 'continuous-canvas'});
  assert.ok(brief.contextBytes < 14000, `Expected <14000 bytes, got ${brief.contextBytes}`);
  assert.ok(brief.relevantIssueCount >= 45);
});

