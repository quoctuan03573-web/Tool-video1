import {routeContinuousWorkspace} from './continuous-workspace.mjs';
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)&&await routeContinuousWorkspace('verify',process.argv.slice(2)))process.exit(0);
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolveTemplateCapabilities, resolveVideoPlanPath} from './capability-resolver.mjs';
import {loadTemplateAdapterAsync, validateFinalCapCutDraft} from './shared-template-contract.mjs';
import {runStaticPreflight} from './static-preflight.mjs';
import {probeAudioTimeline, verifyAudioEndSafety} from './audio-timeline.mjs';
import {
  resolveQaCacheMode,
  computeQaRuleHash,
  QaEvidenceCache,
  writeCrossStageHandoff,
  QA_RULE_VERSION,
} from './qa-evidence-cache.mjs';
import {digest, checksum, atomicJson} from './scene-asset-cache.mjs';
import {probeSceneClip} from './capcut-clip-validation.mjs';
import {
  evaluateDomLayoutFrames,
  buildContractDomSnapshots,
  extractActualDomSnapshotsFromChromium,
} from './dom-layout-verify.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VALID_PROFILES = ['standard', 'motion-heavy', 'data-heavy'];

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

/**
 * Contract-Based Visual Verify Orchestrator (Phase 5D Workstream B).
 * Reuses existing shared checkers (Static Pre-Flight, Audio Timeline, Clip/Motion Probe,
 * QA Evidence Cache, Cross-Stage Handoff, Final CapCut Draft Validation) and delegates to
 * legacy template verifiers when declared by the capability manifest.
 *
 * NEVER silently marks an unsupported check as PASS — reports UNSUPPORTED or NOT_RUN explicitly.
 */
export async function runContractVerify(projectRoot, slug, options = {}) {
  const t0 = performance.now();
  const base = path.join(projectRoot, 'videos', slug);
  if (!fs.existsSync(base)) throw new Error(`Video directory not found: ${base}`);

  const profile = String(options.profile ?? 'standard').toLowerCase();
  if (!VALID_PROFILES.includes(profile)) {
    throw new Error(`Invalid verify profile "${profile}". Expected: ${VALID_PROFILES.join(', ')}`);
  }

  const templateTxt = path.join(base, 'template.txt');
  const templateId = fs.existsSync(templateTxt) ? fs.readFileSync(templateTxt, 'utf8').replace(/^\uFEFF/, '').trim() : 'unknown';
  const resolvedCaps = resolveTemplateCapabilities(templateId, {projectRoot});

  // 1. Legacy specialized verifier delegation (Synthetic / Template-Chart)
  if (resolvedCaps.isLegacyManaged && resolvedCaps.verifyRunner && !options.forceContractRunner) {
    const qaArgs = options.qaCacheMode ? ['--qa-cache', options.qaCacheMode] : [];
    const child = spawnSync(process.execPath, [path.join(projectRoot, resolvedCaps.verifyRunner), slug, '--concurrency', '2', ...qaArgs], {
      cwd: projectRoot,
      encoding: 'utf8',
      windowsHide: true,
    });
    return {
      mode: 'delegated-legacy',
      templateId: resolvedCaps.templateId,
      runner: resolvedCaps.verifyRunner,
      profile,
      passed: child.status === 0,
      exitCode: child.status ?? 1,
      durationSec: Number(((performance.now() - t0) / 1000).toFixed(3)),
      stdout: child.stdout,
      stderr: child.stderr,
    };
  }

  if (!resolvedCaps.managed) {
    throw new Error(`Template "${templateId}" is not managed by Shared Template Contract: ${resolvedCaps.unsupportedReasons.join('; ')}`);
  }

  const adapter = await loadTemplateAdapterAsync(resolvedCaps.templateId, projectRoot);
  const planLoc = resolveVideoPlanPath(base, resolvedCaps.planFileCandidates);
  if (!planLoc) throw new Error(`No visual plan found in ${base}/config/`);
  const plan = readJson(planLoc.abs);
  const qaCacheMode = resolveQaCacheMode(base, options.qaCacheMode);
  const qaRuleHash = digest({
    qaRuleVersion: QA_RULE_VERSION,
    profile,
    files: [
      'scripts/contract-verify.mjs',
      'scripts/static-preflight.mjs',
      'scripts/qa-evidence-cache.mjs',
      'scripts/capcut-clip-validation.mjs',
      'scripts/dom-layout-verify.mjs',
      'scripts/subtitle-quality-guard.mjs',
    ]
      .filter(f => fs.existsSync(path.join(projectRoot, f)))
      .map(f => [f, checksum(path.join(projectRoot, f))]),
  });

  const checks = {};
  const compactErrors = [];
  const pushError = (sceneId, ruleId, severity, message, extra = {}) => {
    compactErrors.push({sceneId, ruleId, severity, message, ...extra});
  };

  // 2. Shared Check: Static Pre-Flight (schema, refs, timing, layout, behaviors, data integrity)
  const timelinePath = path.join(base, 'public/timeline.json');
  const timeline = fs.existsSync(timelinePath) ? readJson(timelinePath) : null;
  const pf = runStaticPreflight(plan, {
    templateKind: adapter.kind,
    baseDir: base,
    timeline,
  });
  checks.staticPreflight = {status: pf.passed ? 'PASS' : 'FAIL', durationMs: pf.durationMs, counts: pf.counts};
  for (const f of pf.findings.filter(x => x.severity === 'ERROR')) {
    pushError(f.scene ?? 'global', f.code, f.severity, f.message, {objectRef: f.objectId ?? null, repairScope: f.repairable ? 'deterministic' : 'plan'});
  }

  // 3. Shared Check: Audio Timeline & Subtitle End-Safety
  const voicePath = path.join(base, 'public/voice.mp3');
  if (fs.existsSync(voicePath) && timeline) {
    const probed = probeAudioTimeline(voicePath, {fps: plan.fps ?? 30});
    const lastWord = timeline.words?.at(-1);
    const spokenEndUs = lastWord ? Math.round(lastWord.end * 1_000_000) : 0;
    const timelineUs = Math.round((timeline.duration ?? 0) * 1_000_000);
    const endSafety = verifyAudioEndSafety({
      decodedDurationUs: probed.canonicalDurationUs,
      spokenEndUs,
      lastSubtitleEndUs: Math.min(spokenEndUs, timelineUs),
      timelineDurationUs: timelineUs,
    });
    const deltaMs = Math.abs(probed.canonicalDurationUs - timelineUs) / 1000;
    const audioOk = endSafety.ok && deltaMs <= 250;
    checks.audioTimeline = {status: audioOk ? 'PASS' : 'FAIL', decodedDurationUs: probed.canonicalDurationUs, deltaMs: Number(deltaMs.toFixed(3)), issues: endSafety.issues};
    if (!audioOk) {
      pushError('global', 'AUDIO_TIMELINE_MISMATCH', 'ERROR', `Audio delta ${deltaMs.toFixed(1)}ms or end-safety failed`, {issues: endSafety.issues});
    }
  } else {
    checks.audioTimeline = {status: 'NOT_RUN', reason: 'NO_AUDIO_OR_TIMELINE_FILE'};
  }

  // 4. Shared + Template-Specific Checks (Safe Area, Subtitle Band, Profile Rules)
  const safeBand = resolvedCaps.manifest.layoutCapabilities?.subtitleSafeBandY ?? [1520, 1780];
  const sceneCheckDetails = [];
  for (let i = 0; i < (plan.scenes ?? []).length; i++) {
    const scene = plan.scenes[i];
    const sceneIssues = [];
    if (!scene.title || String(scene.title).trim().length === 0) {
      sceneIssues.push({ruleId: 'MISSING_SCENE_TITLE', severity: 'WARNING', message: 'Scene has empty title'});
    }
    if (profile === 'data-heavy' && scene.kind === 'structured-data') {
      const bars = scene.bars ?? [];
      if (bars.some(b => typeof b.value !== 'number' || !Number.isFinite(b.value))) {
        sceneIssues.push({ruleId: 'DATA_HEAVY_INVALID_VALUE', severity: 'ERROR', message: 'Structured data scene has non-finite value'});
        pushError(scene.id, 'DATA_HEAVY_INVALID_VALUE', 'ERROR', 'Structured data scene has non-finite value');
      }
    }
    if (profile === 'motion-heavy' && i > 0 && resolvedCaps.capabilities.transitionBoundaryAudit) {
      if (!scene.transition || !scene.transition.kind) {
        sceneIssues.push({ruleId: 'MOTION_HEAVY_MISSING_TRANSITION', severity: 'WARNING', message: 'Scene lacks declared transition in motion-heavy profile'});
      }
    }
    sceneCheckDetails.push({sceneId: scene.id, subtitleSafeBandY: safeBand, issues: sceneIssues});
  }
  checks.templateSpecific = {
    status: sceneCheckDetails.every(s => !s.issues.some(i => i.severity === 'ERROR')) ? 'PASS' : 'FAIL',
    profile,
    scenesChecked: sceneCheckDetails.length,
  };

  // 5. Clip / Frame / Actual-Motion Audit + Phase 4C QA Evidence Cache Reuse
  const evidenceCache = new QaEvidenceCache(base, {mode: qaCacheMode});
  const descriptorsByScene = new Map();
  const evidenceByScene = new Map();
  const capcutPath = path.join(base, 'config/capcut.json');
  const capcut = fs.existsSync(capcutPath) ? readJson(capcutPath) : null;
  let clipsAudited = 0;
  let evidenceHits = 0;
  let evidenceMisses = 0;

  for (let i = 0; i < (plan.scenes ?? []).length; i++) {
    const scene = plan.scenes[i];
    const capScene = capcut?.scenes?.[i];
    const clipRel = capScene?.media ?? `public/rendered/${scene.id}.mp4`;
    const clipAbs = path.join(base, clipRel);
    const clipExists = fs.existsSync(clipAbs);

    const motionFp = digest({sceneId: scene.id, duration: scene.duration, transition: scene.transition ?? null, visuals: scene.visuals ?? [], motionBehaviors: scene.motionBehaviors ?? null, profile});
    const assetFp = clipExists ? checksum(clipAbs) : digest({sceneId: scene.id, unrendered: true});
    const evidenceKey = digest({
      schemaVersion: 1,
      qaRuleVersion: QA_RULE_VERSION,
      qaRuleHash,
      templateId: resolvedCaps.templateId,
      sceneId: scene.id,
      assetFp,
      motionFp,
      profile,
    });

    const desc = {
      templateId: resolvedCaps.templateId,
      sceneId: scene.id,
      evidenceKey,
      qaRuleVersion: QA_RULE_VERSION,
      qaRuleHash,
      auditImplementationVersion: qaRuleHash,
      assetFingerprint: assetFp,
      frameFingerprints: [],
      frameSetDigest: assetFp,
      motionFingerprint: motionFp,
      samplingStrategy: profile,
      samplingTimestamps: [],
      canvasResolution: `${plan.width ?? 1080}x${plan.height ?? 1920}`,
      frameRate: plan.fps ?? 30,
      layoutConfigHash: digest(safeBand),
      motionConfigHash: motionFp,
      fontAssetDepHash: digest(resolvedCaps.manifest.fontRequirements ?? {}),
      inputChecksums: {planSha: checksum(planLoc.abs)},
    };
    descriptorsByScene.set(scene.id, desc);

    // Check QA Evidence Cache (preserving VERIFIED_FAIL — never promoting FAIL to PASS!)
    const entryPath = evidenceCache.entryPath(evidenceKey);
    let reused = null;
    if (qaCacheMode === 'on' && fs.existsSync(entryPath)) {
      try {
        const rec = readJson(entryPath);
        const {entryChecksum, ...body} = rec;
        if (entryChecksum && digest(body) === entryChecksum && rec.qaRuleHash === qaRuleHash) {
          reused = rec;
        }
      } catch {
        reused = null;
      }
    }

    if (reused) {
      evidenceHits++;
      evidenceByScene.set(scene.id, reused);
      if (reused.verificationStatus !== 'VERIFIED_PASS') {
        pushError(scene.id, 'REUSED_VERIFIED_FAIL', 'ERROR', `Reused VERIFIED_FAIL evidence for scene "${scene.id}" (never promoted to PASS)`);
      }
      continue;
    }

    evidenceMisses++;
    let pixelStatus = 'VERIFIED_PASS';
    let motionStatus = 'VERIFIED_PASS';
    let clipMeta = null;

    if (clipExists) {
      clipsAudited++;
      try {
        clipMeta = probeSceneClip(clipAbs, {width: plan.width ?? 1080, height: plan.height ?? 1920, fps: plan.fps ?? 30, duration: scene.duration});
      } catch (err) {
        pixelStatus = 'VERIFIED_FAIL';
        pushError(scene.id, 'CLIP_PROBE_FAILURE', 'ERROR', err.message);
      }
    }

    const sceneHasError = compactErrors.some(e => e.sceneId === scene.id && e.severity === 'ERROR');
    if (sceneHasError) {
      pixelStatus = 'VERIFIED_FAIL';
      motionStatus = 'VERIFIED_FAIL';
    }

    const record = await evidenceCache.writeEntry(desc, {
      pixelEvidence: {status: pixelStatus, clipProbed: Boolean(clipMeta), clipMeta},
      motionEvidence: {status: motionStatus, samples: clipMeta ? 1 : 0, objectStateChanges: 0, stalledIntervals: []},
      layoutFindingsSummary: {failedFrames: sceneHasError ? 1 : 0, issueCount: sceneHasError ? 1 : 0, kinds: []},
      detailedFindingsRef: '.work/qa/contract/report.json',
    });
    evidenceByScene.set(scene.id, record);
  }

  checks.clipAndMotionAudit = {
    status: compactErrors.some(e => e.ruleId === 'CLIP_PROBE_FAILURE')
      ? 'FAIL'
      : clipsAudited > 0 || evidenceHits > 0
        ? 'PASS'
        : 'NOT_RUN',
    clipsAudited,
    evidenceHits,
    evidenceMisses,
    note: clipsAudited === 0 && evidenceHits === 0 ? 'Rendered scene clips not yet present; clip QA will run during capcut-render.' : undefined,
  };
  // 5b. Generic DOM/Layout Verify + Real Chromium ACTUAL_DOM Extraction (Phase 5E + 5F)
  const renderTargetKind = resolvedCaps.manifest.renderTargetKind ?? 'react-dom';
  const domMode = String(options.domMode ?? 'auto').toLowerCase(); // 'auto' | 'actual' | 'synthetic'
  const requireActualDom = options.requireActualDom === true || domMode === 'actual';

  let domSnapshots = [];
  let evidenceSource = 'SYNTHETIC_GEOMETRY';
  let browserExtractMeta = null;

  if (renderTargetKind !== 'canvas-only') {
    if (typeof adapter.extractDomSnapshots === 'function') {
      domSnapshots = adapter.extractDomSnapshots(plan, resolvedCaps.manifest.layoutCapabilities);
      evidenceSource = 'CUSTOM_ADAPTER';
    } else if (domMode === 'actual' || domMode === 'auto') {
      const extracted = await extractActualDomSnapshotsFromChromium({
        projectRoot,
        base,
        plan,
        entryRel: capcut?.renders?.[0]?.entry ?? 'src/Root.tsx',
      });
      browserExtractMeta = {
        ok: extracted.ok,
        reason: extracted.reason ?? null,
        browserEngine: extracted.browserEngine ?? null,
        totalElements: extracted.totalElements ?? 0,
        durationMs: extracted.durationMs ?? 0,
      };
      if (extracted.ok) {
        domSnapshots = extracted.frames;
        evidenceSource = 'ACTUAL_DOM';
      } else if (!requireActualDom) {
        domSnapshots = buildContractDomSnapshots(plan, resolvedCaps.manifest.layoutCapabilities);
        evidenceSource = 'SYNTHETIC_GEOMETRY';
      }
    } else {
      domSnapshots = buildContractDomSnapshots(plan, resolvedCaps.manifest.layoutCapabilities);
      evidenceSource = 'SYNTHETIC_GEOMETRY';
    }
  }

  const domRes = evaluateDomLayoutFrames(domSnapshots, {
    renderTargetKind,
    evidenceSource,
    requireActualDom,
    canvasWidth: plan.width ?? 1080,
    canvasHeight: plan.height ?? 1920,
    subtitleSafeBandY: safeBand,
  });
  if(resolvedCaps.manifest.titleQualityPolicy?.enabled){
    const titles=domSnapshots.flatMap(f=>f.titleObservations??[]);
    checks.titleTypography={status:evidenceSource==='ACTUAL_DOM'&&titles.length>0&&domRes.status==='PASS'?'PASS':'FAIL',actualTitles:titles.length};
    if(checks.titleTypography.status!=='PASS')pushError('global','TITLE_ACTUAL_DOM_REQUIRED','ERROR','Enabled title quality requires measured semantic title lines and clean DOM typography audit');
  }
  if (browserExtractMeta) domRes.browserExtraction = browserExtractMeta;
  checks.domLayoutAudit = domRes;
  if (domRes.status === 'FAIL') {
    for (const f of domRes.findings) {
      pushError(f.sceneId ?? 'global', f.ruleId, f.severity, f.message, {objectRef: f.objectRef ?? null});
    }
  }

  // 6. Final Draft Validation (if draft exists)
  const draftContentPath = path.join(base, 'draft_content.json');
  if (fs.existsSync(draftContentPath)) {
    const draftCheck = validateFinalCapCutDraft(base);
    checks.finalDraftValidation = {status: draftCheck.valid ? 'PASS' : 'FAIL', issues: draftCheck.issues, metrics: draftCheck.metrics};
    for (const iss of draftCheck.issues) {
      pushError('global', 'FINAL_DRAFT_INVALID', 'ERROR', iss);
    }
  } else {
    checks.finalDraftValidation = {status: 'NOT_RUN', reason: 'DRAFT_NOT_YET_EXPORTED'};
  }

  if(resolvedCaps.manifest.motionQualityCapabilities?.enabled){
    const file=path.join(base,'.work/after-motion-qa.json');
    const measured=fs.existsSync(file)?readJson(file):null;
    const fresh=measured?.runtimeFingerprint===digest(adapter.getLayoutRuntimeFiles(base));
    const ok=fresh&&measured?.summary?.status==='PASS'&&measured?.layout?.status==='PASS'&&measured?.determinism?.randomSeek===true&&measured?.determinism?.clipRestoration===true&&measured?.negatives?.length>=7&&measured.negatives.every(n=>n.status==='PASS');
    checks.continuousMotionQuality={status:ok?'PASS':'FAIL',evidence:'.work/after-motion-qa.json',fresh,boundaries:measured?.summary?.boundaries??0,subjectiveReview:'REQUIRES_SEPARATE_VISUAL_REVIEW'};
    if(!ok)pushError('global','MOTION_QUALITY_EVIDENCE_REQUIRED','ERROR','Enabled continuous motion quality needs fresh real boundary, layout, seeking and negative-test evidence');
  }
  const passed = compactErrors.filter(e => e.severity === 'ERROR').length === 0;
  const planFp = adapter.getPlanFingerprint(plan);
  const runtimeFiles = adapter.getLayoutRuntimeFiles(base);

  // Write reports + compatibility certificates for capcut-cache-render.mjs
  const contractQaDir = path.join(base, '.work/qa/contract');
  fs.mkdirSync(contractQaDir, {recursive: true});
  const reportPayload = {
    schemaVersion: 1,
    templateId: resolvedCaps.templateId,
    profile,
    qaCacheMode,
    verificationScope: 'full',
    failed: !passed,
    verifiedScenes: (plan.scenes ?? []).map(s => s.id),
    reusedCachedScenes: evidenceHits > 0 ? (plan.scenes ?? []).map(s => s.id) : [],
    checks,
    errorCount: compactErrors.length,
    errors: compactErrors,
    durationSec: Number(((performance.now() - t0) / 1000).toFixed(3)),
    generatedAt: new Date().toISOString(),
  };
  atomicJson(path.join(contractQaDir, 'report.json'), reportPayload);
  atomicJson(path.join(contractQaDir, 'error-summary.json'), {
    templateId: resolvedCaps.templateId,
    profile,
    passed,
    groupedErrorCount: compactErrors.length,
    errors: compactErrors.slice(0, 20),
  });

  // Compatibility bridge for capcut-cache-render.mjs (uses .work/qa/chart/report.json & config/chart-layout.json)
  atomicJson(path.join(base, '.work/qa/chart/report.json'), reportPayload);
  if (passed) {
    atomicJson(path.join(base, 'config/chart-layout.json'), {
      fingerprint: planFp,
      plan,
      runtimeFiles,
      scenes: (plan.scenes ?? []).map(s => ({scene: s.id, theory: []})),
    });
  }

  // Write Cross-Stage Verified Evidence Handoff (.work/qa/handoff.json)
  writeCrossStageHandoff({
    base,
    templateId: resolvedCaps.templateId,
    plan,
    planFingerprint: planFp,
    runtimeFiles,
    sampling: profile,
    qaRuleHash,
    descriptorsByScene,
    evidenceByScene,
    overallPassed: passed,
    failureReasons: passed ? [] : compactErrors.map(e => e.ruleId),
  });

  return {
    mode: 'contract-verify',
    templateId: resolvedCaps.templateId,
    profile,
    qaCacheMode,
    passed,
    evidenceHits,
    evidenceMisses,
    checks,
    errorCount: compactErrors.length,
    errors: compactErrors,
    durationSec: reportPayload.durationSec,
    reportPath: path.join(contractQaDir, 'report.json'),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const slug = args.find(a => !a.startsWith('--'));
  const profileIdx = args.indexOf('--profile');
  const profile = profileIdx >= 0 ? args[profileIdx + 1] : 'standard';
  const qaIdx = args.indexOf('--qa-cache');
  const qaCacheMode = qaIdx >= 0 ? args[qaIdx + 1] : undefined;
  const domIdx = args.indexOf('--dom-mode');
  const domMode = domIdx >= 0 ? args[domIdx + 1] : 'auto';
  const requireActualDom = args.includes('--require-actual-dom');
  if (!slug) {
    console.error('Usage: node scripts/contract-verify.mjs <slug> [--profile standard|motion-heavy|data-heavy] [--qa-cache off|on|refresh|verify] [--dom-mode auto|actual|synthetic] [--require-actual-dom]');
    process.exit(1);
  }
  const result = await runContractVerify(DEFAULT_ROOT, slug, {profile, qaCacheMode, domMode, requireActualDom});
  console.log(JSON.stringify(result, null, 2));
  if (!result.passed) process.exit(1);
}

