import fs from 'node:fs';
import path from 'node:path';
import {digest, checksum, atomicJson, localPath, withCacheLock} from './scene-asset-cache.mjs';

export const EVIDENCE_SCHEMA_VERSION = 1;
export const QA_RULE_VERSION = '4c.1';

const VALID_QA_CACHE_MODES = ['off', 'on', 'refresh', 'verify'];

function readJsonSafe(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

export function resolveQaCacheMode(base, cliOverride) {
  let configMode;
  try {
    const capcutFile = path.join(base, 'config/capcut.json');
    if (fs.existsSync(capcutFile)) {
      configMode = readJsonSafe(capcutFile)?.qaEvidenceCache?.mode;
    }
  } catch {
    configMode = undefined;
  }
  const mode = String(cliOverride ?? process.env.QA_EVIDENCE_CACHE ?? configMode ?? 'off').toLowerCase();
  if (!VALID_QA_CACHE_MODES.includes(mode)) {
    throw Error(`Invalid qa-cache mode "${mode}". Expected one of: ${VALID_QA_CACHE_MODES.join(', ')}`);
  }
  return mode;
}

export function computeAuditImplementationVersion(project, templateKind) {
  const files = [
    'scripts/qa-evidence-cache.mjs',
    'scripts/verify-qa-utils.mjs',
    `scripts/${templateKind}-verify.mjs`,
    templateKind === 'synthetic' ? 'scripts/synthetic-frame-audit.py' : 'scripts/template-chart-frame-motion.py',
    'scripts/scene-asset-cache.mjs',
  ].filter(rel => fs.existsSync(path.join(project, rel)));
  return digest(files.map(rel => [rel, checksum(path.join(project, rel))]));
}

export function computeQaRuleHash(project, templateKind) {
  const files = [
    'scripts/qa-evidence-cache.mjs',
    'scripts/verify-qa-utils.mjs',
    'scripts/scene-asset-cache.mjs',
    'scripts/capcut-clip-validation.mjs',
    `scripts/${templateKind}-verify.mjs`,
    'scripts/template-chart-source-contract.mjs',
    'scripts/synthetic-frame-audit.py',
    'scripts/template-chart-frame-motion.py',
    ...['validation.tsx', 'director.mjs', 'rhythm.mjs'].map(f => `src/templates/creative/${templateKind}/${f}`),
  ].filter(rel => fs.existsSync(path.join(project, rel)));
  return digest({
    qaRuleVersion: QA_RULE_VERSION,
    files: files.map(rel => [rel, checksum(path.join(project, rel))]),
  });
}

/**
 * Computes exact per-scene frame fingerprints from rendered PNGs on disk.
 * Returns { ok, frameFingerprints, frameSetDigest, missingFiles }.
 */
export function computeSceneFrameFingerprints(qaDir, sceneResults) {
  const ordered = [...(sceneResults ?? [])]
    .filter(r => r && r.file)
    .sort((a, b) => (a.time ?? 0) - (b.time ?? 0) || String(a.file).localeCompare(String(b.file)));
  const frameFingerprints = [];
  const missingFiles = [];
  for (const r of ordered) {
    const filePath = path.join(qaDir, r.file);
    if (!fs.existsSync(filePath)) {
      missingFiles.push(r.file);
      continue;
    }
    const sha = checksum(filePath);
    frameFingerprints.push({
      file: r.file,
      time: r.time,
      sha256: sha,
      transitionActive: Boolean(r.transitionState?.active),
      transitionKind: r.transitionState?.kind ?? null,
      outgoingRendered: Boolean(r.transitionState?.outgoingRendered),
    });
  }
  return {
    ok: missingFiles.length === 0 && frameFingerprints.length > 0,
    frameFingerprints,
    frameSetDigest: digest(frameFingerprints),
    missingFiles,
  };
}

/**
 * Computes Motion Fingerprint specifically from all inputs affecting motion & stall detection:
 * motion intent / behaviors, visuals/keyframes/objects, scene duration, transition config,
 * previous scene transition dep, director holds, spoken words in scene window, and objectStates.
 */
export function computeSceneMotionFingerprint({scene, prevScene, plan, words, sceneResults, qaRuleHash}) {
  const sceneWords = (words ?? [])
    .filter(w => w.start >= scene.start && w.start < scene.start + scene.duration)
    .map(w => ({start: w.start, end: w.end, word: w.word}));

  const objectStateSeries = [...(sceneResults ?? [])]
    .sort((a, b) => (a.time ?? 0) - (b.time ?? 0))
    .map(r => ({
      time: r.time,
      transitionState: r.transitionState ?? null,
      objectStates: r.objectStates ?? [],
    }));

  return digest({
    sceneId: scene.id,
    start: scene.start,
    duration: scene.duration,
    fps: plan.fps,
    motionBehaviors: scene.motionBehaviors ?? null,
    motionClaims: scene.motionClaims ?? null,
    transition: scene.transition ?? null,
    previousSceneTransitionDep: prevScene ? {id: prevScene.id, duration: prevScene.duration, visuals: prevScene.visuals} : null,
    holds: scene.director?.holds ?? [],
    visuals: scene.visuals ?? [],
    sceneWords,
    objectStateSeries,
    qaRuleHash,
  });
}

export function buildSceneEvidenceDescriptor({
  project,
  base,
  qaDir,
  templateKind,
  plan,
  scene,
  sceneIndex,
  subtitles,
  words,
  sampling,
  cacheKeys,
  sceneResults,
  qaRuleHash,
  auditImplVersion,
}) {
  const prevScene = sceneIndex > 0 ? plan.scenes[sceneIndex - 1] : null;
  const frames = computeSceneFrameFingerprints(qaDir, sceneResults);
  const motionFingerprint = computeSceneMotionFingerprint({scene, prevScene, plan, words, sceneResults, qaRuleHash});
  const overlappingSubtitles = (subtitles ?? []).filter(
    g => g.start < scene.start + scene.duration && g.end > scene.start,
  );
  const layoutConfigHash = digest({
    sceneId: scene.id,
    width: plan.width,
    height: plan.height,
    theme: plan.theme ?? null,
    title: scene.title,
    titleStyle: scene.titleStyle ?? null,
    overlappingSubtitles,
  });
  const motionConfigHash = digest({
    fps: plan.fps,
    duration: scene.duration,
    holds: scene.director?.holds ?? [],
    transition: scene.transition ?? null,
  });
  const assetFingerprint = cacheKeys.sceneHashes[scene.id];
  const fontAssetDepHash = cacheKeys.globalHash;

  const evidenceKey = digest({
    schemaVersion: EVIDENCE_SCHEMA_VERSION,
    qaRuleVersion: QA_RULE_VERSION,
    auditImplVersion,
    templateId: plan.template,
    sceneId: scene.id,
    assetFingerprint,
    frameSetDigest: frames.frameSetDigest,
    motionFingerprint,
    samplingStrategy: sampling,
    canvasResolution: {width: plan.width, height: plan.height},
    frameRate: plan.fps,
    layoutConfigHash,
    motionConfigHash,
    fontAssetDepHash,
    qaRuleHash,
  });

  return {
    evidenceKey,
    sceneId: scene.id,
    templateId: plan.template,
    qaRuleVersion: QA_RULE_VERSION,
    auditImplementationVersion: auditImplVersion,
    assetFingerprint,
    frameFingerprints: frames.frameFingerprints,
    frameSetDigest: frames.frameSetDigest,
    framesOk: frames.ok,
    missingFiles: frames.missingFiles,
    motionFingerprint,
    samplingStrategy: sampling,
    samplingTimestamps: frames.frameFingerprints.map(f => f.time),
    canvasResolution: {width: plan.width, height: plan.height},
    frameRate: plan.fps,
    layoutConfigHash,
    motionConfigHash,
    fontAssetDepHash,
    qaRuleHash,
    inputChecksums: {
      globalHash: cacheKeys.globalHash,
      sceneHash: cacheKeys.sceneHashes[scene.id],
      qaRuleHash,
      frameSetDigest: frames.frameSetDigest,
      motionFingerprint,
    },
  };
}

export class QaEvidenceCache {
  constructor(base, {mode = 'off'} = {}) {
    this.base = path.resolve(base);
    this.mode = mode;
    this.root = localPath(this.base, '.work/qa/evidence');
    this.entriesDir = localPath(this.base, '.work/qa/evidence/entries');
    fs.mkdirSync(this.entriesDir, {recursive: true});
    this.diagnostics = {
      mode,
      lookupSeconds: 0,
      hits: 0,
      misses: 0,
      reusedPixelAudits: 0,
      reusedMotionAudits: 0,
      recomputedScenes: [],
      reusedScenes: [],
      failedEvidenceReused: [],
      invalidatedCount: 0,
      invalidationReasons: [],
    };
  }

  entryPath(evidenceKey) {
    if (!/^[a-f0-9]{64}$/.test(evidenceKey)) throw Error('Invalid QA evidence key');
    return localPath(this.base, `.work/qa/evidence/entries/${evidenceKey}.json`);
  }

  /**
   * Inspects a single scene's QA evidence record.
   * Returns { state: 'VERIFIED_PASS'|'VERIFIED_FAIL'|'INVALID'|'UNVERIFIED', reason, entry }.
   */
  inspect(descriptor) {
    const t0 = performance.now();
    try {
      if (!descriptor.framesOk) {
        return {state: 'INVALID', reason: 'MISSING_FRAME_FILES', entry: null};
      }
      const file = this.entryPath(descriptor.evidenceKey);
      if (!fs.existsSync(file)) {
        return {state: 'UNVERIFIED', reason: 'NOT_FOUND', entry: null};
      }
      let entry;
      try {
        entry = readJsonSafe(file);
      } catch {
        return {state: 'INVALID', reason: 'CORRUPT_JSON', entry: null};
      }
      if (!entry || typeof entry !== 'object') {
        return {state: 'INVALID', reason: 'MALFORMED_ENTRY', entry: null};
      }
      // Verify self-integrity checksum
      const {entryChecksum, ...withoutChecksum} = entry;
      if (!entryChecksum || digest(withoutChecksum) !== entryChecksum) {
        return {state: 'INVALID', reason: 'ENTRY_CHECKSUM_MISMATCH', entry: null};
      }
      // Verify schema, rule version, implementation, and exact dependency fingerprints
      if (entry.schemaVersion !== EVIDENCE_SCHEMA_VERSION) {
        return {state: 'INVALID', reason: 'SCHEMA_VERSION_MISMATCH', entry: null};
      }
      if (entry.qaRuleVersion !== QA_RULE_VERSION || entry.qaRuleHash !== descriptor.qaRuleHash) {
        return {state: 'INVALID', reason: 'QA_RULE_CHANGED', entry: null};
      }
      if (entry.auditImplementationVersion !== descriptor.auditImplementationVersion) {
        return {state: 'INVALID', reason: 'AUDIT_IMPL_CHANGED', entry: null};
      }
      if (entry.sceneId !== descriptor.sceneId || entry.templateId !== descriptor.templateId) {
        return {state: 'INVALID', reason: 'SCENE_OR_TEMPLATE_MISMATCH', entry: null};
      }
      if (entry.assetFingerprint !== descriptor.assetFingerprint) {
        return {state: 'INVALID', reason: 'ASSET_FINGERPRINT_CHANGED', entry: null};
      }
      if (entry.frameSetDigest !== descriptor.frameSetDigest) {
        return {state: 'INVALID', reason: 'FRAME_SET_CHANGED', entry: null};
      }
      if (entry.motionFingerprint !== descriptor.motionFingerprint) {
        return {state: 'INVALID', reason: 'MOTION_FINGERPRINT_CHANGED', entry: null};
      }
      if (
        entry.samplingStrategy !== descriptor.samplingStrategy ||
        entry.frameRate !== descriptor.frameRate ||
        entry.canvasResolution?.width !== descriptor.canvasResolution.width ||
        entry.canvasResolution?.height !== descriptor.canvasResolution.height
      ) {
        return {state: 'INVALID', reason: 'SAMPLING_OR_CANVAS_CHANGED', entry: null};
      }
      if (!entry.pixelEvidence || !entry.motionEvidence) {
        return {state: 'INVALID', reason: 'INCOMPLETE_EVIDENCE', entry: null};
      }
      const status = entry.verificationStatus;
      if (status !== 'VERIFIED_PASS' && status !== 'VERIFIED_FAIL') {
        return {state: 'INVALID', reason: 'UNVERIFIED_STATUS', entry: null};
      }
      return {state: status, reason: null, entry};
    } finally {
      this.diagnostics.lookupSeconds += (performance.now() - t0) / 1000;
    }
  }

  /**
   * Atomically writes and verifies a QA evidence record under a per-key lock.
   */
  async writeEntry(descriptor, {pixelEvidence, motionEvidence, layoutFindingsSummary, detailedFindingsRef}) {
    const verificationStatus =
      pixelEvidence.status === 'VERIFIED_PASS' &&
      motionEvidence.status === 'VERIFIED_PASS' &&
      (layoutFindingsSummary?.failedFrames ?? 0) === 0
        ? 'VERIFIED_PASS'
        : 'VERIFIED_FAIL';

    const body = {
      schemaVersion: EVIDENCE_SCHEMA_VERSION,
      qaRuleVersion: descriptor.qaRuleVersion,
      auditImplementationVersion: descriptor.auditImplementationVersion,
      templateId: descriptor.templateId,
      sceneId: descriptor.sceneId,
      evidenceKey: descriptor.evidenceKey,
      assetFingerprint: descriptor.assetFingerprint,
      frameFingerprints: descriptor.frameFingerprints,
      frameSetDigest: descriptor.frameSetDigest,
      motionFingerprint: descriptor.motionFingerprint,
      samplingStrategy: descriptor.samplingStrategy,
      samplingTimestamps: descriptor.samplingTimestamps,
      canvasResolution: descriptor.canvasResolution,
      frameRate: descriptor.frameRate,
      layoutConfigHash: descriptor.layoutConfigHash,
      motionConfigHash: descriptor.motionConfigHash,
      fontAssetDepHash: descriptor.fontAssetDepHash,
      qaRuleHash: descriptor.qaRuleHash,
      verificationStatus,
      pixelEvidence,
      motionEvidence,
      layoutFindingsSummary,
      detailedFindingsRef,
      inputChecksums: descriptor.inputChecksums,
      createdAt: new Date().toISOString(),
    };
    const record = {...body, entryChecksum: digest(body)};
    const dest = this.entryPath(descriptor.evidenceKey);

    await withCacheLock(this.base, digest('qa-evidence:' + descriptor.evidenceKey), async () => {
      atomicJson(dest, record);
      // Verify written record integrity immediately after atomic promotion
      const verifyRead = readJsonSafe(dest);
      if (verifyRead.entryChecksum !== record.entryChecksum) {
        throw Error('QA_EVIDENCE_WRITE_VERIFY_FAILED: ' + descriptor.sceneId);
      }
    });

    return record;
  }

  writeDiagnosticsSummary() {
    const out = {
      schemaVersion: EVIDENCE_SCHEMA_VERSION,
      qaRuleVersion: QA_RULE_VERSION,
      ...this.diagnostics,
      lookupSeconds: Number(this.diagnostics.lookupSeconds.toFixed(4)),
      generatedAt: new Date().toISOString(),
    };
    atomicJson(localPath(this.base, '.work/qa/evidence/summary.json'), out);
    return out;
  }
}

/**
 * Merges per-scene pixel & motion evidence (from cache + fresh Python audit) into the exact
 * canonical actual-motion.json payload expected by Synthetic and Template-Chart.
 */
export function mergeSyntheticActualMotion(plan, availableSceneIds, evidenceByScene) {
  const scenes = [];
  const bgFailures = [];
  const transitionReports = [];
  const transitionFailures = [];
  let bgSamplesChecked = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  const stalledFailures = [];

  for (const [sceneIndex, scene] of plan.scenes.entries()) {
    if (!availableSceneIds.includes(scene.id)) continue;
    const ev = evidenceByScene.get(scene.id);
    if (!ev) throw Error('MISSING_MERGED_EVIDENCE_FOR_SCENE: ' + scene.id);

    const p = ev.pixelEvidence;
    const m = ev.motionEvidence;

    bgSamplesChecked += p.bgSamplesChecked ?? 0;
    if (Array.isArray(p.bgRgbSum) && p.bgRgbSum.length === 3) {
      sumR += p.bgRgbSum[0];
      sumG += p.bgRgbSum[1];
      sumB += p.bgRgbSum[2];
    }
    for (const f of p.bgFailures ?? []) bgFailures.push(f);

    if (sceneIndex > 0 && p.transitionReport) {
      transitionReports.push(p.transitionReport);
      if (p.transitionReport.status !== 'passed') transitionFailures.push(p.transitionReport);
    }

    scenes.push({
      scene: scene.id,
      samples: m.samples,
      objectStateChanges: m.objectStateChanges,
      stalledIntervals: m.stalledIntervals ?? [],
      continuityReview: m.continuityReview ?? [],
    });
    stalledFailures.push(...(m.stalledIntervals ?? []));
  }

  const meanRgb =
    bgSamplesChecked > 0
      ? [
          Number((sumR / bgSamplesChecked).toFixed(1)),
          Number((sumG / bgSamplesChecked).toFixed(1)),
          Number((sumB / bgSamplesChecked).toFixed(1)),
        ]
      : [0, 0, 0];

  const payload = {
    automaticPixelCheckOnly: false,
    combinedPixelAndObjectAudit: true,
    semanticReviewRequired: true,
    backgroundAudit: {
      status: bgFailures.length === 0 ? 'passed' : 'failed',
      samplesChecked: bgSamplesChecked,
      meanPaperRgb: meanRgb,
      warmDeltaRMinusB: Number((meanRgb[0] - meanRgb[2]).toFixed(1)),
      failures: bgFailures,
    },
    transitionAudit: {
      status: transitionFailures.length === 0 ? 'passed' : 'failed',
      boundariesChecked: transitionReports.length,
      transitions: transitionReports,
    },
    scenes,
  };

  return {
    payload,
    bgFailures,
    transitionFailures,
    stalledFailures,
  };
}

export function mergeTemplateChartActualMotion(plan, availableSceneIds, evidenceByScene) {
  const scenes = [];
  const stalledFailures = [];
  for (const scene of plan.scenes) {
    if (!availableSceneIds.includes(scene.id)) continue;
    const ev = evidenceByScene.get(scene.id);
    if (!ev) throw Error('MISSING_MERGED_EVIDENCE_FOR_SCENE: ' + scene.id);
    const m = ev.motionEvidence;
    scenes.push({
      scene: scene.id,
      samples: m.samples,
      objectStateChanges: m.objectStateChanges,
      stalledIntervals: m.stalledIntervals ?? [],
      continuityReview: m.continuityReview ?? [],
    });
    stalledFailures.push(...(m.stalledIntervals ?? []));
  }
  const payload = {
    automaticPixelCheckOnly: false,
    combinedPixelAndObjectAudit: true,
    semanticReviewRequired: true,
    scenes,
  };
  return {payload, stalledFailures};
}

export const HANDOFF_SCHEMA_VERSION = 1;

/**
 * Writes an atomic, cryptographically verified Cross-Stage QA Evidence Handoff
 * manifest at .work/qa/handoff.json so downstream stages (capcut-render) can
 * verify and reuse per-scene visual/pixel/motion/transition/layout QA without
 * re-running duplicate Chromium verification.
 *
 * NEVER promotes FAIL to PASS: if overallPassed is false, writes status='VERIFIED_FAIL'.
 */
export function writeCrossStageHandoff({
  base,
  runId,
  templateId,
  plan,
  planFingerprint,
  runtimeFiles,
  sampling,
  qaRuleHash,
  qaRuleVersion = QA_RULE_VERSION,
  descriptorsByScene,
  evidenceByScene,
  overallPassed,
  failureReasons = [],
}) {
  const scenes = [];
  for (const scene of plan.scenes ?? []) {
    const desc = descriptorsByScene?.get(scene.id) ?? null;
    const ev = evidenceByScene?.get(scene.id) ?? null;
    const status =
      ev?.verificationStatus ??
      (ev?.pixelEvidence?.status === 'VERIFIED_PASS' && ev?.motionEvidence?.status === 'VERIFIED_PASS'
        ? 'VERIFIED_PASS'
        : 'VERIFIED_FAIL');
    scenes.push({
      sceneId: scene.id,
      evidenceKey: desc?.evidenceKey ?? ev?.evidenceKey ?? null,
      entryChecksum: ev?.entryChecksum ?? null,
      assetFingerprint: desc?.assetFingerprint ?? ev?.assetFingerprint ?? null,
      motionFingerprint: desc?.motionFingerprint ?? ev?.motionFingerprint ?? null,
      frameSetDigest: desc?.frameSetDigest ?? ev?.frameSetDigest ?? null,
      transitionKind: scene.transition?.kind ?? null,
      status,
    });
  }

  const allScenesPass = scenes.length === (plan.scenes?.length ?? 0) && scenes.every(s => s.status === 'VERIFIED_PASS');
  const verificationStatus = overallPassed && allScenesPass ? 'VERIFIED_PASS' : 'VERIFIED_FAIL';

  const body = {
    schemaVersion: HANDOFF_SCHEMA_VERSION,
    evidenceSchemaVersion: EVIDENCE_SCHEMA_VERSION,
    qaRuleVersion,
    qaRuleHash,
    runId: runId ?? digest({templateId, planFingerprint, ts: Date.now()}).slice(0, 16),
    templateId,
    planFingerprint,
    runtimeFilesHash: digest(runtimeFiles ?? {}),
    sampling: sampling ?? 'adaptive',
    verificationStatus,
    failureReasons: verificationStatus === 'VERIFIED_PASS' ? [] : failureReasons,
    sceneCount: scenes.length,
    scenes,
    createdAt: new Date().toISOString(),
  };

  const handoff = {...body, handoffChecksum: digest(body)};
  const dest = localPath(base, '.work/qa/handoff.json');
  atomicJson(dest, handoff);
  return handoff;
}

/**
 * Verifies a Cross-Stage QA Evidence Handoff fail-closed before allowing a downstream
 * stage to reuse verified scene visual/pixel/motion/transition/layout QA evidence.
 */
export function verifyCrossStageHandoff({
  base,
  templateId,
  plan,
  planFingerprint,
  runtimeFiles,
  sampling = 'adaptive',
  qaRuleHash,
  qaRuleVersion = QA_RULE_VERSION,
  requireEvidenceEntries = true,
}) {
  const t0 = performance.now();
  const finish = (valid, reason, extra = {}) => ({
    valid,
    reason,
    validationSeconds: Number(((performance.now() - t0) / 1000).toFixed(4)),
    ...extra,
  });

  const handoffPath = localPath(base, '.work/qa/handoff.json');
  if (!fs.existsSync(handoffPath)) return finish(false, 'HANDOFF_NOT_FOUND');

  let handoff;
  try {
    handoff = readJsonSafe(handoffPath);
  } catch {
    return finish(false, 'HANDOFF_CORRUPT_JSON');
  }

  const {handoffChecksum, ...body} = handoff ?? {};
  if (!handoffChecksum || digest(body) !== handoffChecksum) {
    return finish(false, 'HANDOFF_CHECKSUM_MISMATCH');
  }

  if (handoff.schemaVersion !== HANDOFF_SCHEMA_VERSION) return finish(false, 'HANDOFF_SCHEMA_VERSION_MISMATCH');
  if (handoff.evidenceSchemaVersion !== EVIDENCE_SCHEMA_VERSION) return finish(false, 'EVIDENCE_SCHEMA_VERSION_MISMATCH');
  if (handoff.qaRuleVersion !== qaRuleVersion) return finish(false, 'QA_RULE_VERSION_MISMATCH');
  if (handoff.qaRuleHash !== qaRuleHash) return finish(false, 'QA_RULE_HASH_MISMATCH');
  if (handoff.templateId !== templateId) return finish(false, 'TEMPLATE_ID_MISMATCH');
  if (handoff.sampling !== sampling) return finish(false, 'SAMPLING_CONFIG_MISMATCH');
  if (handoff.planFingerprint !== planFingerprint) return finish(false, 'PLAN_FINGERPRINT_CHANGED');
  if (handoff.runtimeFilesHash !== digest(runtimeFiles ?? {})) return finish(false, 'RUNTIME_FILES_CHANGED');

  if (handoff.verificationStatus !== 'VERIFIED_PASS') {
    return finish(false, 'PREVIOUSLY_FAILED_EVIDENCE', {
      verificationStatus: handoff.verificationStatus,
      failureReasons: handoff.failureReasons ?? [],
    });
  }

  // Verify chart-layout.json matches current plan & runtime files
  const layoutPath = localPath(base, 'config/chart-layout.json');
  if (!fs.existsSync(layoutPath)) return finish(false, 'CHART_LAYOUT_MISSING');
  let layout;
  try {
    layout = readJsonSafe(layoutPath);
  } catch {
    return finish(false, 'CHART_LAYOUT_CORRUPT');
  }
  if (layout.fingerprint !== planFingerprint) return finish(false, 'CHART_LAYOUT_FINGERPRINT_MISMATCH');
  if (digest(layout.runtimeFiles ?? {}) !== digest(runtimeFiles ?? {})) return finish(false, 'CHART_LAYOUT_RUNTIME_MISMATCH');

  // Verify scene list, transitions, and underlying Phase 4C evidence entries
  const expectedScenes = plan.scenes ?? [];
  if (!Array.isArray(handoff.scenes) || handoff.scenes.length !== expectedScenes.length) {
    return finish(false, 'SCENE_COUNT_MISMATCH');
  }

  const evidenceCache = new QaEvidenceCache(base, {mode: 'on'});
  for (let i = 0; i < expectedScenes.length; i++) {
    const expected = expectedScenes[i];
    const recorded = handoff.scenes[i];
    if (!recorded || recorded.sceneId !== expected.id) return finish(false, 'SCENE_ORDER_OR_ID_MISMATCH');
    if ((recorded.transitionKind ?? null) !== (expected.transition?.kind ?? null)) {
      return finish(false, 'TRANSITION_CHANGED');
    }
    if (recorded.status !== 'VERIFIED_PASS') return finish(false, 'SCENE_NOT_VERIFIED_PASS');

    if (requireEvidenceEntries && recorded.evidenceKey) {
      const entryPath = evidenceCache.entryPath(recorded.evidenceKey);
      if (!fs.existsSync(entryPath)) return finish(false, 'EVIDENCE_ENTRY_MISSING');
      let entry;
      try {
        entry = readJsonSafe(entryPath);
      } catch {
        return finish(false, 'EVIDENCE_ENTRY_CORRUPT');
      }
      const {entryChecksum, ...entryBody} = entry ?? {};
      if (!entryChecksum || digest(entryBody) !== entryChecksum) {
        return finish(false, 'EVIDENCE_ENTRY_CHECKSUM_MISMATCH');
      }
      if (recorded.entryChecksum && entryChecksum !== recorded.entryChecksum) {
        return finish(false, 'EVIDENCE_HANDOFF_CHECKSUM_DRIFT');
      }
      if (entry.verificationStatus !== 'VERIFIED_PASS') {
        return finish(false, 'PREVIOUSLY_FAILED_EVIDENCE');
      }
      if (entry.qaRuleHash !== qaRuleHash || entry.qaRuleVersion !== qaRuleVersion) {
        return finish(false, 'EVIDENCE_QA_RULE_MISMATCH');
      }
    }
  }

  // Verify report.json exists and reports full pass (required by capcut-cache-render clip QA ledger)
  const reportPath = localPath(base, '.work/qa/chart/report.json');
  if (!fs.existsSync(reportPath)) return finish(false, 'QA_REPORT_MISSING');
  let report;
  try {
    report = readJsonSafe(reportPath);
  } catch {
    return finish(false, 'QA_REPORT_CORRUPT');
  }
  if (report.verificationScope !== 'full' || report.failed) {
    return finish(false, 'QA_REPORT_NOT_FULL_PASS');
  }

  return finish(true, 'HANDOFF_VERIFIED', {
    handoff,
    reusedAudits: {
      sceneVisual: expectedScenes.length,
      pixel: expectedScenes.length,
      motion: expectedScenes.length,
      transition: Math.max(0, expectedScenes.length - 1),
      layout: expectedScenes.length,
    },
  });
}


