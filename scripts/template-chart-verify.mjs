import {routeContinuousWorkspace} from './continuous-workspace.mjs';
if(await routeContinuousWorkspace('verify',process.argv.slice(2)))process.exit(0);
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {measureRhythm, assertRhythm} from '../src/templates/creative/template-chart/rhythm.mjs';
import {verifyStorySources} from './template-chart-source-contract.mjs';
import {validatePlan} from '../src/templates/creative/template-chart/timing.mjs';
import {assertVisualStory} from '../src/templates/creative/template-chart/director.mjs';
import {layoutRuntimeFiles, planFingerprint} from './template-chart-layout-contract.mjs';
import {
  parseVerifyArgs,
  computeVerifyCacheKeys,
  loadVerifyCache,
  saveVerifyCache,
  canReuseCachedScene,
  resolveTargetScenes,
  buildSampleTimes,
  runRenderQueue,
  buildErrorSummary,
  formatCompactErrorStderr,
  buildTargetedRepairFeedback,
} from './verify-qa-utils.mjs';
import {
  resolveQaCacheMode,
  computeAuditImplementationVersion,
  computeQaRuleHash,
  buildSceneEvidenceDescriptor,
  QaEvidenceCache,
  mergeTemplateChartActualMotion,
  writeCrossStageHandoff,
} from './qa-evidence-cache.mjs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';

const packageDir = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(packageDir, '..');
const verifyStartMs = performance.now();

const {slug, requestedScenes, concurrency, sampling, noCache, qaCacheOverride} = parseVerifyArgs(
  process.argv,
  'Usage: node scripts/template-chart-verify.mjs <slug> [--scene <id[,id2]>] [--concurrency <1..4>] [--sampling <adaptive|legacy>] [--qa-cache <off|on|refresh|verify>] [--no-cache]',
);

const base = path.join(project, 'videos', slug);
const {configureVideoTemp} = await import(pathToFileURL(path.join(project, 'scripts/video-workspace.mjs')).href);
configureVideoTemp(project, slug);
const qa = path.join(base, '.work/qa/chart');
fs.mkdirSync(qa, {recursive: true});
const require = createRequire(path.join(project, 'package.json'));
const {bundle} = require('@remotion/bundler');
const {selectComposition, renderStill, openBrowser} = require('@remotion/renderer');
const plan = JSON.parse(fs.readFileSync(path.join(base, 'config/chart-resolved.json'), 'utf8'));
const qaCacheMode = resolveQaCacheMode(base, qaCacheOverride);
const qaRuleHash = computeQaRuleHash(project, 'template-chart');
const auditImplVersion = computeAuditImplementationVersion(project, 'template-chart');
const evidenceCache = new QaEvidenceCache(base, {mode: qaCacheMode});

let sourceEvidence = {status: 'legacy'};
if (plan.schemaVersion >= 2) {
  const read = relative => JSON.parse(fs.readFileSync(path.join(base, relative), 'utf8').replace(/^\uFEFF/, ''));
  const preparation = fs.existsSync(path.join(base, 'config/chart-preparation.json'))
    ? read('config/chart-preparation.json')
    : {};
  const hasVoice = fs.existsSync(path.join(base, 'public/voice.mp3'));
  if (preparation.demo && hasVoice) throw Error('DEMO_CANNOT_BYPASS_APPROVED_AUDIO');
  const demo = !hasVoice && plan.scenes.every(s => s.narration?.kind === 'authored-demo');
  sourceEvidence = verifyStorySources(plan, {
    demo,
    script: demo ? undefined : read('script/script.json'),
    inputFacts: fs.existsSync(path.join(base, 'config/source-facts.json')) ? read('config/source-facts.json') : [],
  });
}

validatePlan(plan);
const readOptional = relative => {
  const file = path.join(base, relative);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
};
const subtitles = readOptional('config/chart-subtitles.json') ?? [];
const words = (readOptional('public/timeline.json')?.captions ?? []).flatMap(cue => cue.words);
const rhythm = measureRhythm(plan, words);
fs.writeFileSync(path.join(qa, 'rhythm.json'), JSON.stringify(rhythm, null, 2));
if (plan.schemaVersion === 2) assertRhythm(rhythm);
fs.writeFileSync(path.join(qa, 'story-audit.json'), JSON.stringify(assertVisualStory(plan), null, 2));

const runtimeFiles = layoutRuntimeFiles(project, base);
const cacheKeys = computeVerifyCacheKeys({project, base, plan, subtitles, runtimeFiles, sampling, scale: 0.5});
const prevCache = noCache || qaCacheMode === 'refresh' ? null : loadVerifyCache(qa);

// Read-only QA Evidence Cache integrity verification mode (--qa-cache verify)
if (qaCacheMode === 'verify') {
  const prevReport = readOptional('.work/qa/chart/report.json');
  const inspectResults = plan.scenes.map((scene, sceneIndex) => {
    const sceneRes =
      prevCache?.scenes?.[scene.id]?.results ??
      (prevReport?.results ?? []).filter(r => r.scene === scene.id);
    const desc = buildSceneEvidenceDescriptor({
      project, base, qaDir: qa, templateKind: 'template-chart', plan, scene, sceneIndex,
      subtitles, words, sampling, cacheKeys, sceneResults: sceneRes, qaRuleHash, auditImplVersion,
    });
    const check = evidenceCache.inspect(desc);
    return {scene: scene.id, state: check.state, reason: check.reason, evidenceKey: desc.evidenceKey};
  });
  const allValid = inspectResults.every(r => r.state === 'VERIFIED_PASS' || r.state === 'VERIFIED_FAIL');
  console.log(JSON.stringify({mode: 'qa-cache-verify', template: plan.template, valid: allValid, scenes: inspectResults}));
  if (!allValid) process.exitCode = 1;
  process.exit(process.exitCode ?? 0);
}

const {mode, targetSceneIds, reasons} = resolveTargetScenes(plan, requestedScenes);

const scenesToRender = [];
const reusedSceneIds = [];
const sceneResultsMap = new Map();
const measured = new Map();
const allowFailedReuse = qaCacheMode === 'on';

for (const [sceneIndex, scene] of plan.scenes.entries()) {
  const isTarget = targetSceneIds.includes(scene.id);
  const canReuse = canReuseCachedScene(prevCache, scene.id, {...cacheKeys, qaDir: qa, allowFailedReuse});

  if (mode === 'incremental') {
    if (isTarget) {
      scenesToRender.push({sceneIndex, scene});
    } else if (canReuse) {
      sceneResultsMap.set(scene.id, prevCache.scenes[scene.id].results);
      measured.set(scene.id, prevCache.scenes[scene.id].measured);
      reusedSceneIds.push(scene.id);
    }
  } else {
    if (!noCache && qaCacheMode !== 'refresh' && canReuse) {
      sceneResultsMap.set(scene.id, prevCache.scenes[scene.id].results);
      measured.set(scene.id, prevCache.scenes[scene.id].measured);
      reusedSceneIds.push(scene.id);
    } else {
      scenesToRender.push({sceneIndex, scene});
    }
  }
}

let renderMetrics = {
  concurrency,
  taskCount: 0,
  retryCount: 0,
  wallDurationSec: 0,
  avgTaskDurationMs: 0,
  peakRssMb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
};

if (scenesToRender.length > 0) {
  const serveUrl = await bundle({
    entryPoint: path.join(base, 'src/ChartRoot.tsx'),
    outDir: path.join(qa, 'bundle'),
    publicDir: path.join(base, 'public'),
    enableCaching: false,
  });
  const browserExecutable =
    process.env.CHROME_EXECUTABLE ??
    ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(
      file => fs.existsSync(file),
    );
  const browser = await openBrowser('chrome', {browserExecutable});

  try {
    let totalTasks = 0;
    let totalRetries = 0;
    let totalWallMs = 0;
    let weightedTaskMs = 0;
    let peakRssMb = renderMetrics.peakRssMb;

    for (const {sceneIndex, scene} of scenesToRender) {
      const props = {plan, sceneId: scene.id, includeTheory: true, subtitles, showSubtitles: true, validationMode: 'report'};
      const composition = await selectComposition({
        serveUrl,
        id: 'ChartScene',
        inputProps: props,
        browserExecutable,
        puppeteerInstance: browser,
        onBrowserLog: () => {},
      });

      const times = buildSampleTimes(scene, sceneIndex, plan, subtitles, {template: 'template-chart', sampling});
      const tasks = times.map(time => {
        const frame = Math.min(composition.durationInFrames - 1, Math.round(time * plan.fps));
        const name = scene.id + '-' + frame + '.png';
        return {
          run: async () => {
            const checks = [];
            await renderStill({
              serveUrl,
              composition,
              inputProps: props,
              browserExecutable,
              frame,
              output: path.join(qa, name),
              scale: 0.5,
              puppeteerInstance: browser,
              onBrowserLog: log => {
                const prefix = 'CHART_LAYOUT ';
                if (log.text.startsWith(prefix)) {
                  const entry = JSON.parse(log.text.slice(prefix.length));
                  checks.push(entry);
                }
              },
            });
            return {
              scene: scene.id,
              time,
              file: name,
              status: checks.some(c => c.issues.length) ? 'failed' : 'rendered',
              issues: checks.flatMap(c => c.issues),
              objectStates: checks[checks.length - 1]?.objectStates,
              visualContent: checks.at(-1)?.visualContent,
              checked: checks.length,
              _measuredEntry: checks.at(-1) ?? null,
            };
          },
          onError: error => ({scene: scene.id, time, file: name, status: 'failed', error: error.message, checked: 0}),
        };
      });

      const {results: sceneRaw, metrics: m} = await runRenderQueue(tasks, {concurrency, maxRetries: 2});
      totalTasks += m.taskCount;
      totalRetries += m.retryCount;
      totalWallMs += m.wallDurationSec * 1000;
      weightedTaskMs += m.avgTaskDurationMs * m.taskCount;
      if (m.peakRssMb > peakRssMb) peakRssMb = m.peakRssMb;

      const cleanResults = sceneRaw.map(r => {
        const {_measuredEntry, ...rest} = r;
        if (_measuredEntry) measured.set(scene.id, _measuredEntry);
        return rest;
      });
      sceneResultsMap.set(scene.id, cleanResults);
      console.log(`Checked ${scene.id} (${cleanResults.length} frames, ${sampling}, concurrency=${concurrency})`);
    }

    renderMetrics = {
      concurrency,
      taskCount: totalTasks,
      retryCount: totalRetries,
      wallDurationSec: Number((totalWallMs / 1000).toFixed(3)),
      avgTaskDurationMs: totalTasks ? Number((weightedTaskMs / totalTasks).toFixed(1)) : 0,
      peakRssMb,
    };
  } finally {
    await browser.close({silent: true});
  }
}

const results = [];
const availableSceneIds = [];
for (const scene of plan.scenes) {
  if (sceneResultsMap.has(scene.id)) {
    availableSceneIds.push(scene.id);
    results.push(...sceneResultsMap.get(scene.id));
  }
}

for (const result of results) {
  if (result.status === 'rendered' && !result.checked) {
    result.status = 'failed';
    result.error = 'Layout checker produced no evidence';
  }
}
const failed = results.filter(result => result.status === 'failed' || !result.checked);

const nextCacheScenes = prevCache?.globalHash === cacheKeys.globalHash ? {...prevCache.scenes} : {};
for (const sceneId of availableSceneIds) {
  if (sceneResultsMap.has(sceneId) && measured.has(sceneId)) {
    nextCacheScenes[sceneId] = {
      sceneHash: cacheKeys.sceneHashes[sceneId],
      verifiedAt: new Date().toISOString(),
      results: sceneResultsMap.get(sceneId),
      measured: measured.get(sceneId),
    };
  }
}
saveVerifyCache(qa, {
  schemaVersion: 1,
  globalHash: cacheKeys.globalHash,
  sampling,
  scenes: nextCacheScenes,
});

fs.writeFileSync(
  path.join(qa, 'report.json'),
  JSON.stringify(
    {
      rendered: results.length - failed.length,
      failed: failed.length,
      visualReviewRequired: true,
      algorithm: 'font-measured-regions-and-dom-bounds',
      verificationScope: mode,
      verifiedScenes: scenesToRender.map(s => s.scene.id),
      reusedCachedScenes: reusedSceneIds,
      targetReasons: reasons,
      sampling,
      qaCacheMode,
      renderMetrics,
      results,
    },
    null,
    2,
  ),
);

// Phase 4C Verified QA Evidence Cache: Pixel & Motion Audit Reuse
const pixelMotionStartMs = performance.now();
const descriptorsByScene = new Map();
const evidenceByScene = new Map();
const scenesNeedingFrameAudit = [];

for (const [sceneIndex, scene] of plan.scenes.entries()) {
  if (!availableSceneIds.includes(scene.id)) continue;
  const desc = buildSceneEvidenceDescriptor({
    project,
    base,
    qaDir: qa,
    templateKind: 'template-chart',
    plan,
    scene,
    sceneIndex,
    subtitles,
    words,
    sampling,
    cacheKeys,
    sceneResults: sceneResultsMap.get(scene.id),
    qaRuleHash,
    auditImplVersion,
  });
  descriptorsByScene.set(scene.id, desc);

  if (qaCacheMode === 'on') {
    const check = evidenceCache.inspect(desc);
    if (check.state === 'VERIFIED_PASS' || check.state === 'VERIFIED_FAIL') {
      evidenceCache.diagnostics.hits++;
      evidenceCache.diagnostics.reusedPixelAudits++;
      evidenceCache.diagnostics.reusedMotionAudits++;
      evidenceCache.diagnostics.reusedScenes.push(scene.id);
      if (check.state === 'VERIFIED_FAIL') {
        evidenceCache.diagnostics.failedEvidenceReused.push(scene.id);
      }
      evidenceByScene.set(scene.id, check.entry);
    } else {
      evidenceCache.diagnostics.misses++;
      if (check.state === 'INVALID') {
        evidenceCache.diagnostics.invalidatedCount++;
      }
      evidenceCache.diagnostics.invalidationReasons.push({scene: scene.id, state: check.state, reason: check.reason});
      scenesNeedingFrameAudit.push(scene.id);
    }
  } else {
    evidenceCache.diagnostics.misses++;
    evidenceCache.diagnostics.invalidationReasons.push({
      scene: scene.id,
      state: 'UNVERIFIED',
      reason: qaCacheMode === 'refresh' ? 'EXPLICIT_REFRESH' : 'QA_CACHE_OFF',
    });
    scenesNeedingFrameAudit.push(scene.id);
  }
}

let actualMotionError = null;
if (scenesNeedingFrameAudit.length > 0) {
  evidenceCache.diagnostics.recomputedScenes.push(...scenesNeedingFrameAudit);
  const pythonArgs = ['-B', path.join(project, 'scripts/template-chart-frame-motion.py'), base];
  if (scenesNeedingFrameAudit.length < plan.scenes.length) {
    pythonArgs.push('--scenes', scenesNeedingFrameAudit.join(','));
  }
  const actualMotion = spawnSync('python', pythonArgs, {encoding: 'utf8', windowsHide: true});
  if (actualMotion.error) {
    actualMotionError = actualMotion.error.message;
  } else if (actualMotion.status !== 0) {
    actualMotionError = actualMotion.stderr || actualMotion.stdout || 'Python motion audit failed';
  }

  const freshMotionJson = readOptional('.work/qa/chart/actual-motion.json');
  if (freshMotionJson) {
    for (const s of freshMotionJson.scenes ?? []) {
      const sceneId = s.scene;
      const motionStatus = (s.stalledIntervals ?? []).length === 0 ? 'VERIFIED_PASS' : 'VERIFIED_FAIL';
      const pixelEvidence = {status: 'VERIFIED_PASS', samplesChecked: s.samples};
      const motionEvidence = {
        status: motionStatus,
        samples: s.samples,
        objectStateChanges: s.objectStateChanges,
        stalledIntervals: s.stalledIntervals ?? [],
        continuityReview: s.continuityReview ?? [],
      };
      const sceneRes = sceneResultsMap.get(sceneId) ?? [];
      const sceneFailedFrames = sceneRes.filter(r => r.status === 'failed' || !r.checked).length;
      const sceneIssues = sceneRes.flatMap(r => r.issues ?? []);
      const layoutFindingsSummary = {
        failedFrames: sceneFailedFrames,
        issueCount: sceneIssues.length,
        kinds: [...new Set(sceneIssues.map(i => i.kind))],
      };

      const desc = descriptorsByScene.get(sceneId);
      if (desc && (qaCacheMode === 'on' || qaCacheMode === 'refresh')) {
        const record = await evidenceCache.writeEntry(desc, {
          pixelEvidence,
          motionEvidence,
          layoutFindingsSummary,
          detailedFindingsRef: '.work/qa/chart/report.json',
        });
        evidenceByScene.set(sceneId, record);
      } else {
        evidenceByScene.set(sceneId, {pixelEvidence, motionEvidence});
      }
    }
  }
}

let mergedMotion = null;
if (availableSceneIds.every(id => evidenceByScene.has(id))) {
  mergedMotion = mergeTemplateChartActualMotion(plan, availableSceneIds, evidenceByScene);
  fs.writeFileSync(path.join(qa, 'actual-motion.json'), JSON.stringify(mergedMotion.payload, null, 2));
}
const pixelMotionAuditSec = Number(((performance.now() - pixelMotionStartMs) / 1000).toFixed(3));
const evidenceSummary = evidenceCache.writeDiagnosticsSummary();

const extraErrors = [];
const motionJson = mergedMotion?.payload ?? readOptional('.work/qa/chart/actual-motion.json');
if (motionJson) {
  for (const s of motionJson.scenes ?? []) {
    for (const st of s.stalledIntervals ?? []) {
      extraErrors.push({source: 'motion', scene: s.scene, component: 'motion', kind: 'ACTUAL_VISUAL_STALL', start: st.start, end: st.end});
    }
  }
}

const errorSummary = buildErrorSummary(results, {
  plan,
  extraErrors,
  mode,
  verifiedScenes: scenesToRender.map(s => s.scene.id),
});
const summaryPath = path.join(qa, 'error-summary.json');
fs.writeFileSync(summaryPath, JSON.stringify(errorSummary, null, 2));

if (errorSummary.groupedErrorCount > 0) {
  const feedback = buildTargetedRepairFeedback(plan, errorSummary);
  fs.writeFileSync(path.join(qa, 'repair-feedback.json'), JSON.stringify(feedback, null, 2));
}

const emitHandoff = (overallPassed, failureReasons = []) => {
  if (mode !== 'full') return;
  try {
    writeCrossStageHandoff({
      base,
      templateId: 'creative/template-chart',
      plan,
      planFingerprint: planFingerprint(plan),
      runtimeFiles,
      sampling,
      qaRuleHash,
      descriptorsByScene,
      evidenceByScene,
      overallPassed,
      failureReasons,
    });
  } catch {
    // Non-fatal if handoff cannot be written
  }
};

if (mergedMotion) {
  if (mergedMotion.stalledFailures.length) {
    emitHandoff(false, ['ACTUAL_VISUAL_STALL']);
    console.error(formatCompactErrorStderr(errorSummary, summaryPath));
    throw Error('ACTUAL_VISUAL_STALL: inspect actual-motion.json; declared events are insufficient');
  }
} else if (actualMotionError) {
  emitHandoff(false, ['ACTUAL_MOTION_ERROR']);
  console.error(formatCompactErrorStderr(errorSummary, summaryPath));
  throw Error(actualMotionError);
}

if (mode === 'full' && !failed.length && measured.size === plan.scenes.length) {
  const fingerprint = planFingerprint(plan);
  const layout = {fingerprint, plan, sourceEvidence, runtimeFiles, scenes: plan.scenes.map(s => measured.get(s.id))};
  fs.writeFileSync(path.join(base, 'config/chart-layout.json'), JSON.stringify(layout, null, 2));
  const capcutFile = path.join(base, 'config/capcut.json');
  if (fs.existsSync(capcutFile)) {
    const capcut = JSON.parse(fs.readFileSync(capcutFile, 'utf8'));
    capcut.chartLayoutFingerprint = fingerprint;
    capcut.theory = plan.scenes.flatMap(scene =>
      measured.get(scene.id).theory.map(block => ({
        text: block.text,
        lines: block.lines,
        box: block.box,
        fontPx: 36,
        start: scene.start + block.at,
        end: scene.start + block.end,
      })),
    );
    fs.writeFileSync(capcutFile, JSON.stringify(capcut, null, 2));
  }
  emitHandoff(true);
} else if (mode === 'full') {
  emitHandoff(false, failed.length ? ['LAYOUT_OR_RENDER_FAILURE'] : ['INCOMPLETE_MEASUREMENT']);
}

const totalSec = Number(((performance.now() - verifyStartMs) / 1000).toFixed(3));
console.log(
  JSON.stringify({
    mode,
    sampling,
    concurrency,
    qaCacheMode,
    renderedScenes: scenesToRender.map(s => s.scene.id),
    reusedCachedScenes: reusedSceneIds,
    renderStillCount: renderMetrics.taskCount,
    avgRenderStillMs: renderMetrics.avgTaskDurationMs,
    retryCount: renderMetrics.retryCount,
    peakRssMb: renderMetrics.peakRssMb,
    pixelMotionAuditSec,
    qaEvidenceCache: {
      hits: evidenceSummary.hits,
      misses: evidenceSummary.misses,
      reusedPixelAudits: evidenceSummary.reusedPixelAudits,
      reusedMotionAudits: evidenceSummary.reusedMotionAudits,
      failedEvidenceReused: evidenceSummary.failedEvidenceReused.length,
      invalidatedCount: evidenceSummary.invalidatedCount,
      lookupSeconds: evidenceSummary.lookupSeconds,
    },
    totalVerifySec: totalSec,
    groupedErrors: errorSummary.groupedErrorCount,
    errorSummaryPath: summaryPath,
  }),
);

if (failed.length) {
  console.error(formatCompactErrorStderr(errorSummary, summaryPath));
  process.exitCode = 1;
}
console.log(path.join(qa, 'report.json'));
