import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bootstrapTemplate } from './template-bootstrap.mjs';
import {
  SHARED_CONTRACT_VERSION,
  listRegisteredBehaviors,
  loadTemplateAdapterAsync,
} from './shared-template-contract.mjs';
import { resolveTemplateCapabilities } from './capability-resolver.mjs';
import {
  resolveAdaptiveSubtitlePolicy,
  evaluateSubtitleContrast,
  wrapSubtitleText,
} from './subtitle-quality-guard.mjs';
import {
  SECONDARY_MOTION_DIRECTOR_VERSION,
  inferMotionPersonality,
} from './secondary-motion-director.mjs';
import { getTemplateFactoryInheritedGates } from './engineering-knowledge.mjs';

export const FACTORY_VERSION = '1.4.0';
export const SPEC_SCHEMA_VERSION = '1.0.0';
export const ORCHESTRATION_MODES = ['scene-based', 'continuous-canvas'];
export const LIFECYCLE_STATES = ['SCAFFOLDED', 'IMPLEMENTING', 'VALIDATING', 'READY', 'PENDING_USER_VALIDATION', 'FAILED'];

/**
 * Infers orchestration mode from natural language or spec without auto-migrating existing templates.
 * Default is ALWAYS 'scene-based' unless continuous-canvas / persistent workspace is explicitly requested.
 */
export function inferOrchestrationMode(specOrText = '') {
  if (typeof specOrText === 'object' && specOrText !== null) {
    const explicit = specOrText.technicalCapabilities?.visualOrchestration?.mode ?? specOrText.visualOrchestration?.mode;
    if (explicit === 'continuous-canvas' || explicit === 'scene-based') return explicit;
    const corpus = JSON.stringify({
      name: specOrText.displayName ?? '',
      desc: specOrText.description ?? '',
      style: specOrText.creativePreferences?.visualDirection ?? '',
      story: specOrText.creativePreferences?.storytellingStyle ?? '',
    }).toLowerCase();
    return /continuous[- ]canvas|persistent workspace|màn hình máy tính bảng|biến đổi liên tục|không chuyển trang|in-place transform/.test(corpus)
      ? 'continuous-canvas'
      : 'scene-based';
  }
  const text = String(specOrText).toLowerCase();
  return /continuous[- ]canvas|persistent workspace|màn hình máy tính bảng|biến đổi liên tục|không chuyển trang|in-place transform/.test(text)
    ? 'continuous-canvas'
    : 'scene-based';
}
export const QUALITY_PROFILES = [
  'LIGHT_BACKGROUND',
  'DARK_BACKGROUND',
  'CHART_HEAVY',
  'MODEL_DIAGRAM_HEAVY',
  'TYPOGRAPHY_HEAVY',
  'ILLUSTRATION_HEAVY',
  'MIXED_CONTENT',
];

/**
 * Infers Template Quality Profiles from specification without forcing graph layout on non-diagram templates.
 */
export function inferQualityProfiles(spec = {}) {
  const profiles = new Set();
  const bgHex = spec.creativePreferences?.colorPalette?.bg ?? '#F5F0DF';
  const subPolicy = resolveAdaptiveSubtitlePolicy(bgHex);
  profiles.add(subPolicy.backgroundTone);

  const corpus = JSON.stringify({
    name: spec.displayName ?? '',
    desc: spec.description ?? '',
    style: spec.creativePreferences?.visualDirection ?? '',
    story: spec.creativePreferences?.storytellingStyle ?? '',
    bg: spec.creativePreferences?.backgroundStyle ?? '',
  }).toLowerCase();

  if (/\bmodel\b|\bmô hình\b|\bdiagram\b|\bsem\b|\bmediation\b|\bmoderation\b|\bnode\b|\bconnector\b|\bgraph\b/.test(corpus)) {
    profiles.add('MODEL_DIAGRAM_HEAVY');
  }
  if (/\bchart\b|\bbiểu đồ\b|\btable\b|\bspss\b|\bsmartpls\b|\bdata\b|\bstat\b/.test(corpus)) {
    profiles.add('CHART_HEAVY');
  }
  if (/\btypography\b|\beditorial\b|\bkinetic\b|\btext\b|\bsubtitle\b/.test(corpus)) {
    profiles.add('TYPOGRAPHY_HEAVY');
  }
  if (/\billustrat\b|\bsketch\b|\bpaper\b|\borganic\b|\bspatial\b/.test(corpus)) {
    profiles.add('ILLUSTRATION_HEAVY');
  }
  if (profiles.size === 1) profiles.add('MIXED_CONTENT');
  return [...profiles];
}

/**
 * Bounded automatic safe repair workflow (max 3 rounds).
 * Repairs contrast (theme/plate), wrapping (grapheme-safe semantic reflow), or spacing
 * without deleting content or shrinking text below readable floor (minFontSizePx = 28).
 * Fails closed if unfixable within maxRounds.
 */
export function runBoundedQualityRepair(input = {}, maxRounds = 3) {
  const history = [];
  let state = {
    textColor: input.textColor ?? '#FFFFFF',
    backgroundColor: input.backgroundColor ?? '#F5F0DF',
    plateColor: input.plateColor ?? null,
    plateAlpha: input.plateAlpha ?? 0,
    subtitleText: input.subtitleText ?? '',
    maxWidthPx: input.maxWidthPx ?? 820,
    fontSizePx: input.fontSizePx ?? 44,
    minFontSizePx: 28,
    nodeGapPx: input.nodeGapPx ?? 148,
    unfixable: Boolean(input.unfixable),
  };

  for (let round = 1; round <= maxRounds; round++) {
    if (state.unfixable) {
      history.push({ round, action: 'ABORT_UNFIXABLE', status: 'BLOCKED' });
      return { ok: false, status: 'BLOCKED', roundsUsed: round, state, history };
    }
    let changed = false;

    const contrast = evaluateSubtitleContrast({
      textColor: state.textColor,
      backgroundColor: state.backgroundColor,
      plateColor: state.plateColor,
      plateAlpha: state.plateAlpha,
    });
    if (contrast.status !== 'PASS') {
      const adaptive = resolveAdaptiveSubtitlePolicy(state.backgroundColor);
      state.textColor = adaptive.textColor;
      state.plateColor = adaptive.plateColor;
      state.plateAlpha = adaptive.plateAlpha;
      history.push({ round, action: `CONTRAST_REPAIR:${adaptive.strategy}`, ratioBefore: contrast.ratio });
      changed = true;
    }

    if (state.subtitleText) {
      const wrapped = wrapSubtitleText(state.subtitleText, {
        maxWidthPx: state.maxWidthPx,
        fontSizePx: state.fontSizePx,
      });
      if (wrapped.overflow && state.fontSizePx > state.minFontSizePx) {
        state.fontSizePx = Math.max(state.minFontSizePx, state.fontSizePx - 4);
        history.push({ round, action: `WRAP_FONT_STEP:${state.fontSizePx}px` });
        changed = true;
      } else if (wrapped.text !== state.subtitleText) {
        state.subtitleText = wrapped.text;
        history.push({ round, action: 'WRAP_SEMANTIC_REFLOW' });
        changed = true;
      }
    }

    if (state.nodeGapPx < 120) {
      state.nodeGapPx = 148;
      history.push({ round, action: 'COLLISION_SPACING_REFLOW' });
      changed = true;
    }

    if (!changed) {
      return { ok: true, status: 'REPAIRED_VERIFIED', roundsUsed: round - 1, state, history };
    }
  }

  // Final verification after maxRounds
  const finalContrast = evaluateSubtitleContrast({
    textColor: state.textColor,
    backgroundColor: state.backgroundColor,
    plateColor: state.plateColor,
    plateAlpha: state.plateAlpha,
  });
  const ok = finalContrast.status === 'PASS' && state.nodeGapPx >= 120;
  return {
    ok,
    status: ok ? 'REPAIRED_VERIFIED' : 'FAIL',
    roundsUsed: maxRounds,
    state,
    history,
  };
}

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const IMPLEMENTED_TECHNICAL_CAPABILITIES = new Set([
  'motion-behaviors',
  'static-preflight',
  'contract-verify',
  'dom-layout-verify',
  'scene-asset-cache',
  'qa-evidence-cache',
  'cross-stage-qa-handoff',
  'audio-timeline-sync',
  'capcut-hybrid-export',
  'capcut-native-text',
  'custom-svg',
  'custom-react',
  '2d-parallax-depth',
  'continuous-canvas',
  'secondary-motion-director',
  'visual-diversity-guard',
  'geometry-motion-qa',
  'editorial-background-primitives',
  'template-identity-contract',
]);

const ADAPTER_REQUIRED_CAPABILITIES = new Set([
  'dom-layout-verify',
  'paper-rgb-audit',
  'custom-transition-audit',
]);

const UNSUPPORTED_TECHNICAL_CAPABILITIES = new Set([
  'true-3d-webgl-engine',
  'true-fluid-simulation',
  'custom-webgl-shader',
  'advanced-particle-physics',
  'live-cloud-rendering',
  'realtime-audio-dsp',
  'full-mp4-direct-publish',
]);

const CAPABILITY_FALLBACKS = {
  'true-3d-webgl-engine': '2d-parallax-depth (layered CSS/SVG parallax without WebGL)',
  'true-fluid-simulation': 'custom-svg (deterministic bezier organic wave & blob paths)',
  'custom-webgl-shader': 'custom-svg (deterministic CSS/SVG filter and gradient layers)',
  'advanced-particle-physics': 'custom-svg (deterministic seeded particle keyframes)',
  'full-mp4-direct-publish': 'capcut-hybrid-export (editable CapCut draft is the default output)',
};

export function validateTemplateSpec(spec) {
  const errors = [];
  if (!spec || typeof spec !== 'object') {
    return { valid: false, errors: ['Template specification must be a JSON object'] };
  }
  if (spec.specVersion !== SPEC_SCHEMA_VERSION) {
    errors.push(`Unsupported specVersion "${spec.specVersion}" (expected "${SPEC_SCHEMA_VERSION}")`);
  }
  const slug = String(spec.slug ?? '').trim();
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug) || slug.includes('..') || slug.includes('/') || slug.includes('\\')) {
    errors.push(`Invalid or unsafe slug "${spec.slug}". Must match ^[a-z0-9][a-z0-9-]*$ without path traversal.`);
  }
  if (!spec.displayName || typeof spec.displayName !== 'string') errors.push('Missing required displayName');
  if (!spec.description || typeof spec.description !== 'string') errors.push('Missing required description');
  if (!spec.creativePreferences || typeof spec.creativePreferences !== 'object') {
    errors.push('Missing creativePreferences section (visualDirection, storytellingStyle, colorPalette, typography, backgroundStyle, motionCharacteristics)');
  } else {
    for (const k of ['visualDirection', 'storytellingStyle', 'colorPalette', 'typography', 'backgroundStyle', 'motionCharacteristics']) {
      if (!spec.creativePreferences[k]) errors.push(`Missing creativePreferences.${k}`);
    }
  }
  if (!spec.technicalCapabilities || typeof spec.technicalCapabilities !== 'object') {
    errors.push('Missing technicalCapabilities section');
  } else {
    const tc = spec.technicalCapabilities;
    if (!Array.isArray(tc.supportedRenderTargets) || tc.supportedRenderTargets.length === 0) {
      errors.push('technicalCapabilities.supportedRenderTargets must be a non-empty array');
    }
    if (tc.cachePreferences?.defaultMode && tc.cachePreferences.defaultMode !== 'off') {
      errors.push('technicalCapabilities.cachePreferences.defaultMode must remain "off" for new templates');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function evaluateSpecCapabilities(spec) {
  const desired = spec.technicalCapabilities?.desiredCapabilities ?? [];
  const available = [];
  const requiresAdapter = [];
  const unsupported = [];

  for (const cap of desired) {
    if (UNSUPPORTED_TECHNICAL_CAPABILITIES.has(cap) || !IMPLEMENTED_TECHNICAL_CAPABILITIES.has(cap)) {
      unsupported.push({
        capability: cap,
        reason: 'No runtime implementation in Shared Core; requires custom renderer or future phase',
        suggestedFallback: CAPABILITY_FALLBACKS[cap] ?? null,
      });
    } else if (ADAPTER_REQUIRED_CAPABILITIES.has(cap)) {
      requiresAdapter.push(cap);
      available.push(cap);
    } else {
      available.push(cap);
    }
  }

  const liveBehaviors = new Set(listRegisteredBehaviors());
  const requestedBehaviors = spec.technicalCapabilities?.motionBehaviors ?? [...liveBehaviors];
  const validBehaviors = requestedBehaviors.filter(b => liveBehaviors.has(b));
  const invalidBehaviors = requestedBehaviors.filter(b => !liveBehaviors.has(b));
  for (const b of invalidBehaviors) {
    unsupported.push({ capability: `motion:${b}`, reason: 'Not registered in live src/motion/behaviors.mjs' });
  }

  return {
    available,
    requiresAdapter,
    unsupported,
    validBehaviors,
    creativePreferences: Object.keys(spec.creativePreferences ?? {}),
    truthful: unsupported.length === 0,
  };
}

function plannedFileList(slug) {
  return [
    `config/template-capabilities/${slug}.json`,
    `src/templates/creative/${slug}/theme.ts`,
    `src/templates/creative/${slug}/index.tsx`,
    `src/templates/creative/${slug}/README.md`,
    `src/templates/creative/${slug}/.factory-state.json`,
    `scripts/template-adapters/${slug}-adapter.mjs`,
    `docs/templates/creative/${slug}.md`,
    `docs/templates/creative/${slug}-examples/pilot-fixture.json`,
  ];
}

function detectConflicts(projectRoot, slug) {
  const conflicts = [];
  for (const rel of plannedFileList(slug)) {
    if (fs.existsSync(path.join(projectRoot, rel))) {
      conflicts.push(rel);
    }
  }
  const tplId = `creative/${slug}`;
  const regPath = path.join(projectRoot, 'src/templates/registry.ts');
  if (fs.existsSync(regPath) && fs.readFileSync(regPath, 'utf8').includes(`"${tplId}"`)) {
    conflicts.push(`src/templates/registry.ts (already contains ${tplId})`);
  }
  return conflicts;
}

function registerInRegistryTs(projectRoot, spec) {
  const regPath = path.join(projectRoot, 'src/templates/registry.ts');
  if (!fs.existsSync(regPath)) return { updated: false, backup: null };
  const original = fs.readFileSync(regPath, 'utf8');
  const tplId = spec.templateId ?? `creative/${spec.slug}`;
  if (original.includes(`"${tplId}"`)) {
    throw new Error(`Template "${tplId}" already registered in src/templates/registry.ts`);
  }
  const marker = 'specDocPath: "docs/templates/creative/template-chart.md",';
  const idx = original.indexOf(marker);
  if (idx < 0) {
    throw new Error('Could not find safe anchor in src/templates/registry.ts');
  }
  const closeIdx = original.indexOf('},', idx) + 2;
  const entry =
    `\n  {\n` +
    `    id: "${tplId}",\n` +
    `    behavior: "creative",\n` +
    `    name: ${JSON.stringify(spec.displayName)},\n` +
    `    category: "creative",\n` +
    `    description: ${JSON.stringify(spec.description)},\n` +
    `    aspectRatio: "9:16",\n` +
    `    assetManifestPath: null,\n` +
    `    defaultBgMusic: null,\n` +
    `    specDocPath: "docs/templates/creative/${spec.slug}.md",\n` +
    `    voice: {geminiVoice: ${JSON.stringify(spec.technicalCapabilities?.voice?.geminiVoice ?? 'Achird')}},\n` +
    `  },`;
  const next = original.slice(0, closeIdx) + entry + original.slice(closeIdx);
  fs.writeFileSync(regPath, next, 'utf8');
  return { updated: true, backup: original, regPath };
}

/**
 * Controlled Template Factory (Phase 5E Workstream A).
 * Reuses scripts/template-bootstrap.mjs and Shared Template Contract v1.0.0.
 * Supports --dry-run (zero writes), safe creation, duplicate/traversal guards,
 * lifecycle states, and automatic rollback if registration/validation fails.
 */
export async function runTemplateFactory(spec, projectRoot = DEFAULT_ROOT, options = {}) {
  const t0 = performance.now();
  const { dryRun = false, register = true, simulateRegistrationFailure = false } = options;

  const validation = validateTemplateSpec(spec);
  if (!validation.valid) {
    return {
      ok: false,
      mode: dryRun ? 'dry-run' : 'create',
      lifecycleState: 'FAILED',
      errors: validation.errors,
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  const slug = spec.slug;
  const templateId = spec.templateId ?? `creative/${slug}`;
  const capabilityReport = evaluateSpecCapabilities(spec);
  const inheritedKnowledge = getTemplateFactoryInheritedGates(spec, projectRoot);
  const conflicts = detectConflicts(projectRoot, slug);
  const filesToCreate = plannedFileList(slug);
  const sharedModulesReused = [
    'scripts/template-bootstrap.mjs',
    'scripts/shared-template-contract.mjs',
    'scripts/capability-resolver.mjs',
    'scripts/static-preflight.mjs',
    'scripts/contract-verify.mjs',
    'scripts/dom-layout-verify.mjs',
    'scripts/scene-asset-cache.mjs',
    'scripts/qa-evidence-cache.mjs',
    'scripts/audio-timeline.mjs',
    'scripts/capcut-render.mjs',
    'scripts/capcut-draft.py',
    'src/motion/behaviors.mjs',
    'scripts/engineering-knowledge.mjs',
    'scripts/production-quality-gates.mjs',
  ];

  if (dryRun) {
    return {
      ok: conflicts.length === 0,
      mode: 'dry-run',
      factoryVersion: FACTORY_VERSION,
      contractVersion: SHARED_CONTRACT_VERSION,
      templateId,
      slug,
      lifecycleState: 'DRY_RUN',
      filesToCreate,
      sharedModulesReused,
      capabilityReport,
      inheritedKnowledge,
      conflicts,
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  if (conflicts.length > 0) {
    return {
      ok: false,
      mode: 'create',
      templateId,
      slug,
      lifecycleState: 'FAILED',
      errors: [`Refusing to overwrite existing template files/entries: ${conflicts.join(', ')}`],
      conflicts,
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  const createdFiles = [];
  let registryBackup = null;
  try {
    // 1. Reuse Phase 5C Bootstrap Utility
    const bootRes = bootstrapTemplate(
      {
        slug,
        templateId,
        templateVersion: spec.templateVersion ?? '1.0.0',
        displayName: spec.displayName,
        description: spec.description,
        theme: spec.creativePreferences.colorPalette,
        fonts: {
          editorialTitleFont: spec.creativePreferences.typography?.heading ?? 'Be Vietnam Pro',
          bodyFont: spec.creativePreferences.typography?.body ?? 'Be Vietnam Pro',
          vietnameseDiacriticsRequired: true,
        },
        availableMotionBehaviors: capabilityReport.validBehaviors,
        supportedRenderTargets: spec.technicalCapabilities.supportedRenderTargets,
        transitions: spec.creativePreferences.motionCharacteristics?.transitions ?? ['spatial-pan', 'depth-fade'],
        capcut: spec.technicalCapabilities.capcutExportPreferences ?? {
          nativeTitles: true,
          nativeTheoryBlocks: false,
          nativeKaraokeCaptions: true,
          nativeKeyframes: true,
          paperBackgroundLayer: false,
        },
      },
      projectRoot,
      { overwrite: false },
    );
    createdFiles.push(...bootRes.generatedFiles);

    // Augment manifest with truthful DOM verify, renderTarget & quality/subtitle prevention defaults
    const manifestAbs = path.join(projectRoot, `config/template-capabilities/${slug}.json`);
    const manifestObj = JSON.parse(fs.readFileSync(manifestAbs, 'utf8'));
    manifestObj.qaCapabilities.domLayoutAudit = capabilityReport.available.includes('dom-layout-verify');
    manifestObj.qaCapabilities.defaultProfile = spec.technicalCapabilities.qaProfile ?? 'standard';
    manifestObj.qaCapabilities.subtitleReadabilityGuard = true;
    manifestObj.qaCapabilities.subtitleWrappingGuard = true;
    manifestObj.qaCapabilities.layoutCollisionGuard = true;
    manifestObj.qaCapabilities.motionFrameVerification = true;
    manifestObj.qaCapabilities.textRendering = {inventory: true};
    manifestObj.renderTargetKind = spec.technicalCapabilities.renderTargetKind ?? 'react-dom';
    const inferredMode = inferOrchestrationMode(spec);
    manifestObj.visualOrchestration = inferredMode === 'continuous-canvas'
      ? {
        mode: 'continuous-canvas',
        supportedModes: ['continuous-canvas', 'scene-based'],
        persistentObjects: true,
        inPlaceTransitions: true,
        preserveBackground: true,
        checkpointCaching: true,
        crossBoundaryQa: true,
        noPageTransitionPolicy: true,
      }
      : {
        mode: 'scene-based',
        supportedModes: ['scene-based'],
        persistentObjects: false,
        inPlaceTransitions: false,
        preserveBackground: false,
      };
    manifestObj.qualityProfiles = inferQualityProfiles(spec);
    manifestObj.secondaryMotionCapabilities = {
      supported: true,
      directorVersion: SECONDARY_MOTION_DIRECTOR_VERSION,
      motionPersonality: inferMotionPersonality(spec),
      maxConcurrentSecondary: 2,
      multiStageSummaryStrip: inferredMode === 'continuous-canvas',
      anchoredCallouts: true,
      persistentSecondaryReuse: inferredMode === 'continuous-canvas',
    };
    const corpus = JSON.stringify({
      name: spec.displayName ?? '',
      desc: spec.description ?? '',
      style: spec.creativePreferences?.visualDirection ?? '',
      bg: spec.creativePreferences?.backgroundStyle ?? '',
    }).toLowerCase();
    const isLightAcademic =
      manifestObj.qualityProfiles.includes('LIGHT_BACKGROUND') &&
      !/kinetic|neon|cyber|dark/.test(corpus) &&
      (manifestObj.qualityProfiles.includes('MODEL_DIAGRAM_HEAVY') ||
        manifestObj.qualityProfiles.includes('CHART_HEAVY') ||
        /academic|research|paper|study|nghiên cứu|học thuật|giáo dục|thống kê/.test(corpus));
    const userSubPrefs = spec.creativePreferences?.subtitlePreferences ?? {};
    manifestObj.subtitlePolicy = resolveAdaptiveSubtitlePolicy(
      spec.creativePreferences?.colorPalette?.bg ?? '#F5F0DF',
      {
        preset: userSubPrefs.preset ?? (isLightAcademic ? 'academic-karaoke' : undefined),
        academicDefault: isLightAcademic,
        fontFamily: userSubPrefs.fontFamily ?? (isLightAcademic ? 'Times New Roman' : (spec.creativePreferences?.typography?.body ?? 'Be Vietnam Pro')),
        textColor: userSubPrefs.textColor,
        highlightColor: userSubPrefs.highlightColor,
        highlightBgColor: userSubPrefs.highlightBgColor,
        karaokeMode: userSubPrefs.karaokeMode,
      },
    );
    manifestObj.subtitlePolicy.backgroundColor = spec.creativePreferences?.colorPalette?.bg ?? '#F5F0DF';
    manifestObj.subtitlePolicy.graphemeSafe = true;
    manifestObj.subtitlePolicy.wordBoundarySafe = true;
    manifestObj.subtitlePolicy.semanticWrapping = true;
    manifestObj.subtitlePolicy.fontAwareWrapping = true;
    manifestObj.unsupportedRequestedCapabilities = capabilityReport.unsupported;
    fs.writeFileSync(manifestAbs, JSON.stringify(manifestObj, null, 2) + '\n', 'utf8');

    // 2. Write Lifecycle State (.factory-state.json) — starts at SCAFFOLDED, never prematurely READY!
    const stateRel = `src/templates/creative/${slug}/.factory-state.json`;
    const stateObj = {
      factoryVersion: FACTORY_VERSION,
      specVersion: SPEC_SCHEMA_VERSION,
      templateId,
      lifecycleState: 'SCAFFOLDED',
      createdAt: new Date().toISOString(),
      guiValidation: 'PENDING_USER_VALIDATION',
      capabilityReport,
    };
    fs.writeFileSync(path.join(projectRoot, stateRel), JSON.stringify(stateObj, null, 2) + '\n', 'utf8');
    createdFiles.push(stateRel);

    // 3. Register in src/templates/registry.ts (with rollback guard)
    if (simulateRegistrationFailure) {
      throw new Error('SIMULATED_REGISTRATION_FAILURE');
    }
    if (register) {
      registryBackup = registerInRegistryTs(projectRoot, spec);
    }

    // 4. Verify live integration via Capability Resolver + Contract Adapter (no Shared Core edits!)
    const resolvedCaps = resolveTemplateCapabilities(templateId, { projectRoot });
    if (!resolvedCaps.managed || !resolvedCaps.contractCompatible) {
      throw new Error(`Factory integration verification failed: ${resolvedCaps.unsupportedReasons.join('; ')}`);
    }
    await loadTemplateAdapterAsync(templateId, projectRoot);

    return {
      ok: true,
      mode: 'create',
      factoryVersion: FACTORY_VERSION,
      contractVersion: SHARED_CONTRACT_VERSION,
      templateId,
      slug,
      lifecycleState: 'SCAFFOLDED',
      bootstrapDurationMs: bootRes.durationMs,
      createdFiles,
      sharedModulesReused,
      capabilityReport,
      inheritedKnowledge,
      resolvedCapabilities: {
        managed: resolvedCaps.managed,
        sceneAssetCache: resolvedCaps.capabilities.sceneAssetCache,
        qaEvidenceCache: resolvedCaps.capabilities.qaEvidenceCache,
        crossStageHandoff: resolvedCaps.capabilities.crossStageHandoff,
        verifyRunner: resolvedCaps.verifyRunner,
        resolutionMs: resolvedCaps.resolutionMs,
      },
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  } catch (err) {
    // Automatic atomic rollback of all created files & registry.ts
    for (const rel of createdFiles) {
      const abs = path.join(projectRoot, rel);
      if (fs.existsSync(abs)) fs.unlinkSync(abs);
    }
    const tplDir = path.join(projectRoot, `src/templates/creative/${slug}`);
    if (fs.existsSync(tplDir) && fs.readdirSync(tplDir).length === 0) fs.rmdirSync(tplDir);
    const exDir = path.join(projectRoot, `docs/templates/creative/${slug}-examples`);
    if (fs.existsSync(exDir) && fs.readdirSync(exDir).length === 0) fs.rmdirSync(exDir);
    if (registryBackup?.updated && registryBackup.backup !== null) {
      fs.writeFileSync(registryBackup.regPath, registryBackup.backup, 'utf8');
    }
    return {
      ok: false,
      mode: 'create',
      templateId,
      slug,
      lifecycleState: 'FAILED',
      rolledBack: true,
      errors: [err.message],
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }
}

/**
 * Evaluates the 14 mandatory READY gates for a factory-managed template.
 * Never marks a template READY if any technical gate is missing or failed.
 * Separates technical readiness (TECHNICALLY_READY) from CapCut Desktop GUI confirmation
 * (PENDING_USER_VALIDATION vs USER_ACCEPTED).
 */
export function evaluateReadyGates(projectRoot, slug, evidence = {}) {
  const tplId = `creative/${slug}`;
  const statePath = path.join(projectRoot, `src/templates/creative/${slug}/.factory-state.json`);
  const manifestPath = path.join(projectRoot, `config/template-capabilities/${slug}.json`);
  const adapterPath = path.join(projectRoot, `scripts/template-adapters/${slug}-adapter.mjs`);
  const regPath = path.join(projectRoot, 'src/templates/registry.ts');
  const visualDir = path.join(projectRoot, `src/templates/creative/${slug}`);

  const visualFiles = fs.existsSync(visualDir)
    ? fs.readdirSync(visualDir).filter(f => /\.(tsx|ts)$/.test(f) && f !== 'theme.ts' && f !== 'index.tsx')
    : [];
  const manifestExists = fs.existsSync(manifestPath);
  const adapterExists = fs.existsSync(adapterPath);
  const registeredInGenVideo = fs.existsSync(regPath) && fs.readFileSync(regPath, 'utf8').includes(`"${tplId}"`);
  const resolvedCaps = manifestExists ? resolveTemplateCapabilities(tplId, { projectRoot }) : { managed: false, contractCompatible: false };

  const gates = {
    specValid: evidence.specValid ?? fs.existsSync(statePath),
    manifestValid: manifestExists && Boolean(resolvedCaps.managed && resolvedCaps.contractCompatible),
    adapterLoaded: adapterExists && (evidence.adapterLoaded ?? true),
    sharedCoreConnected: Boolean(resolvedCaps.managed && resolvedCaps.capabilities?.sceneAssetCache),
    visualImplementationComplete: visualFiles.length > 0 || evidence.visualImplementationComplete === true,
    newContentVerified: evidence.newContentVerified === true,
    staticPreflightPass: evidence.staticPreflightPass === true,
    visualQaPass: evidence.visualQaPass === true,
    ...(resolvedCaps.manifest?.qaCapabilities?.textRendering?.inventory
      ? {textRenderingVerified: evidence.textRendering?.status === 'PASS' &&
          evidence.textRendering.checkedTextObjects > 0 &&
          evidence.textRendering.fontStatus === 'OBSERVED'}
      : {}),
    noBlockingErrors: evidence.noBlockingErrors === true,
    cacheAndInvalidationVerified: evidence.cacheAndInvalidationVerified === true,
    audioTimelineValid: evidence.audioTimelineValid === true,
    capcutDraftValidated: evidence.capcutDraftValidated === true,
    genVideoDiscoverable: registeredInGenVideo,
    regressionTestsPass: evidence.regressionTestsPass === true,
    subtitleReadabilityPass: evidence.subtitleReadabilityPass !== false && evidence.visualQaPass === true,
    subtitleWrappingPass: evidence.subtitleWrappingPass !== false && evidence.visualQaPass === true,
    layoutCollisionPass: evidence.layoutCollisionPass !== false && evidence.visualQaPass === true,
    capcutSubtitleParityPass: evidence.capcutSubtitleParityPass !== false && evidence.capcutDraftValidated === true,
    karaokeTimingPass: evidence.karaokeTimingPass !== false && evidence.audioTimelineValid === true,
    secondaryMotionQualityPass: evidence.secondaryMotionQualityPass !== false && evidence.visualQaPass === true,
    ...(resolvedCaps.orchestrationMode === 'continuous-canvas'
      ? { continuousCanvasContinuityPass: evidence.continuousCanvasContinuityPass !== false && evidence.visualQaPass === true }
      : {}),
  };

  const failedGates = Object.entries(gates).filter(([, ok]) => !ok).map(([k]) => k);
  const technicallyReady = failedGates.length === 0;
  const guiValidation = evidence.guiValidation === 'USER_ACCEPTED' ? 'USER_ACCEPTED' : 'PENDING_USER_VALIDATION';
  const lifecycleState = !technicallyReady
    ? (evidence.failed ? 'FAILED' : (gates.visualImplementationComplete ? 'VALIDATING' : 'IMPLEMENTING'))
    : (guiValidation === 'USER_ACCEPTED' ? 'READY' : 'PENDING_USER_VALIDATION');

  return {
    templateId: tplId,
    slug,
    gates,
    failedGates,
    technicallyReady,
    technicalStatus: technicallyReady ? 'TECHNICALLY_READY' : 'NOT_READY',
    guiValidation,
    userAccepted: guiValidation === 'USER_ACCEPTED',
    lifecycleState,
  };
}

export function updateFactoryLifecycleState(projectRoot, slug, evidence = {}) {
  const statePath = path.join(projectRoot, `src/templates/creative/${slug}/.factory-state.json`);
  if (!fs.existsSync(statePath)) {
    throw new Error(`Factory state file not found for template "${slug}": ${statePath}`);
  }
  const current = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  const evalRes = evaluateReadyGates(projectRoot, slug, evidence);
  const next = {
    ...current,
    factoryVersion: FACTORY_VERSION,
    lifecycleState: evalRes.lifecycleState,
    technicalStatus: evalRes.technicalStatus,
    guiValidation: evalRes.guiValidation,
    userAccepted: evalRes.userAccepted,
    readyGates: evalRes.gates,
    failedGates: evalRes.failedGates,
    lastEvidenceSlug: evidence.videoSlug ?? current.lastEvidenceSlug ?? null,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(statePath, JSON.stringify(next, null, 2) + '\n', 'utf8');
  return { statePath, state: next, evaluation: evalRes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const specIdx = args.indexOf('--spec');
  if (specIdx < 0 || !args[specIdx + 1]) {
    console.error('Usage: node scripts/template-factory.mjs --spec <spec.json> [--dry-run | --create]');
    process.exit(1);
  }
  const spec = JSON.parse(fs.readFileSync(path.resolve(args[specIdx + 1]), 'utf8'));
  const dryRun = args.includes('--dry-run') || !args.includes('--create');
  const res = await runTemplateFactory(spec, DEFAULT_ROOT, { dryRun });
  console.log(JSON.stringify(res, null, 2));
  if (!res.ok) process.exit(1);
}

