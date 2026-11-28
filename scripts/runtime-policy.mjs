import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveTemplateCapabilities } from './capability-resolver.mjs';

export const RUNTIME_POLICY_VERSION = '1.0.0';
const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Resolves orchestration mode using strict priority without hardcoding template names:
 * 1. Explicit user request (CLI flag / job request)
 * 2. Saved project configuration (videos/<slug>/video.json or plan.orchestrationMode)
 * 3. User/template production preference (manifest.visualOrchestration.preferredModeForNewJobs)
 * 4. Template default (manifest.visualOrchestration.mode)
 * 5. Legacy compatible default ('scene-based')
 */
export function resolveOrchestrationMode(options = {}) {
  const {
    templateId = 'creative/synthetic',
    explicitRequest = null,
    savedProjectMode = null,
    projectRoot = DEFAULT_ROOT,
  } = options;

  const caps = resolveTemplateCapabilities(templateId, { projectRoot });
  const supported = caps.supportedOrchestrationModes ?? ['scene-based'];
  const manifestOrch = caps.manifest?.visualOrchestration ?? {};

  const candidates = [
    { source: 'explicit-user-request', mode: explicitRequest },
    { source: 'saved-project-config', mode: savedProjectMode },
    { source: 'user-template-production-preference', mode: manifestOrch.preferredModeForNewJobs ?? null },
    { source: 'template-default', mode: manifestOrch.mode ?? null },
    { source: 'legacy-compatible-default', mode: 'scene-based' },
  ];

  const chosen = candidates.find(c => c.mode && typeof c.mode === 'string') ?? {
    source: 'legacy-compatible-default',
    mode: 'scene-based',
  };

  if (!supported.includes(chosen.mode)) {
    return {
      ok: false,
      templateId: caps.templateId,
      requestedMode: explicitRequest,
      resolvedMode: null,
      resolutionSource: chosen.source,
      supportedModes: supported,
      error: `UNSUPPORTED_ORCHESTRATION_MODE: Template "${caps.templateId}" supports [${supported.join(', ')}], not "${chosen.mode}" (from ${chosen.source}).`,
    };
  }

  return {
    ok: true,
    templateId: caps.templateId,
    requestedMode: explicitRequest,
    resolvedMode: chosen.mode,
    resolutionSource: chosen.source,
    supportedModes: supported,
    capabilities: caps.capabilities,
  };
}

/**
 * Resolves safe cache policy (`auto` | `on` | `off`) per template, orchestration mode,
 * and output pipeline (`mp4` | `capcut-draft`).
 *
 * Key safety invariants:
 * - `qaEvidenceCache` (hash-keyed Stage 1-4 preflight/QA reuse) is SAFE for both MP4 and CapCut
 *   across both `scene-based` and `continuous-canvas`, because it hashes source + manifest + rules.
 * - `sceneAssetCache` (per-scene rendered clip reuse) is SAFE for `scene-based` clip pipelines
 *   (`capcut-draft`), and UNSAFE for full-composition `continuous-canvas` MP4 renders where
 *   persistent state can span the entire timeline.
 */
export function resolveSafeCachePolicy(options = {}) {
  const {
    templateId = 'creative/synthetic',
    orchestrationMode = 'continuous-canvas',
    outputMode = 'mp4',
    requestedPolicy = null,
    projectRoot = DEFAULT_ROOT,
  } = options;

  const caps = resolveTemplateCapabilities(templateId, { projectRoot });
  const manifestPolicy =
    caps.manifest?.cacheCapabilities?.safePolicy ??
    caps.manifest?.cacheCapabilities?.defaultMode ??
    'off';
  const policy = String(requestedPolicy ?? manifestPolicy ?? 'off').toLowerCase();

  if (!['auto', 'on', 'off'].includes(policy)) {
    return {
      ok: false,
      error: `INVALID_CACHE_POLICY: "${policy}" must be one of auto, on, off.`,
    };
  }

  if (policy === 'off') {
    return {
      ok: true,
      policy: 'off',
      qaEvidenceCache: false,
      sceneAssetCache: false,
      remotionBundleCache: false,
      reasons: ['Explicitly disabled (policy=off).'],
    };
  }

  const qaEvidenceCache = Boolean(caps.capabilities.qaEvidenceCache);
  const isContinuousMp4 = orchestrationMode === 'continuous-canvas' && outputMode === 'mp4';

  // Even under policy='on', never enable unsafe scene-clip caching on full-composition continuous MP4
  const sceneAssetCache = Boolean(
    caps.capabilities.sceneAssetCache && !isContinuousMp4 && outputMode === 'capcut-draft',
  );
  const remotionBundleCache = false; // Keep Remotion webpack bundle cache off to guarantee zero stale asset hashes

  const reasons = [];
  if (qaEvidenceCache) {
    reasons.push('qaEvidenceCache=ON (SHA-256 verified source+manifest+rule digest).');
  } else {
    reasons.push('qaEvidenceCache=OFF (template does not support qaEvidenceCache).');
  }
  if (sceneAssetCache) {
    reasons.push('sceneAssetCache=ON (verified scene-based clip pipeline).');
  } else if (isContinuousMp4) {
    reasons.push('sceneAssetCache=OFF (full-composition Continuous Canvas MP4 has cross-timeline persistent state).');
  } else {
    reasons.push('sceneAssetCache=OFF (direct MP4 render does not use per-scene clips).');
  }

  return {
    ok: true,
    policy,
    templateId: caps.templateId,
    orchestrationMode,
    outputMode,
    qaEvidenceCache,
    sceneAssetCache,
    remotionBundleCache,
    reasons,
  };
}

/**
 * Helper to read saved video project orchestration mode if present.
 */
export function readSavedProjectMode(videoBaseDir) {
  const videoJson = path.join(videoBaseDir, 'video.json');
  if (fs.existsSync(videoJson)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(videoJson, 'utf8').replace(/^\uFEFF/, ''));
      if (cfg.orchestrationMode) return cfg.orchestrationMode;
    } catch {
      // ignore malformed
    }
  }
  const planJson = path.join(videoBaseDir, 'config/chart-plan.json');
  if (fs.existsSync(planJson)) {
    try {
      const plan = JSON.parse(fs.readFileSync(planJson, 'utf8').replace(/^\uFEFF/, ''));
      if (plan.orchestrationMode) return plan.orchestrationMode;
    } catch {
      // ignore malformed
    }
  }
  return null;
}
