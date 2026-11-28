import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  auditActiveMotionAndSlideshow,
  resolveVideoSourceGraph,
  runProductionQualityGates,
} from './production-quality-gates.mjs';
import {
  loadKnowledgeBrief,
  getTemplateFactoryInheritedGates,
} from './engineering-knowledge.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('AM01: detects full-plate opacity crossfade overlap anti-pattern', () => {
  const bad = `
    export function Diagnostic({enter, phases, idx, phase, time}: any) {
      return <svg>{idx>0&&enter<1&&<g opacity={1-enter}><Plate phase={phases[idx-1]} index={idx-1} time={time}/></g>}<g opacity={enter}><Plate phase={phase} index={idx} time={time}/></g></svg>;
    }
  `;
  const res = auditActiveMotionAndSlideshow(bad);
  assert.equal(res.passed, false);
  assert.equal(res.status, 'FAIL');
  assert.ok(res.findings.some(f => f.code === 'FULL_PLATE_CROSSFADE_OVERLAP_RISK'));
});

test('AM02: detects universal 0.33s (* 3) reveal compression anti-pattern', () => {
  const bad = `const p=(j:number)=>clamp((time-phase.times[j])*3);`;
  const res = auditActiveMotionAndSlideshow(bad);
  assert.equal(res.passed, false);
  assert.ok(res.findings.some(f => f.code === 'OVERLY_COMPRESSED_UNIVERSAL_REVEAL'));
});

test('AM03: detects abrupt 1-frame coordinate teleport on persistent point group', () => {
  const bad = `if(step===2){x=200+(j%3)*235+Math.cos(j)*45;y=380+Math.sin(j)*85}`;
  const res = auditActiveMotionAndSlideshow(bad);
  assert.equal(res.passed, false);
  assert.ok(res.findings.some(f => f.code === 'ABRUPT_COORDINATE_TELEPORT'));
});

test('AM04: resolves full src/*.tsx graph including Story.tsx & Graphics.tsx and produces distinct digests', () => {
  const v1 = path.join(ROOT, 'videos/2026-11-25-du-lieu-sach-spss-van-fail-active');
  const v2 = path.join(ROOT, 'videos/2026-11-25-spss-hay-smartpls-active');
  const g1 = resolveVideoSourceGraph(v1);
  const g2 = resolveVideoSourceGraph(v2);
  assert.ok(g1.files.some(f => f.rel === 'src/Story.tsx'));
  assert.ok(g1.files.some(f => f.rel === 'src/Graphics.tsx'));
  assert.ok(g2.files.some(f => f.rel === 'src/Story.tsx'));
  assert.notEqual(g1.contentDigest, g2.contentDigest);

  const r1 = runProductionQualityGates({
    projectRoot: ROOT,
    videoDir: v1,
    slug: '2026-11-25-du-lieu-sach-spss-van-fail-active',
    templateId: 'creative/synthetic',
    explicitMode: 'continuous-canvas',
  });
  const r2 = runProductionQualityGates({
    projectRoot: ROOT,
    videoDir: v2,
    slug: '2026-11-25-spss-hay-smartpls-active',
    templateId: 'creative/synthetic',
    explicitMode: 'continuous-canvas',
  });
  assert.equal(r1.status, 'PASS');
  assert.equal(r2.status, 'PASS');
  assert.notEqual(r1.trace.inputDigest, r2.trace.inputDigest);
  assert.equal(r1.trace.gates.find(g => g.id === 'active-motion-qa')?.status, 'PASS');
  assert.equal(r2.trace.gates.find(g => g.id === 'active-motion-qa')?.status, 'PASS');
  assert.ok((r1.trace.gates.find(g => g.id === 'title-qa')?.checkedTitles ?? 0) >= 9);
  assert.ok((r2.trace.gates.find(g => g.id === 'title-qa')?.checkedTitles ?? 0) >= 11);
});

test('AM05: fails closed with PARTIAL (readyBlocked=true) when videoDir lacks source files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'active-motion-partial-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'audio.txt'), 'voice-only\n');
    const res = runProductionQualityGates({
      projectRoot: ROOT,
      videoDir: tmpDir,
      slug: 'empty-video-dir',
      templateId: 'creative/synthetic',
      explicitMode: 'continuous-canvas',
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 'PARTIAL');
    assert.equal(res.trace.readyBlocked, true);
    assert.ok(res.trace.missingMandatoryCoverage.length >= 2);
  } finally {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});

test('AM06: scaled Sheet component guards micro-header text when scale < 0.6', () => {
  const graphicsPath = path.join(ROOT, 'videos/2026-11-25-du-lieu-sach-spss-van-fail-active/src/Graphics.tsx');
  const src = fs.readFileSync(graphicsPath, 'utf8');
  assert.match(src, /const showHeaderText = scale >= 0\.6/);
  assert.match(src, /\{showHeaderText && \(/);
});

test('AM07: compacted engineering knowledge brief stays under 14KB and sets high-activity motion direction', () => {
  const synth = loadKnowledgeBrief({projectRoot: ROOT, templateId: 'creative/synthetic', mode: 'continuous-canvas'});
  const chart = loadKnowledgeBrief({projectRoot: ROOT, templateId: 'creative/template-chart', mode: 'continuous-canvas'});
  assert.ok(synth.contextBytes < 14000, `Expected < 14000 bytes, got ${synth.contextBytes}`);
  assert.ok(chart.contextBytes < 14000, `Expected < 14000 bytes, got ${chart.contextBytes}`);
  assert.equal(synth.motionDirection, 'high-activity-action-driven-motion-graphics');
  assert.equal(chart.motionDirection, 'high-activity-action-driven-motion-graphics');
  assert.ok(synth.relevantIssueCount >= 40);
});

test('AM08: template factory inherits active-motion-qa for all new templates', () => {
  const res = getTemplateFactoryInheritedGates({visualOrchestration: {mode: 'continuous-canvas'}});
  const ids = (res.inheritedGates ?? []).map(g => (typeof g === 'string' ? g : g.id));
  assert.ok(ids.includes('active-motion-qa'));
  assert.ok(ids.includes('audio-policy-qa'));
  assert.ok(ids.includes('canonical-timeline-qa'));
});
