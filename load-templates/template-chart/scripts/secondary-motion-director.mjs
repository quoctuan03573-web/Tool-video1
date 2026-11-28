import {directVisualIntent} from '../src/motion/continuous-quality.mjs';
/**
 * Secondary Motion Director (v1.0.0)
 *
 * Lightweight, deterministic visual orchestration layer for secondary content:
 * subtitles, bottom summary strips, context badges, anchored callouts, annotations,
 * statistical cards, warning notes, and stickers.
 *
 * NOT a second renderer or second Motion Engine — produces structured, deterministic
 * motion decisions based on semantic purpose, visual hierarchy, template motion
 * personality, motion density, and orchestration mode (scene-based vs continuous-canvas).
 *
 * Zero hardcoded template names. Zero external dependencies.
 */

export const SECONDARY_MOTION_DIRECTOR_VERSION = '1.0.0';

export const SEMANTIC_PURPOSES = [
  'EXPLAIN',
  'EMPHASIZE',
  'CONNECT',
  'SUMMARIZE',
  'WARN',
  'CONTEXTUALIZE',
  'NAVIGATE',
  'COMPARE',
  'CONFIRM',
  'DECORATE',
];

export const MOTION_HIERARCHIES = ['PRIMARY', 'SECONDARY', 'TERTIARY', 'NARRATION_SUPPORT'];

export const MOTION_PERSONALITIES = [
  'academic-research',
  'editorial',
  'playful-illustrated',
  'data-analytics',
  'spatial-explainer',
  'cinematic',
];

/**
 * Infers template motion personality from creative brief / spec without forcing
 * any single style (e.g. never forces academic-research on editorial or dark templates).
 */
export function inferMotionPersonality(specOrText = '') {
  if (typeof specOrText === 'object' && specOrText !== null) {
    const explicit = specOrText.creativePreferences?.motionPersonality ?? specOrText.secondaryMotionCapabilities?.motionPersonality;
    if (explicit && MOTION_PERSONALITIES.includes(explicit)) return explicit;
  }
  const corpus = (typeof specOrText === 'string' ? specOrText : JSON.stringify(specOrText)).toLowerCase();
  if (/\b(playful|illustrated|cartoon|comic|sketch)\b|minh họa|vui nhộn/.test(corpus)) return 'playful-illustrated';
  if (/\b(research|academic|spss|smartpls|thesis|sem|hypothesis)\b|nghiên cứu|học thuật|research paper|academic paper/.test(corpus)) return 'academic-research';
  if (/\b(editorial|magazine|newsroom|storytelling)\b/.test(corpus)) return 'editorial';
  if (/\b(data|analytics|chart|dashboard|metric|kpi)\b|biểu đồ/.test(corpus)) return 'data-analytics';
  if (/\b(spatial|3d|parallax)\b|không gian/.test(corpus)) return 'spatial-explainer';
  if (/\b(cinematic|film|dramatic)\b|điện ảnh/.test(corpus)) return 'cinematic';
  return 'editorial';
}

/**
 * Necessity Gate: decides whether a secondary object should be added at all.
 * Explicitly allows NO_SECONDARY_OBJECT when redundant, overcrowded, or when
 * highlighting an existing primary object is superior.
 */
export function evaluateSecondaryNecessity(context = {}) {
  const {
    objectKind = 'annotation',
    semanticPurpose = 'EXPLAIN',
    addsNewInformation = true,
    primaryFocusAlreadyExplains = false,
    activeSecondaryCount = 0,
    maxConcurrentSecondary = 2,
    availableDurationSec = 4.0,
    primaryComplexity = 'normal', // 'low' | 'normal' | 'high'
  } = context;

  // Subtitles are always necessary narration support
  if (objectKind === 'subtitle') {
    return {necessary: true, decision: 'INCLUDE', reasonCode: 'NARRATION_SUPPORT_REQUIRED'};
  }

  // Redundant decorative or repeated content -> omit cleanly!
  if (!addsNewInformation && (semanticPurpose === 'DECORATE' || primaryFocusAlreadyExplains)) {
    return {
      necessary: false,
      decision: 'NO_SECONDARY_OBJECT',
      reasonCode: 'REDUNDANT_WITH_PRIMARY_FOCUS',
      suggestion: 'Highlight the existing primary object instead of adding a competing secondary box.',
    };
  }

  // Visual density limit -> prevent overcrowding when primary visual is complex
  const effectiveMax = primaryComplexity === 'high' ? Math.max(1, maxConcurrentSecondary - 1) : maxConcurrentSecondary;
  if (activeSecondaryCount >= effectiveMax && objectKind !== 'bottom-summary-strip') {
    return {
      necessary: false,
      decision: 'NO_SECONDARY_OBJECT',
      reasonCode: 'MOTION_DENSITY_CAP_REACHED',
      suggestion: `Already ${activeSecondaryCount} active secondary objects (cap=${effectiveMax}); omit or reuse existing chip.`,
    };
  }

  // Too short to read meaningfully (< 0.8s)
  if (availableDurationSec < 0.8 && objectKind !== 'context-badge') {
    return {
      necessary: false,
      decision: 'NO_SECONDARY_OBJECT',
      reasonCode: 'INSUFFICIENT_READ_DURATION',
      suggestion: 'Available duration < 0.8s is too short for a secondary object.',
    };
  }

  return {necessary: true, decision: 'INCLUDE', reasonCode: 'PURPOSEFUL_SECONDARY_CONTENT'};
}

/**
 * Produces a deterministic, structured Secondary Motion Decision based on
 * semantic purpose, object kind, visual hierarchy, template motion personality,
 * orchestration mode, and supported capabilities.
 */
export function directSecondaryMotion(context = {}) {
  const {
    objectId = 'secondary.obj',
    objectKind = 'annotation', // 'subtitle' | 'bottom-summary-strip' | 'context-badge' | 'anchored-label' | 'stat-card' | 'warning-note' | 'annotation' | 'sticker'
    semanticPurpose = 'EXPLAIN',
    anchorId = null,
    existingObjectId = null,
    motionPersonality = 'academic-research',
    orchestrationMode = 'scene-based',
    availableDurationSec = 5.0,
    supportedCapabilities = ['custom-react', 'custom-svg', 'capcut-native-text'],
  } = context;

  const necessity = evaluateSecondaryNecessity(context);
  if (!necessity.necessary) {
    return {
      objectId,
      objectKind,
      necessary: false,
      decision: 'NO_SECONDARY_OBJECT',
      hierarchy: objectKind === 'sticker' ? 'TERTIARY' : 'SECONDARY',
      reasonCode: necessity.reasonCode,
      suggestion: necessity.suggestion,
    };
  }

  const isContinuous = orchestrationMode === 'continuous-canvas';
  const reuseExisting = Boolean(existingObjectId && isContinuous);
  const shortDur = availableDurationSec < 2.2;

  // Personality-tuned pace multipliers (never uniform, never random)
  const pace =
    motionPersonality === 'editorial'
      ? 0.78
      : motionPersonality === 'cinematic'
        ? 1.25
        : motionPersonality === 'playful-illustrated'
          ? 0.90
          : 1.0;

  let hierarchy = 'SECONDARY';
  let chosenGrammar = 'soft-mask-reveal';
  let enterStrategy = 'mask-reveal';
  let holdStrategy = 'calm-read';
  let emphasisStrategy = 'none';
  let exitStrategy = isContinuous ? 'condense-to-chip' : 'soft-fade-exit';
  let stages = 3;
  let fallback = 'simple-opacity-settle';

  switch (objectKind) {
    case 'subtitle':
      hierarchy = 'NARRATION_SUPPORT';
      chosenGrammar = 'low-distraction-karaoke';
      enterStrategy = 'soft-plate-settle';
      holdStrategy = 'word-sync-karaoke';
      emphasisStrategy = 'active-word-color-and-pill';
      exitStrategy = 'seamless-segment-handoff';
      stages = 2;
      fallback = 'capcut-native-per-word-color';
      break;

    case 'bottom-summary-strip':
    case 'warning-note':
      hierarchy = 'SECONDARY';
      chosenGrammar = shortDur ? 'compact-strip-unfold' : 'multi-stage-unfold';
      enterStrategy = shortDur ? 'marker-and-unfold' : 'anchor-marker->container-unfold->text-mask';
      holdStrategy = 'steady-read';
      emphasisStrategy = semanticPurpose === 'WARN' || semanticPurpose === 'SUMMARIZE' ? 'subtle-keyword-accent' : 'none';
      exitStrategy = isContinuous ? 'in-place-content-update' : 'soft-collapse';
      stages = shortDur ? 3 : 6;
      fallback = 'short-slide-opacity';
      break;

    case 'context-badge':
      hierarchy = 'SECONDARY';
      chosenGrammar = motionPersonality === 'editorial' ? 'crisp-slide-in' : 'short-slide-border-trace';
      enterStrategy = 'short-slide-10px-and-border-settle';
      holdStrategy = 'persistent-context';
      emphasisStrategy = 'border-accent';
      exitStrategy = isContinuous ? 'in-place-label-update' : 'soft-fade-exit';
      stages = 2;
      fallback = 'soft-fade-in';
      break;

    case 'anchored-label':
      hierarchy = 'SECONDARY';
      chosenGrammar = 'anchored-branch-reveal';
      enterStrategy = anchorId ? `expand-from-anchor:${anchorId}` : 'soft-scale-settle';
      holdStrategy = anchorId ? 'track-anchor-live' : 'steady-read';
      emphasisStrategy = semanticPurpose === 'EMPHASIZE' ? 'subtle-ring-pulse' : 'none';
      exitStrategy = isContinuous ? 'collapse-to-anchor' : 'soft-fade-exit';
      stages = 3;
      fallback = 'soft-fade-in';
      break;

    case 'stat-card':
      hierarchy = 'SECONDARY';
      chosenGrammar = 'metric-value-emphasis';
      enterStrategy = 'staggered-soft-rise';
      holdStrategy = 'steady-read';
      emphasisStrategy = 'value-highlight-sweep';
      exitStrategy = isContinuous ? 'condense-to-chip' : 'soft-fade-exit';
      stages = 3;
      fallback = 'soft-fade-in';
      break;

    case 'sticker':
      hierarchy = 'TERTIARY';
      chosenGrammar = motionPersonality === 'playful-illustrated' ? 'soft-orbit-settle' : 'subtle-draw-settle';
      enterStrategy = 'scale-0.9-to-1.0-settle';
      holdStrategy = 'minimal-ambient';
      emphasisStrategy = 'none';
      exitStrategy = 'soft-fade-exit';
      stages = 2;
      fallback = 'static-icon-fade';
      break;

    default:
      hierarchy = 'SECONDARY';
      chosenGrammar = 'soft-mask-reveal';
      enterStrategy = 'horizontal-mask-reveal';
      holdStrategy = 'steady-read';
      emphasisStrategy = semanticPurpose === 'EMPHASIZE' ? 'accent-underline' : 'none';
      exitStrategy = isContinuous ? 'condense-to-chip' : 'soft-fade-exit';
      stages = 3;
      fallback = 'soft-fade-in';
      break;
  }

  // Graceful fallback if custom React/SVG is unsupported (e.g. native-text-only target)
  const supportsRichCustom = supportedCapabilities.includes('custom-react') || supportedCapabilities.includes('custom-svg');
  const effectiveGrammar = supportsRichCustom ? chosenGrammar : fallback;

  const enterSec = Number((0.42 * pace).toFixed(2));
  const emphasizeAtSec = Number(Math.min(availableDurationSec * 0.45, enterSec + 0.35).toFixed(2));
  const holdSec = Number(Math.max(0.6, availableDurationSec - enterSec - 0.3).toFixed(2));

  return {
    objectId,
    objectKind,
    necessary: true,
    decision: reuseExisting ? 'REUSE_AND_UPDATE' : 'CREATE_WITH_MOTION',
    objectRole: semanticPurpose,
    hierarchy,
    motionPersonality,
    orchestrationMode,
    anchorId,
    reuseExisting,
    chosenGrammar: effectiveGrammar,
    stages,
    timing: {
      enterSec,
      emphasizeAtSec,
      holdSec,
      exitSec: Number((0.28 * pace).toFixed(2)),
    },
    enterStrategy,
    holdStrategy,
    emphasisStrategy,
    exitStrategy,
    fallback,
    reasonCode: supportsRichCustom
      ? `DIRECTED:${objectKind}:${semanticPurpose}:${motionPersonality}`
      : `FALLBACK_UNSUPPORTED_CUSTOM:${fallback}`,
  };
}

/**
 * Visual Density Guard: checks that concurrent secondary/tertiary objects do not
 * overcrowd the frame or compete with primary content.
 */
export function auditSecondaryMotionDensity(activeObjects = [], maxConcurrentSecondary = 3) {
  const secondary = activeObjects.filter(o => o.hierarchy === 'SECONDARY' || o.hierarchy === 'TERTIARY');
  const findings = [];
  if (secondary.length > maxConcurrentSecondary) {
    findings.push({
      code: 'SECONDARY_MOTION_DENSITY_EXCEEDED',
      severity: 'MAJOR',
      count: secondary.length,
      maxAllowed: maxConcurrentSecondary,
      message: `${secondary.length} concurrent secondary/tertiary objects exceed density cap (${maxConcurrentSecondary}).`,
      suggestedFix: 'Retire or condense older secondary objects into chips, or omit redundant decorative elements.',
    });
  }
  return {
    status: findings.length === 0 ? 'PASS' : 'FAIL',
    secondaryCount: secondary.length,
    findings,
  };
}

/** Additive visual/secondary choreography. No hypothesis ordinal routing. */
export function coordinateSemanticMotion(context={}) {
 const direction=directVisualIntent(context);
 const secondary=directSecondaryMotion({...context,objectKind:context.objectKind??'anchored-label',primaryFocusAlreadyExplains:direction.secondary==='omit',addsNewInformation:direction.secondary!=='omit'});
 return {direction,secondary,events:[{role:'title',offset:direction.schedule.title},{role:'primary',offset:direction.schedule.primary},...(secondary.necessary?[{role:'secondary',offset:direction.schedule.support}]:[])],timebase:'absolute',restartOnPunctuation:false};
}
