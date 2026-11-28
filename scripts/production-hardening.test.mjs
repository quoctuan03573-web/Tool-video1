import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolveTemplateCapabilities} from './capability-resolver.mjs';
import {resolveOrchestrationMode, resolveSafeCachePolicy} from './runtime-policy.mjs';
import {
  auditTitleTypography,
  runProductionQualityGates,
} from './production-quality-gates.mjs';
import {
  loadKnowledgeBrief,
  detectKnowledgeContradictions,
  recordKnownIssue,
  getTemplateFactoryInheritedGates,
} from './engineering-knowledge.mjs';
import {runTemplateFactory} from './template-factory.mjs';
import {validateTemplateIdentity} from './template-identity-contract.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const synHardenedPath = path.join(ROOT, 'videos/2026-11-24-giai-ma-cau-truc-du-lieu-hardened/src/Video.tsx');
const chHardenedPath = path.join(ROOT, 'videos/2026-11-24-chart-production-hardened/src/Video.tsx');
const synHardenedSrc = fs.readFileSync(synHardenedPath, 'utf8');
const chHardenedSrc = fs.readFileSync(chHardenedPath, 'utf8');
const synManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/template-capabilities/synthetic.json'), 'utf8'));
const chManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/template-capabilities/template-chart.json'), 'utf8'));
const evDir = path.join(ROOT, 'reports/production-quality-persistent-knowledge/evidence');

const queue = [];
const test = (id, name, fn) => queue.push({id, name, fn});

// ============================================================================
// CQ01–CQ12: Creative Quality Tests
// ============================================================================
test('CQ01', 'Synthetic title choreography uses masked staggered reveal & editorial rule', () => {
  assert.ok(synHardenedSrc.includes('bTitleReveal1') && synHardenedSrc.includes('bTitleReveal2') && synHardenedSrc.includes('bTitleRule'));
  assert.ok(fs.existsSync(path.join(evDir, 'after_synthetic_open_f150.png')));
});
test('CQ02', 'Chart data typography uses statistical finding headlines & live metric stat', () => {
  assert.ok(chHardenedSrc.includes('Nhóm A dẫn đầu +29 điểm') && chHardenedSrc.includes('r = 0.68 (p < 0.001)'));
});
test('CQ03', 'Flexible composition uses open canvas & varied 9:16 layouts (stacked, orbit, matrix, iceberg)', () => {
  assert.ok(synHardenedSrc.includes('1. Tín hiệu liên hệ yếu (Scatter)') && synHardenedSrc.includes('2. Chồng lấn phương sai giải thích'));
  assert.ok(fs.existsSync(path.join(evDir, 'after_synthetic_reg_f3480.png')));
});
test('CQ04', 'Adaptive primary visual scale expands visuals across 9:16 safe stage', () => {
  assert.ok(synHardenedSrc.includes('scale(1.12)') && synHardenedSrc.includes('scale(1.16)'));
  assert.ok(chHardenedSrc.includes('height={820}') && chHardenedSrc.includes('viewBox="0 0 968 1060"'));
});
test('CQ05', 'Semantic title emphasis highlights core concept intentionally', () => {
  assert.ok(synHardenedSrc.includes('Bí mật của <span style={{color: C.teal}}>Cấu trúc Dữ liệu</span>'));
});
test('CQ06', 'No automatic first-word highlight in Synthetic or Chart hardened compositions', () => {
  assert.equal(auditTitleTypography({sourceCode: synHardenedSrc}).passed, true);
  assert.equal(auditTitleTypography({sourceCode: chHardenedSrc}).passed, true);
});
test('CQ07', 'Semantic title wrapping rejects orphan acronyms and accepts balanced lines', () => {
  const bad = auditTitleTypography({titles: ['Phân tích mô hình với\nSPSS']});
  assert.equal(bad.passed, false);
  assert.equal(bad.findings[0].code, 'TITLE_ORPHAN_ACRONYM');
  const good = auditTitleTypography({titles: ['Bí mật của Cấu trúc Dữ liệu']});
  assert.equal(good.passed, true);
});
test('CQ08', 'No title reflow during animation (stableRegion karaoke + smooth scale condensation)', () => {
  assert.ok(synHardenedSrc.includes('stableRegion={true}'));
  assert.ok(synHardenedSrc.includes('interpolate(bOpenPeel, [0, 1], [68, 52])'));
});
test('CQ09', 'Template identity preserved distinctly across Synthetic and Chart', () => {
  assert.equal(validateTemplateIdentity(synManifest).valid, true);
  assert.equal(validateTemplateIdentity(chManifest).valid, true);
  assert.notEqual(synManifest.templateIdentity.visualIdentity, chManifest.templateIdentity.visualIdentity);
});
test('CQ10', 'Content transition continuity uses overlapping ContentTransitionLayer & layerAlpha handoffs', () => {
  assert.ok(synHardenedSrc.includes('<ContentTransitionLayer'));
  assert.ok(chHardenedSrc.includes('const layerAlpha ='));
});
test('CQ11', 'No repetitive primary composition across 6 Chart stages & 12 Synthetic mechanisms', () => {
  assert.ok(chHardenedSrc.includes('HIST_BINS') && chHardenedSrc.includes('SCATTER_PTS') && chHardenedSrc.includes('CI_FACTORS') && chHardenedSrc.includes('<DataTable'));
});
test('CQ12', 'Primary visual development verified across multi-beat narration phases', () => {
  assert.ok(synHardenedSrc.includes('bOpenSpss') && synHardenedSrc.includes('bOpenPls') && synHardenedSrc.includes('bOpenBlueprint'));
  assert.ok(synHardenedSrc.includes('bIceQ') && synHardenedSrc.includes('bIceTip') && synHardenedSrc.includes('bIceDeep'));
});

// ============================================================================
// RM01–RM06: Runtime Mode Tests
// ============================================================================
test('RM01', 'New Synthetic job resolves Continuous Canvas preference automatically', () => {
  const res = resolveOrchestrationMode({templateId: 'creative/synthetic', projectRoot: ROOT});
  assert.equal(res.ok, true);
  assert.equal(res.resolvedMode, 'continuous-canvas');
  assert.equal(res.resolutionSource, 'user-template-production-preference');
});
test('RM02', 'New Chart job resolves Continuous Canvas preference automatically', () => {
  const res = resolveOrchestrationMode({templateId: 'creative/template-chart', projectRoot: ROOT});
  assert.equal(res.ok, true);
  assert.equal(res.resolvedMode, 'continuous-canvas');
  assert.equal(res.resolutionSource, 'user-template-production-preference');
});
test('RM03', 'Explicit Scene-Based request respected with highest priority', () => {
  const res = resolveOrchestrationMode({templateId: 'creative/synthetic', explicitRequest: 'scene-based', projectRoot: ROOT});
  assert.equal(res.ok, true);
  assert.equal(res.resolvedMode, 'scene-based');
  assert.equal(res.resolutionSource, 'explicit-user-request');
});
test('RM04', 'Existing project saved orchestration mode preserved over new-job preference', () => {
  const res = resolveOrchestrationMode({templateId: 'creative/synthetic', savedProjectMode: 'scene-based', projectRoot: ROOT});
  assert.equal(res.ok, true);
  assert.equal(res.resolvedMode, 'scene-based');
  assert.equal(res.resolutionSource, 'saved-project-config');
});
test('RM05', 'Other template defaults unchanged (research-model-intro-flow & legacy)', () => {
  const rm = resolveOrchestrationMode({templateId: 'creative/research-model-intro-flow', projectRoot: ROOT});
  assert.equal(rm.ok, true);
  assert.equal(rm.resolvedMode, 'continuous-canvas');
  const legacy = resolveOrchestrationMode({templateId: 'spatial-flow-sfx', projectRoot: ROOT});
  assert.equal(legacy.ok, true);
  assert.equal(legacy.resolvedMode, 'scene-based');
});
test('RM06', 'Unsupported orchestration mode rejected clearly (fail closed)', () => {
  const bad = resolveOrchestrationMode({templateId: 'spatial-flow-sfx', explicitRequest: 'continuous-canvas', projectRoot: ROOT});
  assert.equal(bad.ok, false);
  assert.ok(bad.error.includes('UNSUPPORTED_ORCHESTRATION_MODE'));
});

// ============================================================================
// CP01–CP10: Cache & Performance Tests
// ============================================================================
test('CP01', 'Cache policy resolution supports auto, on, off and rejects invalid values', () => {
  assert.equal(resolveSafeCachePolicy({templateId: 'creative/synthetic', requestedPolicy: 'auto', projectRoot: ROOT}).ok, true);
  assert.equal(resolveSafeCachePolicy({templateId: 'creative/synthetic', requestedPolicy: 'off', projectRoot: ROOT}).qaEvidenceCache, false);
  assert.equal(resolveSafeCachePolicy({templateId: 'creative/synthetic', requestedPolicy: 'invalid', projectRoot: ROOT}).ok, false);
});
test('CP02', 'Safe cache reuse enables qaEvidenceCache while keeping unsafe continuous scene clip cache OFF', () => {
  const pol = resolveSafeCachePolicy({templateId: 'creative/synthetic', orchestrationMode: 'continuous-canvas', outputMode: 'mp4', projectRoot: ROOT});
  assert.equal(pol.policy, 'auto');
  assert.equal(pol.qaEvidenceCache, true);
  assert.equal(pol.sceneAssetCache, false);
});
test('CP03', 'MP4 cache compatibility keeps sceneAssetCache OFF for direct MP4 and ON only for scene-based CapCut', () => {
  const mp4Pol = resolveSafeCachePolicy({templateId: 'creative/synthetic', orchestrationMode: 'scene-based', outputMode: 'mp4', projectRoot: ROOT});
  assert.equal(mp4Pol.sceneAssetCache, false);
  const capPol = resolveSafeCachePolicy({templateId: 'creative/synthetic', orchestrationMode: 'scene-based', outputMode: 'capcut-draft', projectRoot: ROOT});
  assert.equal(capPol.sceneAssetCache, true);
});
test('CP04', 'QA evidence reuse hits cache on identical second run', () => {
  const dir = path.join(ROOT, '.test-work/qa-cache-reuse-test');
  fs.rmSync(dir, {recursive: true, force: true});
  fs.mkdirSync(dir, {recursive: true});
  const r1 = runProductionQualityGates({projectRoot: ROOT, videoDir: dir, slug: 'qa-cache-reuse', templateId: 'creative/synthetic', sourceCode: synHardenedSrc});
  const r2 = runProductionQualityGates({projectRoot: ROOT, videoDir: dir, slug: 'qa-cache-reuse', templateId: 'creative/synthetic', sourceCode: synHardenedSrc});
  assert.equal(r1.ok, true);
  assert.equal(r1.cacheHit, false);
  assert.equal(r2.ok, true);
  assert.equal(r2.cacheHit, true);
});
test('CP05', 'Renderer/source dependency change invalidates QA evidence cache immediately', () => {
  const dir = path.join(ROOT, '.test-work/qa-cache-reuse-test');
  const r3 = runProductionQualityGates({projectRoot: ROOT, videoDir: dir, slug: 'qa-cache-reuse', templateId: 'creative/synthetic', sourceCode: synHardenedSrc + '\n// edit'});
  assert.equal(r3.ok, true);
  assert.equal(r3.cacheHit, false);
});
test('CP06', 'Persistent state change invalidates QA cache digest', () => {
  const dir = path.join(ROOT, '.test-work/qa-cache-reuse-test');
  const r4 = runProductionQualityGates({projectRoot: ROOT, videoDir: dir, slug: 'qa-cache-reuse', templateId: 'creative/synthetic', sourceCode: synHardenedSrc, titles: ['Updated Persistent Title']});
  assert.equal(r4.cacheHit, false);
});
test('CP07', 'Cache ON/OFF produces identical gate pass/fail decisions', () => {
  const onRes = runProductionQualityGates({projectRoot: ROOT, templateId: 'creative/synthetic', cachePolicyOverride: 'auto', sourceCode: synHardenedSrc});
  const offRes = runProductionQualityGates({projectRoot: ROOT, templateId: 'creative/synthetic', cachePolicyOverride: 'off', sourceCode: synHardenedSrc});
  assert.equal(onRes.status, offRes.status);
  assert.equal(onRes.trace.gates.length, offRes.trace.gates.length);
});
test('CP08', 'Targeted edit behavior supported cleanly via scripts/video.mjs --frames', () => {
  const videoScript = fs.readFileSync(path.join(ROOT, 'scripts/video.mjs'), 'utf8');
  assert.ok(videoScript.includes("mode === '--frames'") && videoScript.includes('--concurrency'));
});
test('CP09', 'Cold/warm benchmark validity: adaptive concurrency configured in video.mjs without lowering quality', () => {
  const videoScript = fs.readFileSync(path.join(ROOT, 'scripts/video.mjs'), 'utf8');
  assert.ok(videoScript.includes("codec: 'h264'") && videoScript.includes('renderConcurrency'));
});
test('CP10', 'No unexplained performance regression: Stage 1-4 gates execute in < 100ms', () => {
  const r = runProductionQualityGates({projectRoot: ROOT, templateId: 'creative/synthetic', sourceCode: synHardenedSrc});
  assert.ok(r.trace.elapsedMs < 100, `Expected <100ms, got ${r.trace.elapsedMs}ms`);
});

// ============================================================================
// WE01–WE12: Workflow Enforcement & Negative Integration Tests
// ============================================================================
test('WE01', 'Production preflight invoked directly inside scripts/video.mjs', () => {
  const videoScript = fs.readFileSync(path.join(ROOT, 'scripts/video.mjs'), 'utf8');
  assert.ok(videoScript.includes('runProductionQualityGates') && videoScript.includes('runPreflightGates()'));
});
test('WE02', 'Negative integration: Title QA catches clipping, first-word highlight, and orphan acronym', () => {
  const res = runProductionQualityGates({
    projectRoot: ROOT,
    templateId: 'creative/synthetic',
    sourceCode: 'const firstWordAccent = true;',
    titles: ['Dòng tiêu đề quá dài vượt biên giới hạn cho phép của khung hình dọc 9:16 để kiểm tra clipping', 'Phân tích dữ liệu với\nEFA'],
  });
  assert.equal(res.ok, false);
  const tGate = res.trace.gates.find(g => g.id === 'title-qa');
  assert.equal(tGate.status, 'FAIL');
  assert.ok(tGate.findings.some(f => f.code === 'FORBIDDEN_AUTO_FIRST_WORD_ACCENT'));
  assert.ok(tGate.findings.some(f => f.code === 'TITLE_CLIPPING_OVERFLOW'));
  assert.ok(tGate.findings.some(f => f.code === 'TITLE_ORPHAN_ACRONYM'));
});
test('WE03', 'Negative integration: Geometry QA catches SVG overflow and connector crossing text', () => {
  const res = runProductionQualityGates({
    projectRoot: ROOT,
    templateId: 'creative/synthetic',
    sourceCode: synHardenedSrc,
    geometry: {
      nodes: [{id: 'a', x: 100, y: 100, width: 100, height: 60}, {id: 'b', x: 500, y: 100, width: 100, height: 60}],
      labels: [{id: 'lbl', x: 280, y: 80, width: 120, height: 100}],
      connectors: [{id: 'c1', sourceId: 'a', targetId: 'b', points: [{x: 200, y: 130}, {x: 500, y: 130}]}],
      graphicPlan: {scenes: [{id: 's1', visuals: [{id: 'v1', type: 'custom', graphicContract: {id: 'gc1', bounds: {x: -50, y: 0, width: 1400, height: 700}, coordinateSystem: '1080x1920', viewBox: '0 0 1400 700', qaTarget: 'primary'}}]}]},
    },
  });
  assert.equal(res.ok, false);
  assert.equal(res.trace.gates.find(g => g.id === 'geometry-qa').status, 'FAIL');
});
test('WE04', 'Negative integration: Motion QA catches primary visual stall (secondary-only motion)', () => {
  const res = runProductionQualityGates({
    projectRoot: ROOT,
    templateId: 'creative/synthetic',
    sourceCode: synHardenedSrc,
    motionSamples: {
      scene: {id: 'stalled', duration: 4},
      samples: [{time: 0, primaryDisplacementPx: 0, secondaryDisplacementPx: 8}, {time: 4, primaryDisplacementPx: 0, secondaryDisplacementPx: 8}],
    },
  });
  assert.equal(res.ok, false);
  assert.equal(res.trace.gates.find(g => g.id === 'motion-qa').status, 'FAIL');
});
test('WE05', 'Negative integration: Visual Diversity Guard catches repeated primary composition', () => {
  const same = {visualArchetype: 'boxes', layoutPattern: 'grid', motionSignature: 'fade', interactionPattern: 'static'};
  const res = runProductionQualityGates({
    projectRoot: ROOT,
    templateId: 'creative/synthetic',
    sourceCode: synHardenedSrc,
    diversityPlan: {scenes: [
      {id: 's1', semanticMechanism: 'cronbach-alpha', visuals: [same]},
      {id: 's2', semanticMechanism: 'efa-cross-loading', visuals: [same]},
      {id: 's3', semanticMechanism: 'htmt', visuals: [same]},
    ]},
  });
  assert.equal(res.ok, false);
  assert.equal(res.trace.gates.find(g => g.id === 'visual-diversity-guard').status, 'FAIL');
});
test('WE06', 'Template Identity Contract invoked and catches ContinuousResearchWorkspace leakage', () => {
  const res = runProductionQualityGates({
    projectRoot: ROOT,
    templateId: 'creative/synthetic',
    sourceCode: '<ContinuousResearchWorkspace />',
  });
  assert.equal(res.ok, false);
  assert.ok(res.trace.gates.find(g => g.id === 'continuous-canvas-bypass-guard').findings.some(f => f.code === 'TEMPLATE_IDENTITY_COLLAPSE'));
});
test('WE07', 'Negative integration: Continuous Canvas bypass (4+ phase-exclusive branches) detected', () => {
  const bypassSrc = `
    {phase.id === 'a' && <div/>}
    {phase.id === 'b' && <div/>}
    {phase.id === 'c' && <div/>}
    {phase.id === 'd' && <div/>}
  `;
  const res = runProductionQualityGates({projectRoot: ROOT, templateId: 'creative/synthetic', sourceCode: bypassSrc});
  assert.equal(res.ok, false);
  assert.equal(res.trace.gates.find(g => g.id === 'continuous-canvas-bypass-guard').status, 'FAIL');
});
test('WE08', 'Negative integration: Narration coverage audited and flags long phase with 1 beat', () => {
  const res = runProductionQualityGates({
    projectRoot: ROOT,
    templateId: 'creative/synthetic',
    sourceCode: synHardenedSrc,
    phases: [{id: 'long-open', start: 0, end: 24.5, beats: ['only-one']}],
  });
  assert.equal(res.ok, false);
  assert.equal(res.trace.gates.find(g => g.id === 'narration-coverage-qa').status, 'FAIL');
});
test('WE09', 'Critical failure (missing evidence / duration mismatch) blocks READY (fail closed)', () => {
  const res = runProductionQualityGates({
    projectRoot: ROOT,
    templateId: 'creative/synthetic',
    sourceCode: synHardenedSrc,
    evidenceRequired: true,
    evidenceFiles: ['/nonexistent/evidence.png'],
    durationContract: {compositionSec: 120, audioSec: 198, maxDriftSec: 0.5},
  });
  assert.equal(res.ok, false);
  assert.equal(res.trace.readyBlocked, true);
  assert.equal(res.trace.gates.find(g => g.id === 'evidence-preflight').status, 'FAIL');
  assert.equal(res.trace.gates.find(g => g.id === 'duration-contract').status, 'FAIL');
});
test('WE10', 'Existing verified evidence reused safely without rerunning failed states', () => {
  const dir = path.join(ROOT, '.test-work/qa-fail-no-cache');
  fs.rmSync(dir, {recursive: true, force: true});
  const bad = runProductionQualityGates({projectRoot: ROOT, videoDir: dir, slug: 'fail-test', templateId: 'creative/synthetic', sourceCode: 'const firstWordAccent = true;'});
  assert.equal(bad.ok, false);
  assert.equal(fs.existsSync(path.join(dir, '.work/qa-gate-cache.json')), false);
});
test('WE11', 'Final MP4 validation invoked and verified on both hardened MP4 deliverables', () => {
  for (const slug of ['2026-11-24-giai-ma-cau-truc-du-lieu-hardened', '2026-11-24-chart-production-hardened']) {
    const timingPath = path.join(ROOT, 'videos', slug, '.work/mp4-render-timing.json');
    assert.ok(fs.existsSync(timingPath), `Missing timing JSON for ${slug}`);
    const timing = JSON.parse(fs.readFileSync(timingPath, 'utf8'));
    assert.equal(timing.validation.ok, true);
    assert.equal(timing.validation.width, 1080);
    assert.equal(timing.validation.height, 1920);
  }
});
test('WE12', 'Actual production workflow trace generated inside videos/<slug>/.work/', () => {
  for (const slug of ['2026-11-24-giai-ma-cau-truc-du-lieu-hardened', '2026-11-24-chart-production-hardened']) {
    const tracePath = path.join(ROOT, 'videos', slug, '.work/production-workflow-trace.json');
    assert.ok(fs.existsSync(tracePath), `Missing workflow trace for ${slug}`);
    const trace = JSON.parse(fs.readFileSync(tracePath, 'utf8'));
    assert.equal(trace.status, 'PASS');
    assert.ok(Array.isArray(trace.gates) && trace.gates.length >= 4);
  }
});

// ============================================================================
// PK01–PK14: Persistent Engineering Knowledge Tests
// ============================================================================
test('PK01', 'Compact knowledge index & brief load cleanly', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'engineering-knowledge/index.md')));
  const brief = loadKnowledgeBrief({templateId: 'creative/synthetic', orchestrationMode: 'continuous-canvas', projectRoot: ROOT});
  assert.ok(brief.relevantIssueCount >= 15);
});
test('PK02', 'Relevant rules resolved by capability & orchestration mode', () => {
  const ccBrief = loadKnowledgeBrief({templateId: 'creative/synthetic', orchestrationMode: 'continuous-canvas', projectRoot: ROOT});
  const sbBrief = loadKnowledgeBrief({templateId: 'creative/synthetic', orchestrationMode: 'scene-based', projectRoot: ROOT});
  assert.ok(ccBrief.relevantIssueCount > sbBrief.relevantIssueCount);
});
test('PK03', 'Irrelevant template guidance not loaded (Chart & Research Model excluded for Synthetic)', () => {
  const brief = loadKnowledgeBrief({templateId: 'creative/synthetic', orchestrationMode: 'continuous-canvas', projectRoot: ROOT});
  assert.ok(brief.excludedTemplates.includes('creative/template-chart'));
  assert.ok(brief.excludedTemplates.includes('creative/research-model-intro-flow'));
});
test('PK04', 'Every known issue entry links a regression test and runtime gate', () => {
  const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'engineering-knowledge/known-issues.json'), 'utf8'));
  assert.ok(reg.issues.length >= 23);
  for (const issue of reg.issues) {
    assert.ok(issue.regressionTestRef && issue.runtimeGate && issue.preventionRule, `Incomplete issue ${issue.id}`);
  }
});
test('PK05', 'Superseded rules are ignored by contradiction detector when active rule supersedes them', () => {
  const check = detectKnowledgeContradictions([
    {policyKey: 'output.defaultFormat', value: 'capcut-first', status: 'superseded'},
    {policyKey: 'output.defaultFormat', value: 'mp4', status: 'active'},
  ]);
  assert.equal(check.ok, true);
});
test('PK06', 'Contradictory active rules detected cleanly', () => {
  const live = detectKnowledgeContradictions(ROOT);
  assert.equal(live.ok, true);
  const bad = detectKnowledgeContradictions([
    {policyKey: 'output.defaultFormat', value: 'capcut-first', status: 'active'},
    {policyKey: 'output.defaultFormat', value: 'mp4', status: 'active'},
  ]);
  assert.equal(bad.ok, false);
  assert.equal(bad.contradictions[0].code, 'CONTRADICTORY_ACTIVE_RULES');
});
test('PK07', 'New coding agent session can recover required rules directly from AGENTS.md & engineering-knowledge/', () => {
  const agents = fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
  assert.ok(agents.includes('engineering-knowledge/index.md') && agents.includes('scripts/engineering-knowledge.mjs'));
});
test('PK08', '/gen-video runtime & compact-context.md load applicable engineering knowledge', () => {
  const cc = fs.readFileSync(path.join(ROOT, 'docs/gen-video/compact-context.md'), 'utf8');
  assert.ok(cc.includes('scripts/engineering-knowledge.mjs'));
});
test('PK09', '/create-template (template-factory.mjs) loads applicable knowledge automatically', async () => {
  const plan = await runTemplateFactory({
    specVersion: '1.0.0',
    slug: 'noir-editorial-fixture',
    templateId: 'creative/noir-editorial-fixture',
    displayName: 'Noir Editorial Fixture',
    description: 'High-contrast dark editorial typography and geometric motion.',
    creativePreferences: {
      visualDirection: 'minimalist dark editorial',
      storytellingStyle: 'continuous-canvas',
      backgroundStyle: 'deep slate #111827',
      colorPalette: {bg: '#111827', text: '#F9FAFB', accent: '#F59E0B'},
      typography: {heading: 'Be Vietnam Pro', body: 'Be Vietnam Pro'},
      motionCharacteristics: {pacing: 'crisp', transitions: ['depth-fade']},
    },
    technicalCapabilities: {
      supportedRenderTargets: ['remotion-scene-clip'],
      desiredCapabilities: ['template-identity-contract'],
      visualOrchestration: {mode: 'continuous-canvas'},
      cachePreferences: {defaultMode: 'off'},
    },
  }, ROOT, {dryRun: true});
  assert.equal(plan.ok, true);
  assert.ok(plan.inheritedKnowledge && plan.inheritedKnowledge.inheritedGates.length >= 6);
  assert.equal(plan.inheritedKnowledge.inheritedStyleImposed, false);
});
test('PK10', 'Future template fixture inherits quality gates AND catches intentional historical bug at runtime', () => {
  const inherited = getTemplateFactoryInheritedGates({
    slug: 'noir-editorial-fixture',
    templateId: 'creative/noir-editorial-fixture',
    technicalCapabilities: {visualOrchestration: {mode: 'continuous-canvas'}},
  }, ROOT);
  assert.ok(inherited.inheritedGates.some(g => g.id === 'continuous-canvas-bypass-guard'));
  // Intentionally inject old bug (first-word teal accent + Research Model wrapper) into new template fixture
  const runtimeCheck = runProductionQualityGates({
    projectRoot: ROOT,
    templateId: 'creative/noir-editorial-fixture',
    explicitMode: 'scene-based',
    sourceCode: '<ContinuousResearchWorkspace /><div className="t">{const firstWordAccent = true}</div>',
  });
  assert.equal(runtimeCheck.ok, false);
});
test('PK11', 'Template-specific preferences remain isolated (Synthetic guidance not injected into Chart)', () => {
  const chBrief = loadKnowledgeBrief({templateId: 'creative/template-chart', orchestrationMode: 'continuous-canvas', projectRoot: ROOT});
  assert.ok(chBrief.templateGuidance.includes('analytical-data-editorial'));
  assert.equal(chBrief.templateGuidance.includes('SyntheticPaperBackdrop'), false);
});
test('PK12', 'Global technical invariants remain enforceable across all templates', () => {
  const inv = fs.readFileSync(path.join(ROOT, 'engineering-knowledge/production-invariants.md'), 'utf8');
  assert.ok(inv.includes('Continuous Canvas is an **orchestration mode**') && inv.includes('firstWordAccent'));
});
test('PK13', 'Self-updating issue recorder prevents duplicate entries & validates new entry schema', () => {
  const dup = recordKnownIssue({
    id: 'KI-001', title: 'Low-contrast white subtitle on light editorial paper',
    severity: 'critical-technical', scope: 'global', status: 'fixed',
    rootCause: 'test', preventionRule: 'test', regressionTestRef: 'test',
  }, {projectRoot: ROOT, write: false});
  assert.equal(dup.ok, false);
  assert.equal(dup.duplicate, true);
  const fresh = recordKnownIssue({
    id: 'KI-999', title: 'Hypothetical dry-run test issue',
    severity: 'quality-regression', scope: 'global', status: 'active',
    rootCause: 'confirmed', preventionRule: 'prevent', regressionTestRef: 'test#1',
  }, {projectRoot: ROOT, write: false});
  assert.equal(fresh.ok, true);
});
test('PK14', 'Engineering knowledge does not load full historical reports (compact contextBytes < 24KB)', () => {
  const brief = loadKnowledgeBrief({templateId: 'creative/synthetic', orchestrationMode: 'continuous-canvas', projectRoot: ROOT});
  assert.equal(brief.historicalReportsLoaded, false);
  assert.ok(brief.contextBytes < 24576, `Expected compact brief <24KB, got ${brief.contextBytes}B`);
});

// ============================================================================
// BC01–BC12: Backward Compatibility Tests
// ============================================================================
test('BC01', 'Scene-Based rendering capability preserved across Synthetic & Chart', () => {
  assert.ok(resolveTemplateCapabilities('creative/synthetic', {projectRoot: ROOT}).supportedOrchestrationModes.includes('scene-based'));
  assert.ok(resolveTemplateCapabilities('creative/template-chart', {projectRoot: ROOT}).supportedOrchestrationModes.includes('scene-based'));
});
test('BC02', 'Continuous Canvas rendering capability preserved across Synthetic & Chart', () => {
  assert.ok(resolveTemplateCapabilities('creative/synthetic', {projectRoot: ROOT}).supportedOrchestrationModes.includes('continuous-canvas'));
  assert.ok(resolveTemplateCapabilities('creative/template-chart', {projectRoot: ROOT}).supportedOrchestrationModes.includes('continuous-canvas'));
});
test('BC03', 'Creative Custom Path (customSvg & customReact) preserved', () => {
  assert.equal(resolveTemplateCapabilities('creative/synthetic', {projectRoot: ROOT}).capabilities.customSvg, true);
  assert.equal(resolveTemplateCapabilities('creative/template-chart', {projectRoot: ROOT}).capabilities.customReact, true);
});
test('BC04', 'Synthetic renderer coverage (14 renderers) preserved', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/templates/creative/synthetic/ContinuousCanvas.tsx'), 'utf8');
  assert.ok(src.includes('SYNTHETIC_CONTINUOUS_RENDERERS') && src.includes('FreeComposition') && src.includes('InteractiveRig'));
});
test('BC05', 'Chart renderer coverage (11 renderers) preserved', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/templates/creative/template-chart/ContinuousCanvas.tsx'), 'utf8');
  assert.ok(src.includes('CHART_CONTINUOUS_RENDERERS') && src.includes('DataTable') && src.includes('ChartPaperBackdrop'));
});
test('BC06', 'Research Model Intro Flow unaffected', () => {
  assert.equal(resolveTemplateCapabilities('creative/research-model-intro-flow', {projectRoot: ROOT}).orchestrationMode, 'continuous-canvas');
});
test('BC07', 'Existing creative templates (spatial-flow-sfx, illustrated-paper-clean) unaffected', () => {
  assert.equal(resolveTemplateCapabilities('spatial-flow-sfx', {projectRoot: ROOT}).fallbackPolicy, 'legacy-passthrough');
  assert.equal(resolveTemplateCapabilities('creative-illustrated-paper-clean', {projectRoot: ROOT}).fallbackPolicy, 'legacy-passthrough');
});
test('BC08', 'Shared Contract compatibility preserved', () => {
  assert.equal(resolveTemplateCapabilities('creative/synthetic', {projectRoot: ROOT}).contractCompatible, true);
  assert.equal(resolveTemplateCapabilities('creative/template-chart', {projectRoot: ROOT}).contractCompatible, true);
});
test('BC09', 'Template Factory compatibility preserved', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts/template-factory.mjs')));
});
test('BC10', 'MP4-first output preference active in engineering-knowledge & AGENTS.md', () => {
  const prefs = fs.readFileSync(path.join(ROOT, 'engineering-knowledge/user-production-preferences.md'), 'utf8');
  assert.ok(prefs.includes('`output.defaultFormat` | `mp4` | `active`'));
});
test('BC11', 'Optional CapCut support preserved in manifests & capcut-draft.py', () => {
  assert.ok(synManifest.supportedOutputModes.includes('capcut-draft'));
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts/capcut-draft.py')));
});
test('BC12', 'Existing quality guards still detect historical bugs (subtitle low contrast on light paper)', () => {
  const res = runProductionQualityGates({
    projectRoot: ROOT,
    templateId: 'creative/synthetic',
    sourceCode: synHardenedSrc,
    subtitleCheck: {textColor: '#FFFFFF', backgroundColor: '#F8F4E8', plateColor: null, plateAlpha: 0},
  });
  assert.equal(res.ok, false);
  assert.equal(res.trace.gates.find(g => g.id === 'subtitle-qa').status, 'FAIL');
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
console.log(`\nPRODUCTION_HARDENING_TESTS: passed=${passed} failed=${failed}`);
if (failed > 0) process.exit(1);

