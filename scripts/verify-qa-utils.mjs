import {cacheOptions,scopedQaKeys,checksum,atomicJson} from './scene-asset-cache.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Shared Phase 2A Verify QA utilities for creative/synthetic and creative/template-chart.
 * Provides:
 * - CLI option parsing (--scene, --concurrency, --sampling, --no-cache)
 * - Compact deduplicated error-summary.json & targeted repair-feedback.json builders
 * - Dependency-aware incremental scene resolution & strict cache invalidation
 * - Bounded parallel renderStill worker queue with retries, telemetry & deterministic ordering
 * - Risk-preserving adaptive frame sampling (plus legacy mode for regression comparison)
 */

export function parseVerifyArgs(argv, usage) {
  const args = argv.slice(2);
  const slug = args.find(a => !a.startsWith('-'));
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    throw Error(usage);
  }

  const requestedScenes = [];
  let concurrency = Number(process.env.VERIFY_CONCURRENCY ?? 2);
  let sampling = (process.env.VERIFY_SAMPLING ?? 'adaptive').toLowerCase();
  let noCache = process.env.VERIFY_NO_CACHE === '1';
  let qaCacheOverride = undefined;

  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === '--scene' && args[i + 1]) {
      for (const s of args[++i].split(',').map(v => v.trim()).filter(Boolean)) {
        requestedScenes.push(s);
      }
    } else if (token.startsWith('--scene=')) {
      for (const s of token.slice('--scene='.length).split(',').map(v => v.trim()).filter(Boolean)) {
        requestedScenes.push(s);
      }
    } else if (token === '--concurrency' && args[i + 1]) {
      concurrency = Number(args[++i]);
    } else if (token.startsWith('--concurrency=')) {
      concurrency = Number(token.slice('--concurrency='.length));
    } else if (token === '--sampling' && args[i + 1]) {
      sampling = args[++i].toLowerCase();
    } else if (token.startsWith('--sampling=')) {
      sampling = token.slice('--sampling='.length).toLowerCase();
    } else if (token === '--qa-cache' && args[i + 1]) {
      qaCacheOverride = args[++i].toLowerCase();
    } else if (token.startsWith('--qa-cache=')) {
      qaCacheOverride = token.slice('--qa-cache='.length).toLowerCase();
    } else if (token === '--no-cache') {
      noCache = true;
    }
  }

  if (!Number.isFinite(concurrency) || concurrency < 1) concurrency = 1;
  concurrency = Math.min(4, Math.floor(concurrency));
  if (!['adaptive', 'legacy'].includes(sampling)) sampling = 'adaptive';

  return {
    slug,
    requestedScenes: [...new Set(requestedScenes)],
    concurrency,
    sampling,
    noCache,
    qaCacheOverride,
  };
}

function sha256(value) {
  return crypto.createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
}

function collectFontHashes(project, base) {
  const dirs = [
    path.join(base, 'public/fonts'),
    path.join(project, 'public/fonts'),
  ];
  const entries = [];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).sort()) {
      const full = path.join(dir, name);
      if (fs.lstatSync(full).isFile()) {
        entries.push([
          path.relative(project, full).replaceAll('\\', '/'),
          crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex'),
        ]);
      }
    }
  }
  return entries;
}

export function computeVerifyCacheKeys({project, base, plan, subtitles, runtimeFiles, sampling, scale = 0.5}) {
  if(cacheOptions(base).mode!=='off')return scopedQaKeys({project,base,plan,subtitles,runtimeFiles,sampling,scale});
  const fontHashes = collectFontHashes(project, base);
  const globalPayload = {
    runtimeFiles,
    fontHashes,
    fps: plan.fps,
    width: plan.width,
    height: plan.height,
    facts: plan.facts ?? [],
    publication: plan.publication ?? null,
    theme: plan.theme ?? null,
    rendererConfig: {scale, sampling, validationMode: 'report', includeTheory: true, showSubtitles: true},
  };
  const globalHash = sha256(globalPayload);

  const sceneHashes = {};
  for (let i = 0; i < plan.scenes.length; i++) {
    const scene = plan.scenes[i];
    const prevScene = i > 0 ? plan.scenes[i - 1] : null;
    const overlappingSubtitles = (subtitles ?? []).filter(
      g => g.start < scene.start + scene.duration && g.end > scene.start,
    );
    sceneHashes[scene.id] = sha256({
      scene,
      // Incoming 2-layer transition & shared-element flight depend on previous scene
      previousSceneTransitionDep: prevScene
        ? {
            id: prevScene.id,
            duration: prevScene.duration,
            title: prevScene.title,
            visuals: prevScene.visuals,
            theory: prevScene.theory,
          }
        : null,
      overlappingSubtitles,
    });
  }

  return {globalHash, sceneHashes};
}

export function loadVerifyCache(qaDir) {
  const file = path.join(qaDir, 'verify-cache.json');
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function saveVerifyCache(qaDir, cache) {
  const file = path.join(qaDir, 'verify-cache.json');
  for(const entry of Object.values(cache.scenes??{})){for(const r of entry.results??[]){if(r.file&&fs.existsSync(path.join(qaDir,r.file)))r.pngSha256=checksum(path.join(qaDir,r.file));}}
  atomicJson(file,cache);
}

export function canReuseCachedScene(cache, sceneId, {globalHash, sceneHashes, qaDir, allowFailedReuse = false}) {
  if (!cache || cache.schemaVersion !== 1) return false;
  if (cache.globalHash !== globalHash) return false;
  const entry = cache.scenes?.[sceneId];
  if (!entry || entry.sceneHash !== sceneHashes[sceneId]) return false;
  if (!Array.isArray(entry.results) || !entry.results.length || !entry.measured) return false;
  if (!allowFailedReuse && entry.results.some(r => !['rendered', 'passed'].includes(r.status) || !r.checked || (r.issues ?? []).some(i => i.severity === 'error'))) return false;
  for (const r of entry.results) {
    if (r.file && (!fs.existsSync(path.join(qaDir, r.file)) || !r.pngSha256 || checksum(path.join(qaDir, r.file)) !== r.pngSha256)) return false;
  }
  return true;
}

/**
 * Resolves which scenes must be rendered in an incremental --scene run:
 * - All explicitly requested scenes (full scene)
 * - Immediately following scene S_{i+1} whenever S_i is requested (to verify outgoing transition + shared elements)
 * - Any scene sharing semanticIds / sharedIds with a requested scene
 */
export function resolveTargetScenes(plan, requestedScenes) {
  if (!requestedScenes.length) {
    return {
      mode: 'full',
      targetSceneIds: plan.scenes.map(s => s.id),
      reasons: Object.fromEntries(plan.scenes.map(s => [s.id, ['full-run']])),
    };
  }

  const sceneIds = plan.scenes.map(s => s.id);
  for (const id of requestedScenes) {
    if (!sceneIds.includes(id)) {
      throw Error(`UNKNOWN_SCENE_ID: "${id}" not found in plan.scenes (${sceneIds.join(', ')})`);
    }
  }

  const reasons = {};
  const add = (id, reason) => {
    if (!reasons[id]) reasons[id] = [];
    if (!reasons[id].includes(reason)) reasons[id].push(reason);
  };

  const extractSemanticIds = scene => {
    const out = new Set();
    const walk = v => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') {
        if (typeof v.semanticId === 'string') out.add(v.semanticId);
        if (Array.isArray(v.sharedIds)) v.sharedIds.forEach(id => typeof id === 'string' && out.add(id));
        for (const child of Object.values(v)) walk(child);
      }
    };
    walk(scene);
    return out;
  };

  const semanticByScene = new Map(plan.scenes.map(s => [s.id, extractSemanticIds(s)]));
  const requestedSemantics = new Set();

  for (const id of requestedScenes) {
    add(id, 'requested');
    for (const sem of semanticByScene.get(id) ?? []) requestedSemantics.add(sem);
    const idx = sceneIds.indexOf(id);
    if (idx >= 0 && idx + 1 < sceneIds.length) {
      add(sceneIds[idx + 1], `outgoing-transition-from:${id}`);
    }
  }

  for (const scene of plan.scenes) {
    if (reasons[scene.id]) continue;
    const sems = semanticByScene.get(scene.id);
    for (const sem of sems) {
      if (requestedSemantics.has(sem)) {
        add(scene.id, `shared-element:${sem}`);
      }
    }
  }

  const targetSceneIds = sceneIds.filter(id => Boolean(reasons[id]));
  return {mode: 'incremental', targetSceneIds, reasons};
}

/**
 * Risk-preserving Adaptive Sampling (plus exact 'legacy' mode for regression comparisons).
 * Always preserves:
 * - Scene start (0.1s), midpoint, end (duration - 0.05s)
 * - Transition boundaries (all 5 boundary frames)
 * - 1-second motion grid (guarantees actual-motion <= 1.5s interval contract)
 * - Subtitle appearance & midpoints
 * - Start / midpoint / end of every visual beat & keyframe
 * - Dense 5-point motion arc (0%, 25%, 50%, 75%, 100%) for moving/interacting objects (collision-risk windows)
 * - 1-frame continuity pairs (t - 1/fps, t) at motion/interaction start boundaries for jump detection
 */
export function buildSampleTimes(scene, sceneIndex, plan, subtitles, {template = 'synthetic', sampling = 'adaptive'} = {}) {
  const fps = plan.fps || 30;
  const snap = t => Math.round(t * fps) / fps;
  const inRange = t => t >= 0 && t < scene.duration;

  const captionSamples = [];
  const captionStarts = [];
  for (const group of subtitles ?? []) {
    if (group.start < scene.start + scene.duration && group.end > scene.start) {
      captionSamples.push((group.start + group.end) / 2 - scene.start);
      captionStarts.push(Math.max(0.05, group.start - scene.start + 0.05));
    }
  }

  const transitionSamples =
    template === 'template-chart'
      ? scene.transition
        ? [0, scene.transition.duration * 0.25, scene.transition.duration * 0.5, scene.transition.duration * 0.75, scene.transition.duration]
        : []
      : sceneIndex > 0
        ? [0.04, 0.16, 0.32, 0.5, 0.7]
        : [];

  const secondGrid = Array.from({length: Math.ceil(scene.duration)}, (_, i) => i);

  if (sampling === 'legacy') {
    const cues = [];
    const keys = template === 'template-chart' ? ['at', 'end', 'titleAt', 'labelAt'] : ['at', 'end', 'titleAt', 'labelAt', 'morphAt'];
    const collect = value => {
      if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) {
          if (keys.includes(key) && typeof child === 'number') cues.push(child);
          else collect(child);
        }
        if (typeof value.at === 'number' && typeof value.duration === 'number') {
          cues.push(value.at + value.duration / 2, value.at + value.duration);
        }
      }
    };
    collect(scene);
    return [
      ...new Set(
        [
          0.1,
          ...transitionSamples,
          scene.duration / 2,
          scene.duration - 0.05,
          ...captionSamples,
          ...secondGrid,
          ...cues.flatMap(t => [t - 1 / fps, t, t + 0.05, t + 0.3, t + 0.65]),
        ]
          .filter(inRange)
          .map(snap),
      ),
    ].sort((a, b) => a - b);
  }

  // Adaptive mode: structured collection of pinned vs collapsible timestamps
  const pinned = new Set();
  const soft = [];
  const addPinned = t => {
    if (inRange(t)) pinned.add(snap(t));
  };
  const addSoft = t => {
    if (inRange(t)) soft.push(snap(t));
  };

  // 1. Structural anchors, transitions, and 1s motion audit grid
  addPinned(0.1);
  addPinned(scene.duration / 2);
  addPinned(scene.duration - 0.05);
  transitionSamples.forEach(addPinned);
  secondGrid.forEach(addPinned);

  // 2. Subtitles (midpoints pinned, appearance soft)
  captionSamples.forEach(addPinned);
  captionStarts.forEach(addSoft);

  // 3. Walk scene AST with semantic awareness of motion/collision windows
  const walk = (value, parentKey = '') => {
    if (Array.isArray(value)) {
      for (const item of value) walk(item, parentKey);
      return;
    }
    if (!value || typeof value !== 'object') return;

    const isInteraction =
      parentKey === 'interactions' ||
      parentKey === 'tableSteps' ||
      parentKey === 'columnSteps' ||
      parentKey === 'scan' ||
      parentKey === 'edges' ||
      typeof value.from === 'string' ||
      typeof value.to === 'string';

    const hasAt = typeof value.at === 'number';
    const hasDur = typeof value.duration === 'number' && value.duration > 0;
    const hasEnd = typeof value.end === 'number';

    if (hasAt) {
      if (isInteraction) {
        // High-risk motion/collision window: preserve 1-frame continuity pair + 5-point motion arc
        addPinned(value.at - 1 / fps);
        addPinned(value.at);
        const dur = hasDur ? value.duration : 0.45;
        addPinned(value.at + dur * 0.25);
        addPinned(value.at + dur * 0.5);
        addPinned(value.at + dur * 0.75);
        addPinned(value.at + dur);
        addSoft(value.at + dur + 0.05);
      } else if (hasDur) {
        // Standard visual/item/focus/beat with duration: start, midpoint, settle
        addPinned(value.at);
        addPinned(value.at + value.duration * 0.5);
        addPinned(value.at + value.duration);
        if (parentKey === 'focus' || parentKey === 'items') {
          addPinned(value.at - 1 / fps);
        }
      } else {
        // Instant reveal cue (e.g., row/column/beat without duration)
        addPinned(value.at);
        addSoft(value.at + 0.35);
      }
    }

    if (hasEnd) {
      addPinned(value.end);
      addSoft(value.end + 0.05);
    }
    if (typeof value.morphAt === 'number') {
      addPinned(value.morphAt - 1 / fps);
      addPinned(value.morphAt);
      addPinned(value.morphAt + 0.3);
      addPinned(value.morphAt + 0.65);
    }
    if (typeof value.titleAt === 'number') {
      addPinned(value.titleAt);
      addSoft(value.titleAt + 0.35);
    }
    if (typeof value.labelAt === 'number') {
      addPinned(value.labelAt);
      addSoft(value.labelAt + 0.35);
    }

    for (const [k, child] of Object.entries(value)) {
      if (child && typeof child === 'object') walk(child, k);
    }
  };
  walk(scene);

  // Merge: keep ALL pinned timestamps; include soft timestamps only if > 2/fps away from any kept timestamp
  const minSoftGap = 2 / fps + 1e-6;
  const kept = [...pinned].sort((a, b) => a - b);
  for (const t of [...new Set(soft)].sort((a, b) => a - b)) {
    const tooClose = kept.some(k => Math.abs(k - t) <= minSoftGap);
    if (!tooClose) kept.push(t);
  }
  return [...new Set(kept)].sort((a, b) => a - b);
}

/**
 * Bounded parallel queue with isolated error handling, retry policy,
 * deterministic output order, and memory/timing telemetry.
 */
export async function runRenderQueue(tasks, {concurrency = 2, maxRetries = 2} = {}) {
  const limit = Math.max(1, Math.min(concurrency, tasks.length || 1));
  const results = new Array(tasks.length);
  let nextIndex = 0;
  let totalTaskMs = 0;
  let retryCount = 0;
  let peakRssBytes = process.memoryUsage().rss;

  const isTransientError = err => {
    const msg = String(err?.message ?? err ?? '');
    return /Target closed|Session closed|Protocol error|Navigation failed|Timeout|ECONNRESET|frame was detached/i.test(msg);
  };

  async function worker() {
    while (true) {
      const idx = nextIndex++;
      if (idx >= tasks.length) break;
      const task = tasks[idx];
      let attempt = 0;
      const t0 = performance.now();
      while (true) {
        try {
          results[idx] = await task.run();
          break;
        } catch (err) {
          if (attempt < maxRetries && isTransientError(err)) {
            attempt++;
            retryCount++;
            await new Promise(r => setTimeout(r, 250 * attempt));
            continue;
          }
          results[idx] = task.onError ? task.onError(err) : {status: 'failed', error: err?.message ?? String(err)};
          break;
        }
      }
      totalTaskMs += performance.now() - t0;
      const rss = process.memoryUsage().rss;
      if (rss > peakRssBytes) peakRssBytes = rss;
    }
  }

  const wallStart = performance.now();
  await Promise.all(Array.from({length: limit}, () => worker()));
  const wallMs = performance.now() - wallStart;

  return {
    results,
    metrics: {
      concurrency: limit,
      taskCount: tasks.length,
      retryCount,
      wallDurationSec: Number((wallMs / 1000).toFixed(3)),
      avgTaskDurationMs: tasks.length ? Number((totalTaskMs / tasks.length).toFixed(1)) : 0,
      peakRssMb: Number((peakRssBytes / (1024 * 1024)).toFixed(1)),
    },
  };
}

function suggestFixForIssue(kind, component, withText) {
  switch (kind) {
    case 'text-graphic-overlap':
      return `Adjust label/badge/interaction around "${component}"${withText ? ` (collides with "${withText}")` : ''}; avoid expand/pick-up near labels or reposition item slot.`;
    case 'object-overlap':
      return `Separate slots/coordinates or set "end" after move-into for "${component}" inside scene.visuals[].items.`;
    case 'text-overlap':
      return `Shorten or stagger timing of text "${component}"${withText ? ` vs "${withText}"` : ''}.`;
    case 'text-overflow':
    case 'TITLE_OVERFLOW':
      return `Shorten text or switch scene.titleStyle from "handwritten" to "editorial" for "${component}".`;
    case 'outside-canvas':
    case 'text-outside-region':
    case 'object-outside-region':
      return `Constrain "${component}" within safe illustration region or enlarge composition stage height.`;
    case 'unreadable-text-size':
      return `Increase font size / reduce dense text items around "${component}".`;
    case 'zone-overlap':
      return `Reduce vertical density in "${component}" zone so title/visual/theory/subtitle bands do not collide.`;
    case 'ACTUAL_VISUAL_STALL':
      return `Add a narration-aligned visual beat/interaction/focus cue inside the stalled interval.`;
    case 'BACKGROUND_PAPER_FAILURE':
      return `Ensure warm cream paper (#F6EFDF) persists across all frames and transitions (use paper-slide if needed).`;
    case 'SCENE_TRANSITION_FAILURE':
      return `Verify 2-layer outgoing transition rendering or switch scene.transition.kind to "paper-slide".`;
    default:
      return `Inspect "${component}" in the affected scene and resolve ${kind}.`;
  }
}

function boxArea(box) {
  if (!Array.isArray(box) || box.length < 4) return null;
  return Number((Math.max(0, box[2]) * Math.max(0, box[3])).toFixed(1));
}

function roundBox(box) {
  if (!Array.isArray(box) || box.length < 4) return null;
  return box.slice(0, 4).map(v => Number(Number(v).toFixed(1)));
}

/**
 * Builds compact, structured, deduplicated error-summary.json for AI repair & diagnostics.
 */
export function buildErrorSummary(results, {plan, extraErrors = [], mode = 'full', verifiedScenes = []} = {}) {
  const sceneOrder = new Map((plan?.scenes ?? []).map((s, idx) => [s.id, idx]));
  const groupMap = new Map();
  let rawIssueCount = 0;

  const ingest = ({scene, component, kind, severity = 'error', withText = null, time = null, file = null, box = null, overlapPx = null}) => {
    rawIssueCount++;
    const key = `${scene}||${component}||${kind}||${severity}||${withText ?? ''}`;
    let group = groupMap.get(key);
    if (!group) {
      group = {
        scene,
        component,
        kind,
        severity,
        ...(withText ? {withText} : {}),
        startTime: time,
        endTime: time,
        occurrenceCount: 0,
        maxOverlapSeverity: {
          maxOverlapPx: overlapPx,
          maxBoxArea: boxArea(box),
          peakBox: roundBox(box),
        },
        _frames: [],
        suggestedFixLocation: `scenes[id="${scene}"] -> ${component}`,
        suggestedFix: suggestFixForIssue(kind, component, withText),
      };
      groupMap.set(key, group);
    }

    group.occurrenceCount++;
    if (typeof time === 'number') {
      group.startTime = group.startTime === null ? time : Math.min(group.startTime, time);
      group.endTime = group.endTime === null ? time : Math.max(group.endTime, time);
    }
    const area = boxArea(box);
    if (overlapPx !== null && (group.maxOverlapSeverity.maxOverlapPx === null || overlapPx > group.maxOverlapSeverity.maxOverlapPx)) {
      group.maxOverlapSeverity.maxOverlapPx = Number(overlapPx.toFixed(1));
    }
    if (area !== null && (group.maxOverlapSeverity.maxBoxArea === null || area > group.maxOverlapSeverity.maxBoxArea)) {
      group.maxOverlapSeverity.maxBoxArea = area;
      group.maxOverlapSeverity.peakBox = roundBox(box);
    }
    group._frames.push({time, file, box: roundBox(box)});
  };

  let totalFailedFrames = 0;
  for (const r of results ?? []) {
    if (r.status === 'failed' || !r.checked) {
      totalFailedFrames++;
      for (const iss of r.issues ?? []) {
        ingest({
          scene: r.scene,
          component: iss.component ?? 'unknown',
          kind: iss.kind ?? 'layout-error',
          severity: iss.severity ?? 'error',
          withText: iss.withText ?? null,
          time: typeof iss.time === 'number' ? iss.time : r.time,
          file: r.file ?? null,
          box: iss.box ?? null,
          overlapPx: typeof iss.overlapPx === 'number' ? iss.overlapPx : null,
        });
      }
      if (r.error) {
        ingest({
          scene: r.scene,
          component: 'renderer',
          kind: r.error,
          severity: 'error',
          time: r.time ?? null,
          file: r.file ?? null,
        });
      }
    }
  }

  for (const err of extraErrors ?? []) {
    ingest({
      scene: err.scene ?? 'unknown',
      component: err.component ?? err.source ?? 'audit',
      kind: err.kind ?? 'audit-error',
      severity: err.severity ?? 'error',
      withText: err.withText ?? null,
      time: typeof err.start === 'number' ? err.start : err.time ?? null,
      file: err.file ?? null,
      box: err.box ?? null,
      overlapPx: typeof err.overlapPx === 'number' ? err.overlapPx : null,
    });
    if (typeof err.end === 'number') {
      const key = `${err.scene ?? 'unknown'}||${err.component ?? err.source ?? 'audit'}||${err.kind ?? 'audit-error'}||${err.severity ?? 'error'}||${err.withText ?? ''}`;
      const g = groupMap.get(key);
      if (g) g.endTime = g.endTime === null ? err.end : Math.max(g.endTime, err.end);
    }
  }

  const groups = [...groupMap.values()]
    .map(g => {
      const sortedFrames = g._frames.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
      const rep = [];
      if (sortedFrames.length > 0) rep.push(sortedFrames[0]);
      if (sortedFrames.length > 2) rep.push(sortedFrames[Math.floor(sortedFrames.length / 2)]);
      if (sortedFrames.length > 1) rep.push(sortedFrames[sortedFrames.length - 1]);
      const {_frames, ...rest} = g;
      return {
        ...rest,
        startTime: typeof rest.startTime === 'number' ? Number(rest.startTime.toFixed(3)) : null,
        endTime: typeof rest.endTime === 'number' ? Number(rest.endTime.toFixed(3)) : null,
        representativeFrames: rep,
      };
    })
    .sort((a, b) => {
      const oa = sceneOrder.get(a.scene) ?? 999;
      const ob = sceneOrder.get(b.scene) ?? 999;
      if (oa !== ob) return oa - ob;
      return b.occurrenceCount - a.occurrenceCount;
    });

  const affectedScenes = [...new Set(groups.map(g => g.scene))];

  return {
    schemaVersion: 1,
    mode,
    verifiedScenes,
    totalFramesChecked: results?.length ?? 0,
    totalFailedFrames,
    rawIssueCount,
    groupedErrorCount: groups.length,
    affectedScenes,
    groups,
  };
}

export function formatCompactErrorStderr(summary, summaryFilePath) {
  const lines = [
    `QA_SUMMARY: ${summary.groupedErrorCount} unique issue group(s) across ${summary.affectedScenes.length} scene(s) (${summary.rawIssueCount} raw occurrences in ${summary.totalFailedFrames}/${summary.totalFramesChecked} frames).`,
  ];
  for (const g of summary.groups) {
    const range = g.startTime !== null ? `${g.startTime}s-${g.endTime}s` : 'n/a';
    const withPart = g.withText ? ` with="${g.withText}"` : '';
    const repFiles = g.representativeFrames.map(f => f.file).filter(Boolean).slice(0, 2).join(', ');
    lines.push(
      `  - [${g.scene}] ${g.kind} on "${g.component}"${withPart} | ${range} (${g.occurrenceCount}x) | frames: ${repFiles || 'none'} | fix: ${g.suggestedFix}`,
    );
  }
  if (summaryFilePath) lines.push(`Details: ${summaryFilePath}`);
  return lines.join('\n');
}

/**
 * Builds targeted repair feedback containing ONLY failing scenes, their grouped errors,
 * representative frames, and minimal scene plan snippets (no full report.json).
 */
export function buildTargetedRepairFeedback(plan, errorSummary) {
  const scenesById = new Map((plan?.scenes ?? []).map(s => [s.id, s]));
  const failingScenes = (errorSummary?.affectedScenes ?? []).map(sceneId => {
    const groups = (errorSummary.groups ?? []).filter(g => g.scene === sceneId);
    const scene = scenesById.get(sceneId);
    return {
      sceneId,
      errorGroups: groups,
      relevantFrames: [...new Set(groups.flatMap(g => (g.representativeFrames ?? []).map(f => f.file).filter(Boolean)))],
      sceneSnippet: scene
        ? {
            id: scene.id,
            start: scene.start,
            duration: scene.duration,
            title: scene.title,
            titleStyle: scene.titleStyle,
            transition: scene.transition,
            visuals: scene.visuals,
          }
        : null,
    };
  });
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    groupedErrorCount: errorSummary?.groupedErrorCount ?? 0,
    affectedScenes: errorSummary?.affectedScenes ?? [],
    failingScenes,
  };
}

