import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  SHARED_CONTRACT_VERSION,
  discoverTemplates,
  normalizeTemplateKey,
  validateCapabilityManifest,
  listRegisteredBehaviors,
} from './shared-template-contract.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const TEMPLATE_ALIASES = {
  clear: 'creative/illustrated-paper-clean',
  clean: 'creative/illustrated-paper-clean',
  'creative-illustrated-paper-clean': 'creative/illustrated-paper-clean',
  'illustrated-paper-clean': 'creative/illustrated-paper-clean',
  chart: 'creative/template-chart',
  'template-chart': 'creative/template-chart',
  model: 'creative/research-model-intro-flow',
  'research-model-intro-flow': 'creative/research-model-intro-flow',
  synthetic: 'creative/synthetic',
};

export function resolveTemplateAlias(templateId) {
  const key = String(templateId ?? '').trim().toLowerCase().replace(/^creative\//, '');
  return TEMPLATE_ALIASES[key] ?? normalizeTemplateKey(templateId);
}

/**
 * Lightweight, zero-Chromium, zero-Python capability resolver (< 2ms).
 * Replaces hardcoded template-name checks (e.g. `isChart || isSynthetic`) across
 * Shared Core with verified Capability Manifest + Adapter + Implementation checks.
 */
export function resolveTemplateCapabilities(templateId, options = {}) {
  const t0 = performance.now();
  const {
    projectRoot = DEFAULT_ROOT,
    exportMode = 'LEGACY',
  } = options;

  const normalizedId = resolveTemplateAlias(templateId);
  const discovered = discoverTemplates(projectRoot);
  const match = discovered.find(
    d =>
      d.manifest.templateId === normalizedId ||
      d.manifest.templateId === `creative/${normalizedId}` ||
      d.file.endsWith(`/${normalizedId}.json`) ||
      (Array.isArray(d.manifest.aliases) && d.manifest.aliases.includes(String(templateId ?? '').trim().toLowerCase())),
  );

  // Legacy / unregistered templates (e.g. spatial-flow-sfx, creative-illustrated-paper-clean)
  // are passed through cleanly without breaking backward compatibility.
  if (!match) {
    return {
      templateId: normalizedId,
      registered: false,
      managed: false,
      contractVersion: null,
      manifest: null,
      manifestPath: null,
      adapterPath: null,
      adapterAvailable: false,
      capabilities: {
        sceneAssetCache: false,
        qaEvidenceCache: false,
        crossStageHandoff: false,
        staticPreflight: false,
        contractVerify: false,
        nativeCapCutExport: false,
        customSvg: true,
        customReact: true,
      },
      motionBehaviors: {
        supported: [],
        unsupported: [],
      },
      renderPaths: ['legacy-remotion-clip'],
      verifyRunner: null,
      planFileCandidates: ['config/chart-resolved.json', 'config/plan-resolved.json', 'config/pilot-plan.json'],
      fallbackPolicy: 'legacy-passthrough',
      unsupportedReasons: [`Template "${templateId}" has no Capability Manifest under config/template-capabilities/`],
      resolutionMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  const manifest = match.manifest;
  const manifestValidation = validateCapabilityManifest(manifest);
  const unsupportedReasons = [];

  if (!manifestValidation.valid) {
    unsupportedReasons.push(...manifestValidation.errors);
  }

  // Verify adapter module actually exists on disk (never trust manifest blindly!)
  const adapterRel = manifest.exportAdapter?.module ?? null;
  const adapterAbs = adapterRel ? path.resolve(projectRoot, adapterRel) : null;
  const adapterAvailable = Boolean(adapterAbs && fs.existsSync(adapterAbs));
  if (!adapterAvailable) {
    unsupportedReasons.push(`Missing adapter implementation: ${adapterRel ?? 'unspecified'}`);
  }

  // Verify actual shared engine implementations exist on disk
  const hasSceneCacheImpl = fs.existsSync(path.join(projectRoot, 'scripts/scene-asset-cache.mjs'));
  const hasQaCacheImpl = fs.existsSync(path.join(projectRoot, 'scripts/qa-evidence-cache.mjs'));
  const hasPreflightImpl = fs.existsSync(path.join(projectRoot, 'scripts/static-preflight.mjs'));
  const hasContractVerifyImpl = fs.existsSync(path.join(projectRoot, 'scripts/contract-verify.mjs'));
  const hasCapCutDraftImpl = fs.existsSync(path.join(projectRoot, 'scripts/capcut-draft.py'));

  const legacyVerifyRel = manifest.exportAdapter?.legacyVerifyEntry ?? null;
  const hasLegacyVerify = Boolean(legacyVerifyRel && fs.existsSync(path.join(projectRoot, legacyVerifyRel)));

  // Negotiate verified capabilities against real implementations
  const sceneAssetCache = Boolean(manifest.cacheCapabilities?.sceneAssetCache && hasSceneCacheImpl && adapterAvailable && manifestValidation.valid);
  const qaEvidenceCache = Boolean(manifest.qaCapabilities?.qaEvidenceCache && hasQaCacheImpl && adapterAvailable && manifestValidation.valid);
  const crossStageHandoff = Boolean(manifest.qaCapabilities?.crossStageHandoff && qaEvidenceCache);
  const staticPreflight = Boolean(manifest.qaCapabilities?.staticPreflight && hasPreflightImpl);
  const contractVerify = Boolean((hasLegacyVerify || hasContractVerifyImpl) && adapterAvailable && manifestValidation.valid);
  let nativeCapCutExport = Boolean(
    manifest.supportedRenderTargets?.some(t => t.includes('hybrid') || t.includes('native')) && hasCapCutDraftImpl,
  );

  // Verify declared motion behaviors against live registry
  const liveBehaviors = new Set(listRegisteredBehaviors());
  const declaredBehaviors = Array.isArray(manifest.availableMotionBehaviors) ? manifest.availableMotionBehaviors : [];
  const supportedBehaviors = declaredBehaviors.filter(b => liveBehaviors.has(b));
  const unsupportedBehaviors = declaredBehaviors.filter(b => !liveBehaviors.has(b));
  if (unsupportedBehaviors.length > 0) {
    unsupportedReasons.push(`Unsupported motion behaviors: ${unsupportedBehaviors.join(', ')}`);
  }

  // Determine verify runner (legacy specialized verifier OR shared contract-verify.mjs)
  const verifyRunner = hasLegacyVerify ? legacyVerifyRel : hasContractVerifyImpl ? 'scripts/contract-verify.mjs' : null;
  const isLegacyManaged = Boolean(hasLegacyVerify);

  if (exportMode !== 'LEGACY' && !nativeCapCutExport) {
    unsupportedReasons.push(`Export mode "${exportMode}" requested but template does not support native/hybrid CapCut export`);
  }

  // Additive capability-based visual orchestration resolution (zero hardcoded template names;
  // defaults to 'scene-based' for all legacy/undeclared templates; never silently falls back on explicit request)
  const declaredOrch = manifest.visualOrchestration ?? null;
  const defaultOrchMode = declaredOrch?.mode ?? 'scene-based';
  let supportedOrchestrationModes = declaredOrch?.supportedModes ?? [defaultOrchMode];
  if(supportedOrchestrationModes.includes('continuous-canvas')&&manifest.continuousWorkspace?.enabled){const renderer=manifest.visualOrchestration?.continuousRenderer;const core=manifest.continuousWorkspace.core;if(!renderer||!core||!fs.existsSync(path.join(projectRoot,renderer))||!fs.existsSync(path.join(projectRoot,core))){unsupportedReasons.push('CONTINUOUS_IMPLEMENTATION_MISSING');supportedOrchestrationModes=supportedOrchestrationModes.filter(m=>m!=='continuous-canvas');}}
  const requestedOrchMode = options.orchestrationMode ?? null;
  if (requestedOrchMode && !supportedOrchestrationModes.includes(requestedOrchMode)) {
    unsupportedReasons.push(
      `UNSUPPORTED_ORCHESTRATION_MODE: Template "${manifest.templateId}" supports [${supportedOrchestrationModes.join(', ')}], not "${requestedOrchMode}".`,
    );
  }
  const orchestrationMode =
    requestedOrchMode && supportedOrchestrationModes.includes(requestedOrchMode) ? requestedOrchMode : defaultOrchMode;
  if(orchestrationMode==='continuous-canvas'&&manifest.continuousWorkspace?.nativeObjectKeyframes===false){nativeCapCutExport=false;if(exportMode!=='LEGACY')unsupportedReasons.push('UNSUPPORTED_CONTINUOUS_NATIVE_OBJECT_EXPORT: use the verified hybrid workspace adapter');}

  return {
    templateId: manifest.templateId,
    templateVersion: manifest.templateVersion,
    registered: true,
    managed: manifestValidation.valid && adapterAvailable && unsupportedReasons.length === 0,
    isLegacyManaged,
    contractVersion: manifest.contractVersion,
    contractCompatible: manifest.contractVersion === SHARED_CONTRACT_VERSION,
    orchestrationMode,
    supportedOrchestrationModes,
    visualOrchestration: declaredOrch ?? {
      mode: 'scene-based',
      supportedModes: ['scene-based'],
      persistentObjects: false,
      inPlaceTransitions: false,
      preserveBackground: false,
    },
    manifest,
    manifestPath: match.file,
    adapterPath: adapterRel,
    adapterAvailable,
    capabilities: {
      sceneAssetCache,
      qaEvidenceCache,
      crossStageHandoff,
      staticPreflight,
      contractVerify,
      nativeCapCutExport,
      customSvg: Boolean(manifest.assetRequirements?.supportsCustomSvg ?? true),
      customReact: Boolean(manifest.assetRequirements?.supportsCustomReactComponents ?? true),
      paperRgbAudit: Boolean(manifest.qaCapabilities?.paperRgbAudit),
      transitionBoundaryAudit: Boolean(manifest.qaCapabilities?.transitionBoundaryAudit),
      actualMotionAudit: Boolean(manifest.qaCapabilities?.actualMotionAudit),
      secondaryMotionDirector: Boolean(manifest.secondaryMotionCapabilities?.supported),
    },
    motionBehaviors: {
      supported: supportedBehaviors,
      unsupported: unsupportedBehaviors,
    },
    renderPaths: manifest.supportedRenderTargets ?? ['remotion-scene-clip'],
    verifyRunner,
    planFileCandidates: ['config/chart-resolved.json', 'config/plan-resolved.json', 'config/pilot-plan.json'],
    fallbackPolicy: manifest.fallbackBehavior ?? 'creative-path-remotion-clip',
    unsupportedReasons,
    resolutionMs: Number((performance.now() - t0).toFixed(3)),
  };
}

/**
 * Resolves the active plan file for any video directory (supports legacy chart-resolved.json
 * and contract templates like pilot-plan.json / plan-resolved.json without hardcoding).
 */
export function resolveVideoPlanPath(videoDir, candidates = ['config/chart-resolved.json', 'config/plan-resolved.json', 'config/pilot-plan.json']) {
  for (const rel of candidates) {
    const abs = path.join(videoDir, rel);
    if (fs.existsSync(abs)) return {rel, abs};
  }
  return null;
}

