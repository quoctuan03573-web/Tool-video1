import {normalizeCompactPlan} from './ai-context.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {configureVideoTemp} from './video-workspace.mjs';
import {applyDeterministicRepairPass, serializeFactsSnapshot} from '../src/templates/creative/synthetic/repairEngine.mjs';
import {buildErrorSummary, buildTargetedRepairFeedback} from './verify-qa-utils.mjs';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_ATTEMPTS = 3;

function hashFacts(plan) {
  return createHash('sha256').update(serializeFactsSnapshot(plan)).digest('hex');
}

function collectErrors(videoBase) {
  const qaChart = path.join(videoBase, '.work/qa/chart');
  const read = p => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null);
  const summary = read(path.join(qaChart, 'error-summary.json'));
  const report = read(path.join(qaChart, 'report.json'));
  const motion = read(path.join(qaChart, 'actual-motion.json'));
  const story = read(path.join(qaChart, 'story-audit.json'));
  const mp4 = read(path.join(qaChart, 'mp4-audit.json'));

  const errors = [];
  if (summary?.groups?.length) {
    for (const g of summary.groups) {
      errors.push({
        source: 'summary',
        scene: g.scene,
        kind: g.kind,
        component: g.component,
        withText: g.withText,
        start: g.startTime,
        end: g.endTime,
        occurrenceCount: g.occurrenceCount,
      });
    }
  } else {
    for (const r of report?.results ?? []) {
      if (r.status === 'failed') {
        for (const iss of r.issues ?? []) errors.push({source: 'dom', scene: r.scene, kind: iss.kind, component: iss.component});
        if (r.error) errors.push({source: 'render', scene: r.scene, kind: r.error});
      }
    }
    for (const s of motion?.scenes ?? []) {
      for (const st of s.stalledIntervals ?? []) {
        errors.push({source: 'motion', scene: s.scene, kind: 'ACTUAL_VISUAL_STALL', start: st.start, end: st.end});
      }
    }
    for (const bgf of [...(motion?.backgroundAudit?.failures ?? []), ...(mp4?.bgFailures ?? [])]) {
      errors.push({source: 'background', scene: bgf.scene ?? bgf.clip, kind: 'BACKGROUND_PAPER_FAILURE'});
    }
    for (const tf of [...(motion?.transitionAudit?.transitions ?? []).filter(t => t.status !== 'passed'), ...(mp4?.transitionFailures ?? [])]) {
      errors.push({source: 'transition', scene: tf.scene ?? tf.clip, kind: 'SCENE_TRANSITION_FAILURE'});
    }
  }
  for (const si of story?.issues ?? []) {
    if (si.severity === 'error') errors.push({source: 'story', scene: si.scene, kind: si.code, target: si.target});
  }
  return errors;
}

export function runAutoRepair(videoBase, slug) {
  const planPath = fs.existsSync(path.join(videoBase, 'config/chart-plan.json'))
    ? path.join(videoBase, 'config/chart-plan.json')
    : path.join(videoBase, 'config/chart-resolved.json');
  if (!fs.existsSync(planPath)) throw Error('REPAIR_PLAN_MISSING: ' + planPath);

  const initialPlan = normalizeCompactPlan(JSON.parse(fs.readFileSync(planPath, 'utf8').replace(/^\uFEFF/, '')));
  const originalFactHash = hashFacts(initialPlan);
  const repairLog = [];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const errors = collectErrors(videoBase);
    if (!errors.length) {
      break;
    }
    const currentPlan = normalizeCompactPlan(JSON.parse(fs.readFileSync(planPath, 'utf8').replace(/^\uFEFF/, '')));
    const {repairedPlan, actions} = applyDeterministicRepairPass(currentPlan, errors);

    if (hashFacts(repairedPlan) !== originalFactHash) {
      throw Error('FACT_IMMUTABILITY_VIOLATION: automated repair attempted to alter verified facts!');
    }
    if (!actions.length) {
      // Write targeted repair-feedback.json so AI receives ONLY failing scenes + compact summary
      const qaChart = path.join(videoBase, '.work/qa/chart');
      const summaryPath = path.join(qaChart, 'error-summary.json');
      const existingSummary = fs.existsSync(summaryPath)
        ? JSON.parse(fs.readFileSync(summaryPath, 'utf8'))
        : buildErrorSummary([], {plan: currentPlan, extraErrors: errors});
      const feedbackPath = path.join(qaChart, 'repair-feedback.json');
      fs.writeFileSync(feedbackPath, JSON.stringify(buildTargetedRepairFeedback(currentPlan, existingSummary), null, 2));
      repairLog.push({attempt, status: 'halted-no-deterministic-fix', errorCount: errors.length, repairFeedbackPath: feedbackPath});
      break;
    }

    fs.writeFileSync(planPath, JSON.stringify(repairedPlan, null, 2));
    const prep = spawnSync('node', ['scripts/synthetic.mjs', slug, '--force'], {cwd: project, encoding: 'utf8', windowsHide: true});

    // Incremental verify on modified scenes first, then fast cached full confirmation if incremental passes
    const modifiedScenes = [...new Set(actions.map(a => a.scene).filter(Boolean))];
    const verifyArgs = modifiedScenes.length
      ? ['scripts/synthetic-verify.mjs', slug, '--scene', modifiedScenes.join(',')]
      : ['scripts/synthetic-verify.mjs', slug];
    const verInc = spawnSync('node', verifyArgs, {cwd: project, encoding: 'utf8', windowsHide: true});
    let finalVerifyStatus = verInc.status;

    if (prep.status === 0 && verInc.status === 0 && modifiedScenes.length) {
      // Full confirmation pass reuses valid cache for all unchanged scenes and certifies chart-layout.json
      const verFull = spawnSync('node', ['scripts/synthetic-verify.mjs', slug], {cwd: project, encoding: 'utf8', windowsHide: true});
      finalVerifyStatus = verFull.status;
    }

    repairLog.push({
      attempt,
      modifiedScenes,
      errorsDetectedCount: errors.length,
      actionsApplied: actions,
      prepareStatus: prep.status,
      incrementalVerifyStatus: verInc.status,
      verifyStatus: finalVerifyStatus,
    });
    if (prep.status === 0 && finalVerifyStatus === 0) {
      const logFile = path.join(videoBase, '.work/qa/repair-log.json');
      fs.mkdirSync(path.dirname(logFile), {recursive: true});
      fs.writeFileSync(logFile, JSON.stringify({status: 'repaired', attempts: repairLog}, null, 2));
      return {status: 'repaired', attempts: repairLog};
    }
  }

  const logFile = path.join(videoBase, '.work/qa/repair-log.json');
  fs.mkdirSync(path.dirname(logFile), {recursive: true});
  fs.writeFileSync(logFile, JSON.stringify({status: 'unresolved', attempts: repairLog}, null, 2));
  throw Error(`AUTO_REPAIR_EXHAUSTED after ${repairLog.length} attempt(s). Inspect ${logFile} and .work/qa/chart/repair-feedback.json`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const slug = process.argv[2];
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw Error('Usage: node scripts/synthetic-repair.mjs <slug>');
  const ws = configureVideoTemp(project, slug);
  const res = runAutoRepair(ws.base, slug);
  console.log(JSON.stringify(res, null, 2));
}
