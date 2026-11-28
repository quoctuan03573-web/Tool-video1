import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  auditCanonicalTimelineAndAudioPolicy,
  runProductionQualityGates,
} from './production-quality-gates.mjs';
import {
  loadKnowledgeBrief,
  detectKnowledgeContradictions,
} from './engineering-knowledge.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('PS01: rejects legacy audioMode="sfx" and pencil-stroke cues unconditionally', () => {
  const res = auditCanonicalTimelineAndAudioPolicy({
    sourceCode: `const plan = { audioDesign: { mode: 'sfx', cues: [{ sound: 'pencil-stroke', gain: 0.12 }] } };`,
    audioMode: 'sfx',
    hasNarration: true,
    orchestrationMode: 'continuous-canvas',
  });
  assert.equal(res.audioPassed, false);
  assert.equal(res.audioStatus, 'FAIL');
  assert.ok(res.audioFindings.some(f => f.code === 'SFX_AND_BGM_MODE_REMOVED'));
  assert.ok(res.audioFindings.some(f => f.code === 'UNAUTHORIZED_SFX_IN_NARRATION_ONLY_JOB'));
});

test('PS02: rejects Story.tsx playing narration-with-sfx.wav, pencil-cues.wav, or whoosh.wav', () => {
  for (const badAudio of ['narration-with-sfx.wav', 'pencil-cues.wav', 'whoosh.wav', 'tech-ping.wav', 'cursor-click.wav']) {
    const res = auditCanonicalTimelineAndAudioPolicy({
      sourceCode: `export const Story = () => <Audio src={staticFile('${badAudio}')} />;`,
      audioMode: 'voice-only',
      hasNarration: true,
      orchestrationMode: 'continuous-canvas',
    });
    assert.equal(res.audioPassed, false, `Expected FAIL for ${badAudio}`);
    assert.ok(res.audioFindings.some(f => f.code === 'UNAUTHORIZED_SFX_IN_NARRATION_ONLY_JOB'));
  }
});

test('PS03: rejects ffmpeg amix / SFX_CUES / mixed-audio.wav in source', () => {
  const res = auditCanonicalTimelineAndAudioPolicy({
    sourceCode: `const cmd = 'ffmpeg -i voice.mp3 -i pencil.wav -filter_complex amix=inputs=2 mixed-audio.wav';`,
    audioMode: 'voice-only',
    hasNarration: true,
    orchestrationMode: 'continuous-canvas',
  });
  assert.equal(res.audioPassed, false);
  assert.ok(res.audioFindings.some(f => f.code === 'UNAUTHORIZED_SFX_IN_NARRATION_ONLY_JOB'));
});

test('PS04: all 14 system-owned SFX and BGM assets in public/assets/ are permanently deleted', () => {
  const dirs = [
    path.join(ROOT, 'public/assets/creative/sfx'),
    path.join(ROOT, 'public/assets/human-insight/music'),
    path.join(ROOT, 'public/assets/news/music'),
  ];
  const remaining = [];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) {
      if (/\.(wav|mp3|ogg|aac|m4a|flac)$/i.test(f)) remaining.push(path.join(d, f));
    }
  }
  assert.deepEqual(remaining, [], `Unexpected remaining SFX/BGM files: ${remaining.join(', ')}`);
});

test('PS05: illustrated-paper-clean TransitionAudio.tsx is permanently narration-only (returns null, blocks cues)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/templates/creative/illustrated-paper-clean/TransitionAudio.tsx'), 'utf8');
  assert.match(src, /SFX_AND_BGM_PERMANENTLY_REMOVED/);
  assert.match(src, /return null;/);
  assert.doesNotMatch(src, /<Audio\b/);
});

test('PS06: scripts/video.mjs permanently enforces narration-only (mainOnly=true, rejects sfx/music)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/video.mjs'), 'utf8');
  assert.match(src, /SFX_AND_BGM_PERMANENTLY_REMOVED/);
  assert.match(src, /const mainOnly = true;/);
  assert.match(src, /muted:\s*mainOnly/);
});

test('PS07: end-to-end production quality gate blocks legacy sfx videoDir and passes clean voice-only videoDir', () => {
  const tmpBad = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-bad-'));
  const tmpGood = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-good-'));
  try {
    fs.mkdirSync(path.join(tmpBad, 'src'), {recursive: true});
    fs.writeFileSync(path.join(tmpBad, 'audio.txt'), 'sfx\n');
    fs.writeFileSync(path.join(tmpBad, 'src/Story.tsx'), `export const Story = () => <Audio src={staticFile('narration-with-sfx.wav')} />;`);
    const badRes = runProductionQualityGates({
      projectRoot: ROOT,
      videoDir: tmpBad,
      slug: 'legacy-sfx-fixture',
      templateId: 'creative/synthetic',
      explicitMode: 'continuous-canvas',
      titles: [{text: 'Mô hình trung gian', kind: 'opening', choreographed: true}],
    });
    assert.equal(badRes.ok, false);
    assert.equal(badRes.status, 'FAIL');
    assert.equal(badRes.trace.gates.find(g => g.id === 'audio-policy-qa')?.status, 'FAIL');

    fs.mkdirSync(path.join(tmpGood, 'src'), {recursive: true});
    fs.writeFileSync(path.join(tmpGood, 'audio.txt'), 'voice-only\n');
    fs.writeFileSync(path.join(tmpGood, 'src/Video.tsx'), `export const Video = () => <Audio src={staticFile('voice.mp3')} />;`);
    const goodRes = runProductionQualityGates({
      projectRoot: ROOT,
      videoDir: tmpGood,
      slug: 'clean-narration-fixture',
      templateId: 'creative/synthetic',
      explicitMode: 'continuous-canvas',
      titles: [{text: 'Mô hình trung gian', kind: 'opening', choreographed: true}],
    });
    assert.equal(goodRes.trace.gates.find(g => g.id === 'audio-policy-qa')?.status, 'PASS');
  } finally {
    fs.rmSync(tmpBad, {recursive: true, force: true});
    fs.rmSync(tmpGood, {recursive: true, force: true});
  }
});

test('PS08: engineering knowledge records permanent SFX removal with zero contradictions and <14KB brief', () => {
  assert.equal(detectKnowledgeContradictions(ROOT).ok, true);
  const brief = loadKnowledgeBrief({projectRoot: ROOT, templateId: 'creative/synthetic', mode: 'continuous-canvas'});
  assert.ok(brief.contextBytes < 14000, `Expected <14000 bytes, got ${brief.contextBytes}`);
  assert.ok(brief.relevantIssueCount >= 50);
});

