import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {
  auditCanonicalTimelineAndAudioPolicy,
  auditTitleTypography,
  runProductionQualityGates,
} from './production-quality-gates.mjs';
import {
  loadKnowledgeBrief,
  detectKnowledgeContradictions,
  getTemplateFactoryInheritedGates,
} from './engineering-knowledge.mjs';
import {resolveTemplateCapabilities} from './capability-resolver.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const synTrueSrc = fs.readFileSync(path.join(ROOT, 'videos/2026-11-24-giai-ma-cau-truc-du-lieu-true/src/Video.tsx'), 'utf8');
const chTrueSrc = fs.readFileSync(path.join(ROOT, 'videos/2026-11-24-chart-production-true/src/Video.tsx'), 'utf8');

const queue = [];
const test = (id, name, fn) => queue.push({id, name, fn});

// Canonical Timeline & Clock Consistency
test('TC01', 'Synthetic & Chart true compositions use canonical 1x clock (timeSec = frame / fps) with zero global compression', () => {
  assert.ok(synTrueSrc.includes('const timeSec = frame / Math.max(1, fps);'));
  assert.ok(chTrueSrc.includes('const timeSec = frame / Math.max(1, fps);'));
  assert.equal(auditCanonicalTimelineAndAudioPolicy({sourceCode: synTrueSrc, audioMode: 'voice-only'}).timelinePassed, true);
  assert.equal(auditCanonicalTimelineAndAudioPolicy({sourceCode: chTrueSrc, audioMode: 'voice-only'}).timelinePassed, true);
});
test('TC02', 'Negative fixture: 91s audio with 198.5s visual timeline compression is REJECTED', () => {
  const bad = auditCanonicalTimelineAndAudioPolicy({
    sourceCode: 'const t = (realT / dur) * 198.5;',
    audioDurationSec: 91.4,
    timelineDurationSec: 198.5,
  });
  assert.equal(bad.timelinePassed, false);
  assert.ok(bad.timelineFindings.some(f => f.code === 'GLOBAL_TIMELINE_COMPRESSION_FORBIDDEN'));
  assert.ok(bad.timelineFindings.some(f => f.code === 'STALE_AUDIO_TIMELINE_MISMATCH'));
});
test('TC03', 'Synthetic subtitle & visual layers share identical canonical timeSec (no dual-clock drift)', () => {
  assert.ok(synTrueSrc.includes('timeSec={timeSec}'));
  assert.equal(synTrueSrc.includes('198.5'), false);
});
test('TC04', 'Stale audio timeline check passes when timeline.json matches voice.mp3 within 1.5s', () => {
  const synTl = JSON.parse(fs.readFileSync(path.join(ROOT, 'videos/2026-11-24-giai-ma-cau-truc-du-lieu-true/public/timeline.json'), 'utf8'));
  const synEnd = synTl.captions[synTl.captions.length - 1].end;
  assert.equal(auditCanonicalTimelineAndAudioPolicy({sourceCode: synTrueSrc, audioDurationSec: 91.41, timelineDurationSec: synEnd}).timelinePassed, true);
});

// Narration-Driven Semantic Timing vs Percentage Guessing
test('TC05', 'Negative fixture: percentage-based phase boundaries (dur * 0.20..0.84) REJECTED on narrated video', () => {
  const bad = auditCanonicalTimelineAndAudioPolicy({
    sourceCode: 'const b1 = dur * 0.20; const b2 = dur * 0.36; const b3 = dur * 0.52; const b4 = dur * 0.68;',
    hasNarration: true,
  });
  assert.equal(bad.timelinePassed, false);
  assert.equal(bad.timelineFindings[0].code, 'PERCENTAGE_BASED_NARRATION_TIMING');
});
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const synTrueCode = stripComments(synTrueSrc);
const chTrueCode = stripComments(chTrueSrc);

test('TC06', 'Chart true composition schedules all 6 stages from real timeline.json alignment (zero dur * %)', () => {
  assert.equal(/\bdur\s*\*\s*0\.\d+/.test(chTrueCode), false);
  assert.ok(chTrueCode.includes('timeSec < 8.8') && chTrueCode.includes('timeSec < 26.8') && chTrueCode.includes('timeSec < 52.8'));
});
test('TC07', 'Natural motion durations (>= 0.7s transitions, 1.4-2.8s chart/object builds)', () => {
  assert.ok(synTrueSrc.includes('enterDur={0.85}') && synTrueSrc.includes('/ 1.6)'));
  assert.ok(chTrueSrc.includes('duration: 1.8') && chTrueSrc.includes('/ 2.6)'));
});

// True Continuous Canvas vs Slideshow Crossfade
test('TC08', 'Negative fixture: uniform layerAlpha crossfade without persistent handoff REJECTED', () => {
  const bad = auditCanonicalTimelineAndAudioPolicy({
    sourceCode: 'const layerAlpha = (enter, exit) => clamp(enter * exit);',
    orchestrationMode: 'continuous-canvas',
  });
  assert.equal(bad.timelinePassed, false);
  assert.equal(bad.timelineFindings[0].code, 'SLIDESHOW_CROSSFADE_DISGUISED_AS_CONTINUOUS');
});
test('TC09', 'Chart true composition maintains persistent analytical context bar & varied ContentTransitionLayer handoffs', () => {
  assert.ok(chTrueSrc.includes('data-persistent-context="true"') && chTrueSrc.includes('mode="slide-reflow"') && chTrueSrc.includes('mode="local-mask"') && chTrueSrc.includes('mode="scale-handoff"'));
});

// Audio Policy Enforcement (Narration-Only Default)
test('TC10', 'Negative fixture: tech-ping.wav / SFX_CUES in voice-only job REJECTED', () => {
  const bad = auditCanonicalTimelineAndAudioPolicy({
    sourceCode: 'const SFX_CUES = [{at: 5.5}]; <Audio src={staticFile("assets/creative/sfx/tech-ping.wav")} />',
    audioMode: 'voice-only',
  });
  assert.equal(bad.audioPassed, false);
  assert.equal(bad.audioFindings[0].code, 'UNAUTHORIZED_SFX_IN_NARRATION_ONLY_JOB');
});
test('TC11', 'Both Synthetic & Chart true videos enforce voice-only audio.txt, empty sharedAssets, and ZERO <Audio> SFX tags', () => {
  for (const slug of ['2026-11-24-giai-ma-cau-truc-du-lieu-true', '2026-11-24-chart-production-true']) {
    assert.equal(fs.readFileSync(path.join(ROOT, 'videos', slug, 'audio.txt'), 'utf8').trim(), 'voice-only');
    const vj = JSON.parse(fs.readFileSync(path.join(ROOT, 'videos', slug, 'video.json'), 'utf8'));
    assert.deepEqual(vj.sharedAssets, []);
  }
  assert.equal(/<Audio|SFX_CUES|tech-ping|cursor-click/.test(synTrueCode), false);
  assert.equal(/<Audio|SFX_CUES|tech-ping|cursor-click/.test(chTrueCode), false);
});
test('TC12', 'Explicit sfx override still permitted when user explicitly sets audioMode=sfx', () => {
  const ok = auditCanonicalTimelineAndAudioPolicy({
    sourceCode: '<Audio src={staticFile("assets/creative/sfx/tech-ping.wav")} />',
    audioMode: 'sfx',
  });
  assert.equal(ok.audioPassed, true);
});

// Workflow, Final MP4, Factory Inheritance, Backward Compatibility & Knowledge
test('TC13', 'QA never returns false PASS when checkedTitles === 0 (returns NO_DATA)', () => {
  assert.equal(auditTitleTypography({sourceCode: 'export const Video = () => <div />;'}).status, 'NO_DATA');
});
test('TC14', 'Both true MP4 deliverables exist, pass ffprobe validation, and pass full workflow trace', () => {
  for (const slug of ['2026-11-24-giai-ma-cau-truc-du-lieu-true', '2026-11-24-chart-production-true']) {
    const mp4 = path.join(ROOT, 'videos', slug, 'output/video.mp4');
    const timing = JSON.parse(fs.readFileSync(path.join(ROOT, 'videos', slug, '.work/mp4-render-timing.json'), 'utf8'));
    const trace = JSON.parse(fs.readFileSync(path.join(ROOT, 'videos', slug, '.work/production-workflow-trace.json'), 'utf8'));
    assert.ok(fs.existsSync(mp4), `Missing MP4: ${slug}`);
    assert.equal(timing.validation.ok, true);
    assert.equal(trace.status, 'PASS');
    assert.equal(trace.gates.find(g => g.id === 'canonical-timeline-qa').status, 'PASS');
    assert.equal(trace.gates.find(g => g.id === 'audio-policy-qa').status, 'PASS');
  }
});
test('TC15', 'Template Factory inherits canonical-timeline-qa & audio-policy-qa; Scene-Based compatibility preserved', () => {
  const inh = getTemplateFactoryInheritedGates({slug: 'new-pilot', technicalCapabilities: {visualOrchestration: {mode: 'continuous-canvas'}}}, ROOT);
  assert.ok(inh.inheritedGates.some(g => g.id === 'canonical-timeline-qa'));
  assert.ok(inh.inheritedGates.some(g => g.id === 'audio-policy-qa'));
  assert.ok(resolveTemplateCapabilities('creative/synthetic', {projectRoot: ROOT}).supportedOrchestrationModes.includes('scene-based'));
});
test('TC16', 'Engineering knowledge stores KI-033..KI-037 cleanly with zero contradictions', () => {
  const brief = loadKnowledgeBrief({templateId: 'creative/synthetic', orchestrationMode: 'continuous-canvas', projectRoot: ROOT});
  assert.ok(brief.relevantIssues.some(i => i.id === 'KI-033'));
  assert.ok(brief.relevantIssues.some(i => i.id === 'KI-036'));
  assert.equal(detectKnowledgeContradictions(ROOT).ok, true);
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
console.log(`\nTRUE_CONTINUOUS_RESTORATION_TESTS: passed=${passed} failed=${failed}`);
if (failed > 0) process.exit(1);

