/**
 * Template Identity Contract & Continuous Canvas Bypass Guard (v1.0.0)
 *
 * Ensures Continuous Canvas remains an orchestration mode (NEVER a single uniform visual style),
 * enforces distinct template identities across Synthetic, Template-Chart, Research Model, and
 * future `/create-template` templates, and detects phase-exclusive unmount/remount bypasses.
 */

export const TEMPLATE_IDENTITY_CONTRACT_VERSION = '1.0.0';

/**
 * Validates that a template's Capability Manifest declares distinct visual identity
 * separate from orchestration mode.
 */
export function validateTemplateIdentity(manifest = {}) {
  const id = manifest.templateId ?? 'unknown';
  const identity = manifest.templateIdentity;
  const errors = [];

  if (!identity || typeof identity !== 'object') {
    return {
      valid: false,
      templateId: id,
      errors: [`Template "${id}" is missing templateIdentity block.`],
    };
  }

  for (const field of ['visualIdentity', 'motionPersonality', 'titleGrammar']) {
    if (!identity[field] || typeof identity[field] !== 'string') {
      errors.push(`templateIdentity.${field} must be a non-empty string.`);
    }
  }
  if (!Array.isArray(identity.contentTransitionVocabulary) || identity.contentTransitionVocabulary.length === 0) {
    errors.push('templateIdentity.contentTransitionVocabulary must list at least one content transition.');
  }
  if (!Array.isArray(identity.primaryVisualVocabulary) || identity.primaryVisualVocabulary.length === 0) {
    errors.push('templateIdentity.primaryVisualVocabulary must list at least one primary visual capability.');
  }

  return {
    valid: errors.length === 0,
    templateId: id,
    identity,
    errors,
  };
}

/**
 * Detects low-quality Continuous Canvas bypasses in generated TSX source:
 * - Phase-exclusive conditional mounting (`{phase.id === 'x' && ...}`) with >= 4 branches
 *   and NO overlapping content transition or persistent object lifecycle.
 * - Fixed Research-Model-style uniform header copied verbatim onto non-Research-Model templates.
 */
export function detectContinuousCanvasBypass(sourceCode = '', options = {}) {
  const {templateId = 'creative/synthetic'} = options;
  const findings = [];

  const phaseBranches = (sourceCode.match(/phase\.id\s*===\s*['"][^'"]+['"]\s*&&/g) ?? []).length;
  const hasContentTransition =
    /ContentTransitionLayer|PersistentCanvas|ContinuousResearchWorkspace|TransitionEngine|interpolateSvgPath|data-content-transition|p[A-Z]\w*Exit/.test(sourceCode);

  if (phaseBranches >= 4 && !hasContentTransition) {
    findings.push({
      severity: 'ERROR',
      code: 'PHASE_EXCLUSIVE_UNMOUNT_BYPASS',
      phaseBranches,
      message: `Detected ${phaseBranches} phase-exclusive conditional branches without overlapping content transitions or persistent object handoff.`,
      suggestedFix: 'Use ContentTransitionLayer, PersistentCanvas, FreeComposition, or overlapping enter/exit lifecycles instead of hard unmount/remount.',
    });
  }

  // Flag automatic first-word accenting in title
  if (/words\[0\].*color:\s*['"]#006C65['"]|firstWordAccent\s*=\s*true/i.test(sourceCode)) {
    findings.push({
      severity: 'ERROR',
      code: 'FORBIDDEN_AUTO_FIRST_WORD_ACCENT',
      message: 'Automatic first-word teal accent on titles is forbidden; use intentional semantic emphasis.',
    });
  }

  // Flag non-research-model template using fixed Research Model workspace wrapper
  if (templateId !== 'creative/research-model-intro-flow' && /<ContinuousResearchWorkspace\b/.test(sourceCode)) {
    findings.push({
      severity: 'ERROR',
      code: 'TEMPLATE_IDENTITY_COLLAPSE',
      message: `Template "${templateId}" must not use ContinuousResearchWorkspace; preserve its own visual identity.`,
    });
  }

  return {
    passed: findings.filter(f => f.severity === 'ERROR').length === 0,
    phaseBranches,
    hasContentTransition,
    findings,
  };
}

/**
 * Narration Coverage QA: verifies that long phases (> 10s) contain multiple semantic
 * visual beats rather than a single entrance animation followed by prolonged stillness.
 */
export function auditNarrationBeatsCoverage(phases = [], options = {}) {
  const {longPhaseThresholdSec = 10, minBeatsPerLongPhase = 2} = options;
  const findings = [];

  for (const ph of phases) {
    const dur = Number((ph.end ?? 0) - (ph.start ?? 0));
    const beats = Array.isArray(ph.beats) ? ph.beats : [];
    const hasIntentionalHold = Array.isArray(ph.intentionalHolds) && ph.intentionalHolds.length > 0;
    if (dur > longPhaseThresholdSec && beats.length < minBeatsPerLongPhase && !hasIntentionalHold) {
      findings.push({
        severity: 'ERROR',
        code: 'LONG_PHASE_INSUFFICIENT_VISUAL_BEATS',
        phaseId: ph.id,
        durationSec: Number(dur.toFixed(2)),
        beatCount: beats.length,
        message: `Phase "${ph.id}" lasts ${dur.toFixed(1)}s (> ${longPhaseThresholdSec}s) with only ${beats.length} visual beat(s) and no declared intentional hold.`,
      });
    }
  }

  return {
    passed: findings.filter(f => f.severity === 'ERROR').length === 0,
    checkedPhases: phases.length,
    findings,
  };
}

