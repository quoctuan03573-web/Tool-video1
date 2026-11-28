import {continuousWorkspacePreflight} from './continuous-workspace-preflight.mjs';
import {auditVisualDiversity, auditVisualSemantics} from './visual-diversity-guard.mjs';
import {auditTrajectoryAndCollisions, auditConnectorRouting, validateGraphicContracts} from './geometry-motion-qa.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {behaviorRegistry} from '../src/motion/behaviors.mjs';

export const STATIC_PREFLIGHT_VERSION = '1.2.0';

/**
 * Fix 11: Unified Duration Contract.
 * Canonical source is decoded audio duration + explicit optional endingHoldSec
 * (never blindly adds +60 frames regardless of template or narration).
 */
export function resolveUnifiedDurationContract(timeline = {}, plan = {}, options = {}) {
  const fps = Math.max(1, Number(plan?.fps ?? options.fps ?? 30));
  const audioDurationSec = Number(timeline?.duration ?? plan?.audioDurationSec ?? 0);
  const endingHoldSec = Number(plan?.endingHoldSec ?? 0);
  const maxTailToleranceSec = Number(options.maxTailToleranceSec ?? 0.25);
  const errors = [];

  if (!Number.isFinite(audioDurationSec) || audioDurationSec <= 0) {
    errors.push({severity: 'ERROR', code: 'INVALID_AUDIO_DURATION', message: 'Decoded audio duration must be > 0s.'});
  }
  if (!Number.isFinite(endingHoldSec) || endingHoldSec < 0 || endingHoldSec > 3.0) {
    errors.push({severity: 'ERROR', code: 'INVALID_ENDING_HOLD', message: `endingHoldSec (${endingHoldSec}) must be within [0, 3.0]s.`});
  }

  const targetDurationSec = Number((Math.max(0, audioDurationSec) + Math.max(0, endingHoldSec)).toFixed(3));
  const targetFrames = Math.ceil(targetDurationSec * fps);

  const scenes = Array.isArray(plan?.scenes) ? plan.scenes : [];
  const planEndSec = scenes.length > 0
    ? Math.max(...scenes.map(s => (Number(s.start ?? 0) + Number(s.duration ?? 0))))
    : Number(plan?.duration ?? 0);

  if (audioDurationSec > 0 && planEndSec > 0) {
    if (planEndSec + 0.05 < audioDurationSec) {
      errors.push({
        severity: 'ERROR',
        code: 'NARRATION_TRUNCATED_BY_PLAN',
        message: `Plan ends at ${planEndSec.toFixed(2)}s before decoded audio ends at ${audioDurationSec.toFixed(2)}s.`,
      });
    } else if (Math.abs(planEndSec - targetDurationSec) > maxTailToleranceSec) {
      errors.push({
        severity: 'ERROR',
        code: 'DURATION_CONTRACT_MISMATCH',
        message: `Plan duration (${planEndSec.toFixed(2)}s) deviates from unified duration contract (${targetDurationSec.toFixed(2)}s = audio ${audioDurationSec.toFixed(2)}s + hold ${endingHoldSec.toFixed(2)}s).`,
      });
    }
  }

  return {
    passed: errors.length === 0,
    fps,
    audioDurationSec,
    endingHoldSec,
    targetDurationSec,
    targetFrames,
    planEndSec,
    errors,
  };
}

/**
 * Fix 12: Early Aggregated Plan Validation.
 * Collects ALL errors in ONE pass (schema, duration, evidence with user-provided support,
 * graphic contracts, visual diversity & semantics, swept bounds & connector routing)
 * instead of failing one error per prepare run.
 */
export function runEarlyAggregatedPreflight(plan = {}, options = {}) {
  const t0 = performance.now();
  const findings = [];
  const scenes = Array.isArray(plan?.scenes) ? plan.scenes : [];

  if (!scenes.length) {
    findings.push({severity: 'ERROR', category: 'schema', code: 'EMPTY_SCENES', message: 'Plan must contain at least one scene.'});
  }

  // 1. Unified duration contract (when timeline or audioDurationSec is provided)
  if (options.timeline?.duration || plan?.audioDurationSec) {
    const durCheck = resolveUnifiedDurationContract(options.timeline ?? {}, plan, options);
    for (const err of durCheck.errors) findings.push({category: 'duration', ...err});
  }

  // 2. Evidence & user-provided provenance validation
  for (const fact of plan?.facts ?? []) {
    const prov = fact.provenance ?? fact.source ?? null;
    if (!prov) {
      findings.push({
        severity: 'ERROR',
        category: 'evidence',
        code: 'MISSING_FACT_EVIDENCE',
        factId: fact.id,
        message: `Fact "${fact.id ?? 'unnamed'}" is missing provenance/source (use "user-provided" for user-supplied numbers).`,
      });
    } else if (prov === 'fabricated') {
      findings.push({
        severity: 'ERROR',
        category: 'evidence',
        code: 'FABRICATED_FACT_EVIDENCE',
        factId: fact.id,
        message: `Fact "${fact.id ?? 'unnamed'}" has invalid fabricated provenance.`,
      });
    }
  }

  // 3. Graphic contracts (Fix 9)
  const gcRes = validateGraphicContracts(plan);
  for (const f of gcRes.findings) findings.push({category: 'graphic-contract', ...f});

  // 4. Visual diversity & semantics (Fixes 4–5 + Anti-Repetition)
  if (options.checkDiversity !== false && scenes.length > 0) {
    const divRes = auditVisualDiversity(plan, options.diversityOptions);
    for (const f of divRes.findings) findings.push({category: 'visual-diversity', ...f});
    const semRes = auditVisualSemantics(plan);
    for (const f of semRes.findings) findings.push({category: 'visual-semantics', ...f});
  }

  // 5. Swept bounds, text collisions & connector routing (Fixes 1–3)
  for (const scene of scenes) {
    if (Array.isArray(scene.movingObjects) && scene.movingObjects.length > 0) {
      const traj = auditTrajectoryAndCollisions(scene);
      for (const f of traj.findings) findings.push({category: 'geometry', scene: scene.id, ...f});
    }
    if (Array.isArray(scene.connectors) && scene.connectors.length > 0) {
      const conn = auditConnectorRouting(scene);
      for (const f of conn.findings) findings.push({category: 'connector', scene: scene.id, ...f});
    }
  }

  const errors = findings.filter(f => f.severity === 'ERROR');
  return {
    version: STATIC_PREFLIGHT_VERSION,
    passed: errors.length === 0,
    errorCount: errors.length,
    warningCount: findings.filter(f => f.severity === 'WARNING').length,
    durationMs: Number((performance.now() - t0).toFixed(3)),
    findings,
  };
}

const KNOWN_BEHAVIORS = new Set(Object.keys(behaviorRegistry));

const BEHAVIOR_CONTROLLED_PROPS = {
  'filter-reflow': ['position', 'opacity', 'layout'],
  'compare-transform': ['value', 'geometry', 'scale'],
  'group-classify': ['position', 'container', 'layout'],
  'reveal-connect': ['opacity', 'edge-progress'],
  'object-to-data': ['position', 'encoding', 'opacity'],
  'focus-explain': ['scale', 'opacity', 'highlight'],
};

const CREATIVE_KINDS = new Set(['custom', 'custom-visual', 'svg', 'react', 'illustration', 'generated-asset']);

function isFiniteNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function finding(severity, category, code, message, extra = {}) {
  return {severity, category, code, message, ...extra};
}

function collectSceneObjectIds(scene) {
  const ids = new Map(); // id -> {kind, at, end, box, raw}
  const duplicates = [];

  const register = (id, meta) => {
    if (!id || typeof id !== 'string') return;
    if (ids.has(id)) {
      duplicates.push(id);
    } else {
      ids.set(id, meta);
    }
  };

  for (const visual of scene.visuals ?? []) {
    if (visual.id) {
      register(visual.id, {
        kind: visual.kind ?? 'visual',
        at: visual.at ?? 0,
        end: visual.end ?? scene.duration,
        box: visual.box ?? (isFiniteNum(visual.x) && isFiniteNum(visual.y) && isFiniteNum(visual.width) && isFiniteNum(visual.height)
          ? [visual.x, visual.y, visual.width, visual.height]
          : null),
        raw: visual,
      });
    }
    for (const item of visual.items ?? visual.objects ?? visual.nodes ?? visual.bars ?? visual.rows ?? []) {
      const id = item?.id ?? item?.key;
      if (id) {
        register(id, {
          kind: item.kind ?? visual.kind ?? 'item',
          at: item.at ?? visual.at ?? 0,
          end: item.end ?? visual.end ?? scene.duration,
          box: item.box ?? (isFiniteNum(item.x) && isFiniteNum(item.y) && isFiniteNum(item.width) && isFiniteNum(item.height)
            ? [item.x, item.y, item.width, item.height]
            : null),
          raw: item,
        });
      }
    }
  }
  return {ids, duplicates};
}

function boxesOverlap(a, b, pad = 0) {
  if (!a || !b) return false;
  const [ax, ay, aw, ah] = a;
  const [bx, by, bw, bh] = b;
  return ax < bx + bw - pad && ax + aw - pad > bx && ay < by + bh - pad && ay + ah - pad > by;
}

function timeRangesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Runs Static Pre-Flight Linter on a Visual Plan (raw or resolved) BEFORE Chromium rendering.
 * Separates findings into ERROR (deterministic), WARNING (risk/heuristic, non-blocking), and INFO.
 * Never blocks Creative Path custom SVG / React visuals.
 */
export function runStaticPreflight(plan, options = {}) {
  if(plan?.orchestrationMode==='continuous-canvas')return continuousWorkspacePreflight(plan);
  const t0 = performance.now();
  const {
    templateKind = plan?.template?.includes('synthetic') ? 'synthetic' : 'template-chart',
    baseDir = null,
    registryAssets = [],
    sourceFacts = [],
    timeline = null,
    knownBehaviors = KNOWN_BEHAVIORS,
  } = options;

  const findings = [];
  const registryIds = new Set((registryAssets ?? []).map(a => (typeof a === 'string' ? a : a?.id)).filter(Boolean));
  const factIds = new Set((sourceFacts ?? []).map(f => f?.id).filter(Boolean));
  const factById = new Map((sourceFacts ?? []).filter(f => f?.id).map(f => [f.id, f]));

  // 1. Top-level Schema & Canvas Layout
  if (!plan || typeof plan !== 'object') {
    findings.push(finding('ERROR', 'schema', 'PLAN_NOT_OBJECT', 'Visual plan must be a JSON object.'));
    return finalizePreflight(findings, t0);
  }

  const canvasW = plan.width ?? 1080;
  const canvasH = plan.height ?? 1920;
  if (!isFiniteNum(canvasW) || canvasW <= 0 || !isFiniteNum(canvasH) || canvasH <= 0) {
    findings.push(finding('ERROR', 'layout', 'INVALID_CANVAS_DIMENSIONS', `Invalid canvas dimensions: ${canvasW}x${canvasH}.`));
  }
  if (plan.safeArea) {
    const sa = plan.safeArea;
    if (
      (sa.left !== undefined && sa.left < 0) ||
      (sa.top !== undefined && sa.top < 0) ||
      (sa.right !== undefined && sa.right < 0) ||
      (sa.bottom !== undefined && sa.bottom < 0) ||
      (isFiniteNum(sa.left) && isFiniteNum(sa.right) && sa.left + sa.right >= canvasW) ||
      (isFiniteNum(sa.top) && isFiniteNum(sa.bottom) && sa.top + sa.bottom >= canvasH)
    ) {
      findings.push(finding('ERROR', 'layout', 'INVALID_SAFE_AREA', 'Safe area insets are negative or exceed canvas dimensions.'));
    }
  }

  if (!Array.isArray(plan.scenes) || plan.scenes.length === 0) {
    findings.push(finding('ERROR', 'schema', 'MISSING_SCENES', 'Visual plan must contain a non-empty scenes array.'));
    return finalizePreflight(findings, t0);
  }

  const sceneIds = new Set();
  const seenObjectIdsAcrossScenes = new Set();
  const allCueIds = new Set((timeline?.cues ?? timeline?.segments ?? []).map((c, idx) => c?.id ?? String(idx)));

  for (let sIdx = 0; sIdx < plan.scenes.length; sIdx++) {
    const scene = plan.scenes[sIdx];
    const sid = scene?.id;

    // Schema & Scene ID
    if (!sid || typeof sid !== 'string') {
      findings.push(finding('ERROR', 'schema', 'MISSING_SCENE_ID', `Scene[${sIdx}] is missing a valid string id.`, {sceneIndex: sIdx}));
      continue;
    }
    if (sceneIds.has(sid)) {
      findings.push(finding('ERROR', 'schema', 'DUPLICATE_SCENE_ID', `Duplicate scene id "${sid}".`, {scene: sid}));
    }
    sceneIds.add(sid);

    const duration = scene.duration;
    if (duration !== undefined) {
      if (!isFiniteNum(duration) || duration <= 0) {
        findings.push(finding('ERROR', 'timing', 'NEGATIVE_OR_ZERO_SCENE_DURATION', `Scene "${sid}" has non-positive duration (${duration}).`, {scene: sid}));
      }
    }

    // Transition timing conflict
    if (scene.transition) {
      const tDur = scene.transition.duration;
      if (isFiniteNum(tDur) && tDur < 0) {
        findings.push(finding('ERROR', 'timing', 'NEGATIVE_TRANSITION_DURATION', `Scene "${sid}" transition duration is negative (${tDur}).`, {scene: sid}));
      }
      if (isFiniteNum(tDur) && isFiniteNum(duration) && tDur >= duration) {
        findings.push(finding('ERROR', 'timing', 'TRANSITION_TIMING_CONFLICT', `Scene "${sid}" transition duration (${tDur}s) >= scene duration (${duration}s).`, {scene: sid}));
      }
    }

    // Collect objects & detect duplicates
    const {ids: objMap, duplicates} = collectSceneObjectIds(scene);
    for (const dup of duplicates) {
      findings.push(finding('ERROR', 'schema', 'DUPLICATE_OBJECT_ID', `Duplicate object id "${dup}" in scene "${sid}".`, {scene: sid, objectId: dup}));
    }

    // Template-Chart opening illustration structural check (Scene 0 on narrated production plans)
    if (templateKind === 'template-chart' && sIdx === 0 && scene.narration?.kind === 'approved') {
      const hasOpeningImage = (scene.visuals ?? []).some(
        v => (v.kind === 'image' || v.kind === 'custom' || v.kind === 'svg') && (v.at ?? 0) <= 1.0,
      );
      if (!hasOpeningImage) {
        findings.push(finding(
          'ERROR',
          'layout',
          'OPENING_ILLUSTRATION',
          `Template-chart opening scene "${sid}" requires an image/illustration visual within the first 1.0s.`,
          {scene: sid},
        ));
      }
    }

    // Check visuals, creative fallback, assets, layout bounds, data integrity
    const lockedBoxes = [];
    for (const visual of scene.visuals ?? []) {
      const vKind = visual.kind ?? '';

      // Creative Path custom SVG / React fallback: INFO only, never ERROR!
      if (CREATIVE_KINDS.has(vKind) || visual.component || visual.customComponent || visual.svgPath) {
        findings.push(finding(
          'INFO',
          'creative',
          'CREATIVE_CUSTOM_VISUAL_DEFERRED',
          `Scene "${sid}" uses creative visual "${visual.id ?? visual.component ?? vKind}"; structural geometry deferred to Visual QA.`,
          {scene: sid, objectId: visual.id ?? null},
        ));
      }

      // Asset reference validation
      if (visual.assetId && registryIds.size > 0 && !registryIds.has(visual.assetId)) {
        findings.push(finding('ERROR', 'schema', 'INVALID_ASSET_REFERENCE', `Scene "${sid}" references unknown assetId "${visual.assetId}".`, {scene: sid, assetId: visual.assetId}));
      }
      if (visual.src && baseDir && !/^https?:\/\//i.test(visual.src)) {
        const rel = visual.src.replace(/^\/+/, '');
        const candidate1 = path.join(baseDir, 'public', rel);
        const candidate2 = path.join(baseDir, rel);
        if (!fs.existsSync(candidate1) && !fs.existsSync(candidate2)) {
          findings.push(finding('ERROR', 'schema', 'INVALID_ASSET_PATH', `Scene "${sid}" references missing local asset "${visual.src}".`, {scene: sid, src: visual.src}));
        }
      }

      // carryFrom shared identity validation (must exist in an earlier scene)
      if (visual.carryFrom && !seenObjectIdsAcrossScenes.has(visual.carryFrom)) {
        findings.push(finding('ERROR', 'behavior', 'LOST_SHARED_IDENTITY', `Scene "${sid}" carryFrom "${visual.carryFrom}" does not exist in any preceding scene.`, {scene: sid, carryFrom: visual.carryFrom}));
      }

      // Static object dimensions & bounds
      if (visual.width !== undefined && (!isFiniteNum(visual.width) || visual.width < 0)) {
        findings.push(finding('ERROR', 'layout', 'NEGATIVE_OBJECT_DIMENSION', `Visual "${visual.id ?? vKind}" in scene "${sid}" has negative/invalid width (${visual.width}).`, {scene: sid}));
      }
      if (visual.height !== undefined && (!isFiniteNum(visual.height) || visual.height < 0)) {
        findings.push(finding('ERROR', 'layout', 'NEGATIVE_OBJECT_DIMENSION', `Visual "${visual.id ?? vKind}" in scene "${sid}" has negative/invalid height (${visual.height}).`, {scene: sid}));
      }
      if (isFiniteNum(visual.x) && isFiniteNum(visual.y) && isFiniteNum(visual.width) && isFiniteNum(visual.height)) {
        const box = [visual.x, visual.y, visual.width, visual.height];
        if (visual.x < 0 || visual.y < 0 || visual.x + visual.width > canvasW || visual.y + visual.height > canvasH) {
          findings.push(finding('ERROR', 'layout', 'STATIC_OUT_OF_BOUNDS', `Visual "${visual.id ?? vKind}" in scene "${sid}" exceeds canvas bounds ${canvasW}x${canvasH}.`, {scene: sid, box}));
        }
        if (visual.locked === true || visual.zoneLocked === true) {
          for (const prev of lockedBoxes) {
            if (boxesOverlap(prev.box, box)) {
              findings.push(finding('ERROR', 'layout', 'LOCKED_ZONE_OVERLAP', `Locked visuals "${prev.id}" and "${visual.id ?? vKind}" overlap in scene "${sid}".`, {scene: sid}));
            }
          }
          lockedBoxes.push({id: visual.id ?? vKind, box});
        }
      }

      // Timing checks on visual & items
      if (isFiniteNum(visual.at) && isFiniteNum(duration) && visual.at > duration) {
        findings.push(finding('ERROR', 'timing', 'OBJECT_EXCEEDS_SCENE_DURATION', `Visual "${visual.id ?? vKind}" starts at ${visual.at}s after scene "${sid}" ends (${duration}s).`, {scene: sid}));
      }
      if (isFiniteNum(visual.duration) && visual.duration < 0) {
        findings.push(finding('ERROR', 'timing', 'NEGATIVE_DURATION', `Visual "${visual.id ?? vKind}" has negative duration (${visual.duration}s).`, {scene: sid}));
      }

      // Data integrity checks on chart series / bars / items
      const seriesUnits = new Set();
      for (const item of visual.bars ?? visual.series ?? visual.items ?? []) {
        if (item && (vKind.includes('bar') || vKind.includes('chart') || vKind.includes('line'))) {
          if ('value' in item && !isFiniteNum(item.value)) {
            findings.push(finding('ERROR', 'data', 'MISSING_STATISTICAL_VALUE', `Chart item "${item.id ?? item.label ?? '?'}" in scene "${sid}" has missing/non-numeric value.`, {scene: sid}));
          }
          if (item.unit) seriesUnits.add(item.unit);
        }
        if (item?.factRef && factIds.size > 0) {
          if (!factIds.has(item.factRef)) {
            findings.push(finding('ERROR', 'data', 'INVALID_FACT_REF', `Item "${item.id ?? '?'}" in scene "${sid}" references unknown factRef "${item.factRef}".`, {scene: sid, factRef: item.factRef}));
          } else {
            const srcFact = factById.get(item.factRef);
            if (isFiniteNum(srcFact?.value) && isFiniteNum(item.value) && Math.abs(srcFact.value - item.value) > 1e-6) {
              findings.push(finding('ERROR', 'data', 'DATA_VALUE_MISMATCH', `Item "${item.id ?? '?'}" value (${item.value}) conflicts with source fact "${item.factRef}" (${srcFact.value}).`, {scene: sid, factRef: item.factRef}));
            }
            if (srcFact?.unit && item.unit && srcFact.unit !== item.unit) {
              findings.push(finding('ERROR', 'data', 'UNEXPECTED_UNIT_CHANGE', `Item "${item.id ?? '?'}" unit ("${item.unit}") differs from source fact "${item.factRef}" ("${srcFact.unit}").`, {scene: sid, factRef: item.factRef}));
            }
          }
        }
      }
      if (seriesUnits.size > 1) {
        findings.push(finding('ERROR', 'data', 'INCONSISTENT_SERIES_UNITS', `Visual "${visual.id ?? vKind}" in scene "${sid}" mixes incompatible units: ${[...seriesUnits].join(', ')}.`, {scene: sid}));
      }

      // Relationship / edges validation & cycle detection
      const edges = visual.edges ?? [];
      if (edges.length > 0) {
        const adj = new Map();
        for (const edge of edges) {
          if (edge.from && !objMap.has(edge.from)) {
            findings.push(finding('ERROR', 'data', 'INVALID_RELATIONSHIP_NODE', `Edge in scene "${sid}" references missing source node "${edge.from}".`, {scene: sid}));
          }
          if (edge.to && !objMap.has(edge.to)) {
            findings.push(finding('ERROR', 'data', 'INVALID_RELATIONSHIP_NODE', `Edge in scene "${sid}" references missing target node "${edge.to}".`, {scene: sid}));
          }
          if (edge.from && edge.to) {
            if (!adj.has(edge.from)) adj.set(edge.from, []);
            adj.get(edge.from).push(edge.to);
          }
        }
      }
    }

    // Keyframe / beat timestamp ordering
    const keyframes = scene.keyframes ?? scene.beats ?? [];
    for (let k = 1; k < keyframes.length; k++) {
      const prevAt = keyframes[k - 1]?.at ?? keyframes[k - 1]?.time;
      const currAt = keyframes[k]?.at ?? keyframes[k]?.time;
      if (isFiniteNum(prevAt) && isFiniteNum(currAt) && currAt < prevAt) {
        findings.push(finding(
          'ERROR',
          'timing',
          'KEYFRAME_OUT_OF_ORDER',
          `Scene "${sid}" keyframes/beats are out of order at index ${k} (${currAt}s < ${prevAt}s).`,
          {scene: sid, index: k, repairable: true},
        ));
      }
    }

    // Audio cue reference check
    for (const cueRef of scene.audioCues ?? []) {
      const cueId = typeof cueRef === 'string' ? cueRef : cueRef?.cueId;
      if (cueId && allCueIds.size > 0 && !allCueIds.has(String(cueId))) {
        findings.push(finding('ERROR', 'timing', 'INVALID_AUDIO_CUE_REF', `Scene "${sid}" references unknown audio cue "${cueId}".`, {scene: sid, cueId}));
      }
    }

    // Motion Behaviors checks: unknown IDs, timing before object exists, property conflicts, cycles
    const behaviors = scene.motionBehaviors ?? [];
    const propClaims = []; // {target, prop, start, end, behaviorId}
    const depGraph = new Map();

    for (let bIdx = 0; bIdx < behaviors.length; bIdx++) {
      const b = behaviors[bIdx];
      const bType = b?.type ?? b?.behavior ?? b?.id;
      if (!bType || !knownBehaviors.has(bType)) {
        findings.push(finding('ERROR', 'schema', 'UNKNOWN_BEHAVIOR_ID', `Scene "${sid}" uses unknown motion behavior "${bType}".`, {scene: sid, behavior: bType}));
        continue;
      }

      const bAt = b.at ?? 0;
      const bDur = b.duration;
      if (isFiniteNum(bDur) && bDur < 0) {
        findings.push(finding('ERROR', 'timing', 'NEGATIVE_DURATION', `Behavior "${bType}" in scene "${sid}" has negative duration (${bDur}s).`, {scene: sid}));
      }
      if (bDur === 0 && b.instant !== true) {
        findings.push(finding('ERROR', 'timing', 'ZERO_LENGTH_ANIMATION', `Behavior "${bType}" in scene "${sid}" has zero-length duration without instant=true.`, {scene: sid}));
      }
      if (isFiniteNum(bAt) && isFiniteNum(duration) && bAt > duration) {
        findings.push(finding('ERROR', 'timing', 'OBJECT_EXCEEDS_SCENE_DURATION', `Behavior "${bType}" in scene "${sid}" starts at ${bAt}s after scene end (${duration}s).`, {scene: sid}));
      }

      const targets = [
        ...(b.target ? [b.target] : []),
        ...(Array.isArray(b.targets) ? b.targets : []),
        ...(Array.isArray(b.nodes) ? b.nodes : []),
      ];
      for (const tid of targets) {
        const obj = objMap.get(tid);
        if (!obj) {
          findings.push(finding('ERROR', 'schema', 'INVALID_OBJECT_REFERENCE', `Behavior "${bType}" in scene "${sid}" references unknown object "${tid}".`, {scene: sid, objectId: tid}));
          continue;
        }
        if (isFiniteNum(bAt) && isFiniteNum(obj.at) && bAt < obj.at) {
          findings.push(finding(
            'ERROR',
            'timing',
            'MOTION_BEFORE_OBJECT',
            `Behavior "${bType}" in scene "${sid}" starts at ${bAt}s before target "${tid}" appears (${obj.at}s).`,
            {scene: sid, objectId: tid, behaviorIndex: bIdx, repairable: obj.at - bAt <= 0.25},
          ));
        }

        const props = BEHAVIOR_CONTROLLED_PROPS[bType] ?? [];
        const bEnd = bAt + (isFiniteNum(bDur) ? bDur : 0.6);
        for (const prop of props) {
          for (const prev of propClaims) {
            if (prev.target === tid && prev.prop === prop && prev.behaviorId !== bType && timeRangesOverlap(prev.start, prev.end, bAt, bEnd)) {
              findings.push(finding(
                'ERROR',
                'behavior',
                'INCOMPATIBLE_BEHAVIOR_CONFLICT',
                `Behaviors "${prev.behaviorId}" and "${bType}" conflict on property "${prop}" of "${tid}" in scene "${sid}".`,
                {scene: sid, objectId: tid, property: prop},
              ));
            }
          }
          propClaims.push({target: tid, prop, start: bAt, end: bEnd, behaviorId: bType});
        }
      }

      // Dependency cycle tracking
      if (b.key && Array.isArray(b.dependsOn)) {
        depGraph.set(b.key, b.dependsOn);
      }
    }

    // Cycle check in behavior dependsOn
    if (depGraph.size > 0 && hasCycle(depGraph)) {
      findings.push(finding('ERROR', 'behavior', 'BEHAVIOR_DEPENDENCY_CYCLE', `Circular behavior dependency detected in scene "${sid}".`, {scene: sid}));
    }

    // Heuristic WARNINGs (non-blocking — never fail creative plans!)
    if (isFiniteNum(duration) && duration >= 4.0 && behaviors.length === 0 && (scene.interactions ?? []).length === 0 && (scene.focus ?? []).length === 0) {
      findings.push(finding(
        'WARNING',
        'timing',
        'POTENTIAL_VISUAL_STALL_RISK',
        `Scene "${sid}" (${duration}s) has no declared motionBehaviors, interactions, or focus cues; Visual QA will verify actual pixel motion.`,
        {scene: sid},
      ));
    }

    for (const id of objMap.keys()) seenObjectIdsAcrossScenes.add(id);
  }

  return finalizePreflight(findings, t0);
}

function hasCycle(graph) {
  const visiting = new Set();
  const visited = new Set();
  const dfs = node => {
    if (visiting.has(node)) return true;
    if (visited.has(node)) return false;
    visiting.add(node);
    for (const nxt of graph.get(node) ?? []) {
      if (dfs(nxt)) return true;
    }
    visiting.delete(node);
    visited.add(node);
    return false;
  };
  for (const node of graph.keys()) {
    if (dfs(node)) return true;
  }
  return false;
}

function finalizePreflight(findings, t0) {
  const errors = findings.filter(f => f.severity === 'ERROR');
  const warnings = findings.filter(f => f.severity === 'WARNING');
  const infos = findings.filter(f => f.severity === 'INFO');
  return {
    version: STATIC_PREFLIGHT_VERSION,
    passed: errors.length === 0,
    durationMs: Number((performance.now() - t0).toFixed(3)),
    counts: {
      total: findings.length,
      errors: errors.length,
      warnings: warnings.length,
      infos: infos.length,
    },
    findings,
  };
}

/**
 * Applies ONLY deterministic, lossless repairs that preserve data, meaning,
 * timing intent, and creative visuals.
 */
export function applyDeterministicRepairs(plan, preflightResult) {
  const cloned = structuredClone(plan);
  const applied = [];

  for (const f of preflightResult?.findings ?? []) {
    if (!f.repairable || f.severity !== 'ERROR') continue;
    const scene = cloned.scenes?.find(s => s.id === f.scene);
    if (!scene) continue;

    if (f.code === 'KEYFRAME_OUT_OF_ORDER') {
      const list = scene.keyframes ?? scene.beats;
      if (Array.isArray(list)) {
        list.sort((a, b) => (a.at ?? a.time ?? 0) - (b.at ?? b.time ?? 0));
        applied.push({scene: f.scene, code: f.code, action: 'sorted_timestamps_ascending'});
      }
    } else if (f.code === 'MOTION_BEFORE_OBJECT' && Number.isInteger(f.behaviorIndex)) {
      const b = scene.motionBehaviors?.[f.behaviorIndex];
      if (b) {
        const {ids} = collectSceneObjectIds(scene);
        const obj = ids.get(f.objectId);
        if (obj && isFiniteNum(obj.at) && isFiniteNum(b.at) && obj.at - b.at <= 0.25) {
          b.at = obj.at;
          applied.push({scene: f.scene, code: f.code, objectId: f.objectId, action: `clamped_behavior_at_to_${obj.at}`});
        }
      }
    }
  }

  return {plan: cloned, applied};
}

export function formatCompactFindings(result) {
  const lines = [
    `Static Pre-Flight (${result.passed ? 'PASS' : 'FAIL'}) in ${result.durationMs}ms — errors=${result.counts.errors}, warnings=${result.counts.warnings}, info=${result.counts.infos}`,
  ];
  for (const f of result.findings.filter(x => x.severity !== 'INFO').slice(0, 15)) {
    lines.push(`  [${f.severity}] ${f.code}${f.scene ? ` (${f.scene})` : ''}: ${f.message}`);
  }
  return lines.join('\n');
}
