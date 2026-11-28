/**
 * Visual Diversity & Semantic Direction Guard (v1.0.0)
 *
 * Lightweight, structured storyboard/plan visual fingerprinting, repetition prevention,
 * and mechanism-level semantic integrity verification for Synthetic, Template-Chart,
 * and future Template Factory templates.
 *
 * Zero heavy computer vision, zero external dependencies, zero hardcoded single-style lock-in.
 */

export const VISUAL_DIVERSITY_GUARD_VERSION = '1.0.0';

export const VALID_REPETITION_EXCEPTIONS = new Set([
  'continue-object',
  'before-after-compare',
  'staged-model-evolution',
  'pedagogical-callback',
  'update-existing-object',
  'shared-mechanism-comparison',
]);

export const STATISTICAL_MECHANISMS = [
  'survey-screening',
  'outlier-detection',
  'cronbach-alpha',
  'efa',
  'efa-cross-loading',
  'correlation',
  'regression',
  'outer-loading',
  'htmt',
  'bootstrapping',
  'path-coefficients',
  'measurement-model',
  'group-comparison',
  'time-trend',
  'distribution',
  'composition',
  'statistical-table',
];

const CHART_DATA_TYPE_MAP = {
  'group-comparison': ['bar', 'grouped-bar', 'ranked-bar', 'dot-plot'],
  'time-trend': ['line', 'area', 'slope-chart'],
  'relationship': ['scatter', 'correlation-scatter', 'regression-scatter'],
  'correlation': ['scatter', 'correlation-scatter', 'heatmap-matrix'],
  'distribution': ['histogram', 'density-curve', 'boxplot', 'distribution'],
  'composition': ['stacked-bar', 'donut', 'treemap', 'waffle'],
  'test-result': ['stat-table', 'kpi-cards', 'summary-table'],
  'coefficients': ['coefficient-plot', 'forest-plot', 'path-bars', 'regression-plot'],
};

/**
 * Infers the underlying statistical / conceptual mechanism from a scene's explicit
 * semanticMechanism field or its narration/title/callout corpus.
 */
export function inferSemanticMechanism(scene = {}) {
  if (scene.semanticMechanism && typeof scene.semanticMechanism === 'string') {
    return scene.semanticMechanism;
  }
  const corpus = [
    scene.id ?? '',
    scene.title ?? '',
    scene.concept ?? '',
    typeof scene.narration === 'string' ? scene.narration : scene.narration?.text ?? '',
    ...(scene.visuals ?? []).map(v => `${v.id ?? ''} ${v.label ?? ''} ${v.title ?? ''} ${v.semanticMechanism ?? ''}`),
  ].join(' ').toLowerCase();

  if (/cross[- ]?load|tải chéo/.test(corpus)) return 'efa-cross-loading';
  if (/cronbach|alpha|nhất quán nội bộ|internal consistency/.test(corpus)) return 'cronbach-alpha';
  if (/\befe\b|\befa\b|khám phá nhân tố|exploratory factor|nhóm nhân tố/.test(corpus)) return 'efa';
  if (/htmt|phân biệt|discriminant/.test(corpus)) return 'htmt';
  if (/bootstrap|lấy mẫu lặp/.test(corpus)) return 'bootstrapping';
  if (/outer load|tải ngoài|indicator.*construct/.test(corpus)) return 'outer-loading';
  if (/measurement model|mô hình đo lường/.test(corpus)) return 'measurement-model';
  if (/path coeff|hệ số đường dẫn/.test(corpus)) return 'path-coefficients';
  if (/regression|hồi quy|dự báo|predictor/.test(corpus)) return 'regression';
  if (/correlat|tương quan|scatter|đồng biến|nghịch biến/.test(corpus)) return 'correlation';
  if (/outlier|ngoại lai|mahalanobis|bất thường/.test(corpus)) return 'outlier-detection';
  if (/screening|sàng lọc|longstring|response time|phiếu khảo sát/.test(corpus)) return 'survey-screening';
  if (/histogram|phân bố|distribution/.test(corpus)) return 'distribution';
  if (/xu hướng|theo thời gian|trend/.test(corpus)) return 'time-trend';
  if (/cơ cấu|tỷ trọng|composition/.test(corpus)) return 'composition';
  if (/so sánh nhóm|group comparison/.test(corpus)) return 'group-comparison';
  return 'general-concept';
}

/**
 * Generates a lightweight, deterministic Visual Fingerprint for a scene's primary visual.
 * Captures composition, layout, motion trajectory, interactions, reveal order, and object lineage
 * — never just component or behavior name.
 */
export function computeVisualFingerprint(scene = {}) {
  const visuals = Array.isArray(scene.visuals) ? scene.visuals : [];
  const primaryVisuals = visuals.filter(v => (v.hierarchy ?? 'PRIMARY') === 'PRIMARY' && v.role !== 'subtitle' && v.role !== 'ticker');
  const active = primaryVisuals.length > 0 ? primaryVisuals : visuals;

  const objectTypes = [...new Set(active.flatMap(v => [
    v.archetype ?? v.visualArchetype ?? v.type ?? v.kind ?? 'generic',
    ...(v.objectTypes ?? []),
  ]))].sort();

  const layoutPattern =
    scene.layoutPattern ??
    active[0]?.layoutPattern ??
    active[0]?.chartType ??
    (active.some(v => v.nodes && v.edges) ? 'node-network' : 'free-canvas');

  const motionSignature = (
    scene.motionSignature ??
    active.map(v => v.motionSignature ?? v.animationSequence ?? v.motion?.kind ?? 'static').join('+')
  ) || 'static';

  const interactionPattern =
    scene.interactionPattern ??
    active[0]?.interactionPattern ??
    (active.some(v => (v.edges?.length ?? 0) > 0) ? 'directed-links' : 'independent');

  const revealOrder = active.map(v => `${v.archetype ?? v.type ?? v.kind ?? 'obj'}:${v.at ?? 0}`).join('>');

  const persistentObjectLineage = [...new Set(
    active.flatMap(v => [v.semanticId, v.carryFrom, ...(v.sharedIds ?? [])].filter(Boolean)),
  )].sort();

  const visualArchetype =
    scene.visualArchetype ??
    active[0]?.visualArchetype ??
    active[0]?.archetype ??
    active[0]?.chartType ??
    active[0]?.type ??
    'unspecified';

  const semanticMechanism = inferSemanticMechanism(scene);

  // Structural signature excludes labels, titles, colors, and numeric coefficients
  // so label-only / color-only / coefficient-only copies produce identical signatures!
  const structuralKey = JSON.stringify({
    visualArchetype,
    objectTypes,
    layoutPattern,
    motionSignature,
    interactionPattern,
  });

  return {
    sceneId: scene.id ?? 'unknown',
    visualArchetype,
    objectTypes,
    layoutPattern,
    motionSignature,
    semanticMechanism,
    interactionPattern,
    revealOrder,
    persistentObjectLineage,
    structuralKey,
    repetitionException: scene.repetitionException ?? null,
    repetitionReason: scene.repetitionReason ?? null,
  };
}

/**
 * Computes structural similarity score [0..1] between two primary visual fingerprints.
 */
export function computeVisualSimilarity(fpA, fpB) {
  if (!fpA || !fpB) return 0;
  let score = 0;
  let weight = 0;

  const add = (w, match) => {
    weight += w;
    if (match) score += w;
  };

  add(0.30, fpA.visualArchetype === fpB.visualArchetype);
  add(0.25, fpA.layoutPattern === fpB.layoutPattern);
  add(0.20, fpA.motionSignature === fpB.motionSignature);
  add(0.15, fpA.interactionPattern === fpB.interactionPattern);

  const setA = new Set(fpA.objectTypes);
  const setB = new Set(fpB.objectTypes);
  const union = new Set([...setA, ...setB]).size;
  const inter = [...setA].filter(x => setB.has(x)).length;
  const jaccard = union > 0 ? inter / union : 1;
  weight += 0.10;
  score += 0.10 * jaccard;

  return Number((score / weight).toFixed(3));
}

function hasValidRepetitionJustification(fpCurr, fpPrev) {
  // 1. Explicit valid exception declared with reason
  if (fpCurr.repetitionException && VALID_REPETITION_EXCEPTIONS.has(fpCurr.repetitionException)) {
    return {allowed: true, reason: `VALID_EXCEPTION:${fpCurr.repetitionException}`};
  }
  // 2. Shared persistent object lineage (continuing/transforming an existing object)
  if (
    fpCurr.persistentObjectLineage.length > 0 &&
    fpCurr.persistentObjectLineage.some(id => fpPrev.persistentObjectLineage.includes(id))
  ) {
    return {allowed: true, reason: 'PERSISTENT_OBJECT_CONTINUATION'};
  }
  // 3. Same semantic mechanism explicitly continuing the same concept
  if (fpCurr.semanticMechanism !== 'general-concept' && fpCurr.semanticMechanism === fpPrev.semanticMechanism) {
    return {allowed: true, reason: 'SAME_SEMANTIC_MECHANISM'};
  }
  return {allowed: false, reason: 'UNJUSTIFIED_REPETITION'};
}

/**
 * Audits an entire video plan for visual repetition, label-only reuse across distinct
 * statistical mechanisms, chart animation monotony, and repetition budget adherence.
 */
export function auditVisualDiversity(plan = {}, options = {}) {
  const {
    similarityThreshold = 0.85,
    maxUnjustifiedRepeats = 0,
    maxSignatureReuseBudget = 2,
  } = options;

  const scenes = Array.isArray(plan.scenes) ? plan.scenes : [];
  const fingerprints = scenes.map(s => computeVisualFingerprint(s));
  const findings = [];
  const signatureCounts = new Map();
  let unjustifiedRepeatCount = 0;

  for (let i = 0; i < fingerprints.length; i++) {
    const curr = fingerprints[i];
    const sigCount = (signatureCounts.get(curr.structuralKey) ?? 0) + 1;
    signatureCounts.set(curr.structuralKey, sigCount);

    for (let j = 0; j < i; j++) {
      const prev = fingerprints[j];
      const sim = computeVisualSimilarity(curr, prev);
      if (sim >= similarityThreshold) {
        const justification = hasValidRepetitionJustification(curr, prev);
        if (!justification.allowed) {
          unjustifiedRepeatCount++;
          const distinctMechanisms =
            curr.semanticMechanism !== prev.semanticMechanism &&
            curr.semanticMechanism !== 'general-concept' &&
            prev.semanticMechanism !== 'general-concept';

          findings.push({
            severity: 'ERROR',
            code: distinctMechanisms ? 'LABEL_ONLY_REUSE_DIFFERENT_MECHANISM' : 'DUPLICATE_SIGNATURE_VISUAL',
            sceneId: curr.sceneId,
            comparedWith: prev.sceneId,
            similarity: sim,
            currMechanism: curr.semanticMechanism,
            prevMechanism: prev.semanticMechanism,
            visualArchetype: curr.visualArchetype,
            message: distinctMechanisms
              ? `Scene "${curr.sceneId}" (${curr.semanticMechanism}) reuses nearly identical visual composition (${sim}) from "${prev.sceneId}" (${prev.semanticMechanism}) without valid exception.`
              : `Scene "${curr.sceneId}" repeats signature visual "${curr.visualArchetype}" from "${prev.sceneId}" (similarity=${sim}) without pedagogical/continuity justification.`,
            suggestedFix: 'Choose a mechanism-specific visual composition, or transform an existing persistent object instead of replaying the same entrance.',
          });
          break;
        }
      }
    }

    // Check Chart monotony: repeated identical bar-grow -> label -> highlight -> reset across >= 3 scenes
    if (sigCount > maxSignatureReuseBudget && !curr.repetitionException) {
      findings.push({
        severity: 'WARNING',
        code: 'REPETITION_BUDGET_EXCEEDED',
        sceneId: curr.sceneId,
        visualArchetype: curr.visualArchetype,
        count: sigCount,
        message: `Visual composition "${curr.visualArchetype}" (${curr.motionSignature}) used ${sigCount} times (budget=${maxSignatureReuseBudget}).`,
      });
    }
  }

  return {
    version: VISUAL_DIVERSITY_GUARD_VERSION,
    passed: findings.filter(f => f.severity === 'ERROR').length === 0 && unjustifiedRepeatCount <= maxUnjustifiedRepeats,
    sceneCount: scenes.length,
    uniqueArchetypes: [...new Set(fingerprints.map(f => f.visualArchetype))],
    uniqueMechanisms: [...new Set(fingerprints.map(f => f.semanticMechanism))],
    unjustifiedRepeatCount,
    fingerprints,
    findings,
  };
}

/**
 * Semantic Visual Integrity Review:
 * Narration Claim -> Visual Mechanism -> Rendered Evidence.
 */
export function auditVisualSemantics(plan = {}) {
  const scenes = Array.isArray(plan.scenes) ? plan.scenes : [];
  const findings = [];

  for (const scene of scenes) {
    const mechanism = inferSemanticMechanism(scene);
    const visuals = Array.isArray(scene.visuals) ? scene.visuals : [];
    const primary = visuals.find(v => (v.hierarchy ?? 'PRIMARY') === 'PRIMARY') ?? visuals[0] ?? {};
    const narration = (typeof scene.narration === 'string' ? scene.narration : scene.narration?.text ?? '').toLowerCase();

    // 1. EFA cross-loading must depict shared/multi-factor links, NOT two isolated groups
    if (mechanism === 'efa-cross-loading') {
      const showsCrossLink =
        primary.hasCrossLoadingLinks === true ||
        primary.interactionPattern === 'multi-factor-cross-link' ||
        (Array.isArray(primary.edges) && hasNodeWithMultipleTargets(primary.edges));
      if (!showsCrossLink) {
        findings.push({
          severity: 'ERROR',
          code: 'SEMANTIC_CROSS_LOADING_MISMATCH',
          sceneId: scene.id,
          message: `Scene "${scene.id}" explains EFA cross-loading but primary visual does not show an item loading onto multiple factors.`,
        });
      }
    }

    // 2. Correlation narration must not be visually framed as causal regression arrows
    if (mechanism === 'correlation' && (primary.visualArchetype === 'causal-arrow-model' || primary.claimsCausality === true)) {
      findings.push({
        severity: 'ERROR',
        code: 'SEMANTIC_CORRELATION_AS_CAUSALITY',
        sceneId: scene.id,
        message: `Scene "${scene.id}" explains correlation but visual depicts causal directional arrows.`,
      });
    }

    // 3. EFA must not be visually framed as directional regression
    if (mechanism === 'efa' && primary.visualArchetype === 'regression-line-plot') {
      findings.push({
        severity: 'ERROR',
        code: 'SEMANTIC_EFA_AS_REGRESSION',
        sceneId: scene.id,
        message: `Scene "${scene.id}" explains EFA but uses a regression visual.`,
      });
    }

    // 4. Proposed hypothesis / unverified model must not fabricate empirical statistics
    if (
      (scene.modelState === 'proposed' || /đề xuất|chưa kiểm chứng|chưa có dữ liệu/.test(narration)) &&
      (primary.fabricatedEmpiricalResults === true || (primary.empiricalClaims === true && !scene.evidence?.length && primary.provenance !== 'user-provided'))
    ) {
      findings.push({
        severity: 'ERROR',
        code: 'FABRICATED_STATISTICAL_RESULTS',
        sceneId: scene.id,
        message: `Scene "${scene.id}" presents a proposed/untested model but includes unverified empirical statistical results.`,
      });
    }

    // 5. Chart data-type appropriateness check (when dataKind is declared)
    if (primary.dataKind && primary.chartType) {
      const allowed = CHART_DATA_TYPE_MAP[primary.dataKind];
      if (allowed && !allowed.includes(primary.chartType)) {
        findings.push({
          severity: 'ERROR',
          code: 'CHART_TYPE_DATA_MISMATCH',
          sceneId: scene.id,
          message: `Scene "${scene.id}" uses chartType "${primary.chartType}" for dataKind "${primary.dataKind}" (expected one of: ${allowed.join(', ')}).`,
        });
      }
    }

    // 6. Data provenance honesty: user-provided data is valid; fabricated external citations are rejected
    if (scene.provenance === 'fabricated' || primary.provenance === 'fabricated') {
      findings.push({
        severity: 'ERROR',
        code: 'INVALID_DATA_PROVENANCE',
        sceneId: scene.id,
        message: `Scene "${scene.id}" uses fabricated provenance instead of verified or user-provided data.`,
      });
    }
  }

  return {
    passed: findings.filter(f => f.severity === 'ERROR').length === 0,
    checkedScenes: scenes.length,
    findings,
  };
}

function hasNodeWithMultipleTargets(edges = []) {
  const counts = new Map();
  for (const e of edges) {
    const src = e.source ?? e.from;
    if (!src) continue;
    counts.set(src, (counts.get(src) ?? 0) + 1);
    if (counts.get(src) >= 2) return true;
  }
  return false;
}

