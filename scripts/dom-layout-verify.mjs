import {auditTitleObservation,collectTitleObservations} from '../src/typography/title-quality.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {auditFrozenCaptionIntegrity, evaluateSubtitleContrast, validateSubtitleLines} from './subtitle-quality-guard.mjs';
import {auditDomContainmentPairs} from './text-containment-qa.mjs';
import {isolatedVideoSharedSources, resolveIsolatedVideoImport} from './video-workspace.mjs';

export const DOM_VERIFY_VERSION = '2.3.0';

export const EVIDENCE_SOURCES = ['ACTUAL_DOM', 'SYNTHETIC_GEOMETRY', 'PIXEL_AUDIT', 'CUSTOM_ADAPTER'];

/**
 * Generic Cross-Boundary Continuity QA (Continuous Canvas mode, capability-driven, zero template hardcoding).
 * Compares the final frame of clip k against the first frame of clip k+1 across a logical seam.
 * Detects background resets, blank frames, object teleports, opacity flashes, and connector jumps.
 */
export function verifyCrossBoundaryContinuity(beforeFrame, afterFrame, policy = {}) {
  const {
    maxPositionDeltaPx = 42,
    maxOpacityDelta = 0.25,
    maxScaleDelta = 0.12,
    expectedRetainedIds = [],
  } = policy;

  const findings = [];
  if (!beforeFrame || !afterFrame) {
    return {status: 'FAIL', findings: [{ruleId: 'BOUNDARY_MISSING_FRAME', severity: 'ERROR', message: 'Missing before or after boundary frame.'}]};
  }

  const beforeEls = beforeFrame.elements ?? [];
  const afterEls = afterFrame.elements ?? [];
  if (beforeEls.length === 0 || afterEls.length === 0) {
    findings.push({ruleId: 'BOUNDARY_BLANK_FRAME', severity: 'ERROR', message: 'Empty/blank frame detected at clip boundary.'});
  }

  // 1. Background continuity check
  const bgBefore = beforeEls.find(e => e.role === 'background');
  const bgAfter = afterEls.find(e => e.role === 'background');
  if (bgBefore && bgAfter && bgBefore.bgPhase !== undefined && bgAfter.bgPhase !== undefined) {
    if (bgAfter.bgPhase < bgBefore.bgPhase - 0.001) {
      findings.push({
        ruleId: 'BOUNDARY_BACKGROUND_RESET',
        severity: 'ERROR',
        message: `Background phase reset across seam (${bgBefore.bgPhase} -> ${bgAfter.bgPhase}).`,
      });
    }
  }

  // 2. Persistent object identity, anti-teleport & anti-flash continuity
  const beforeMap = new Map(beforeEls.filter(e => e.visible !== false).map(e => [e.id, e]));
  const afterMap = new Map(afterEls.filter(e => e.visible !== false).map(e => [e.id, e]));

  for (const reqId of expectedRetainedIds) {
    if (!beforeMap.has(reqId) || !afterMap.has(reqId)) {
      findings.push({
        ruleId: 'BOUNDARY_OBJECT_LOST',
        severity: 'ERROR',
        objectRef: reqId,
        message: `Expected persistent object "${reqId}" missing across clip boundary.`,
      });
    }
  }

  for (const [id, a] of beforeMap.entries()) {
    const b = afterMap.get(id);
    if (!b || a.role === 'background') continue;
    if (a.box && b.box) {
      const dx = Math.abs(b.box.x - a.box.x);
      const dy = Math.abs(b.box.y - a.box.y);
      if (dx > maxPositionDeltaPx || dy > maxPositionDeltaPx) {
        findings.push({
          ruleId: a.role === 'connector-path' ? 'BOUNDARY_CONNECTOR_JUMP' : 'BOUNDARY_OBJECT_TELEPORT',
          severity: 'ERROR',
          objectRef: id,
          message: `Object "${id}" jumped (${dx}px, ${dy}px) across clip seam (max ${maxPositionDeltaPx}px).`,
        });
      }
    }
    if (a.opacity !== undefined && b.opacity !== undefined) {
      const dOp = Math.abs(b.opacity - a.opacity);
      if (dOp > maxOpacityDelta) {
        findings.push({
          ruleId: 'BOUNDARY_OPACITY_FLASH',
          severity: 'ERROR',
          objectRef: id,
          message: `Object "${id}" opacity flashed by ${dOp.toFixed(2)} across clip seam.`,
        });
      }
    }
    if (b.lifecycle === 'entering' && a.lifecycle === 'active') {
      findings.push({
        ruleId: 'BOUNDARY_REPEATED_ENTRANCE',
        severity: 'ERROR',
        objectRef: id,
        message: `Retained object "${id}" repeated entrance animation across clip seam.`,
      });
    }
  }

  return {
    status: findings.length === 0 ? 'PASS' : 'FAIL',
    retainedCount: [...beforeMap.keys()].filter(id => afterMap.has(id) && beforeMap.get(id).role !== 'background').length,
    findings,
  };
}

function boxesOverlap(a, b, minOverlapPx = 2) {
  const xOverlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const yOverlap = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return xOverlap > minOverlapPx && yOverlap > minOverlapPx;
}

function pointInsideBox(pt, box, insetPx = 8) {
  return (
    pt.x > box.x + insetPx &&
    pt.x < box.x + box.width - insetPx &&
    pt.y > box.y + insetPx &&
    pt.y < box.y + box.height - insetPx
  );
}

/**
 * Shared Generic DOM/Layout Verify Adapter (Phase 5E + Phase 5F Real Chromium ACTUAL_DOM).
 * Strictly classifies evidence source:
 * - ACTUAL_DOM: Real Chromium browser getBoundingClientRect() / scrollWidth / getComputedStyle()
 * - SYNTHETIC_GEOMETRY: Layout geometry derived from plan/config (NEVER masquerades as ACTUAL_DOM)
 * - PIXEL_AUDIT / CUSTOM_ADAPTER: Specialized verifier outputs
 */
export function evaluateDomLayoutFrames(frames, policy = {}) {
  const t0 = performance.now();
  const {
    renderTargetKind = 'react-dom',
    evidenceSource = 'SYNTHETIC_GEOMETRY',
    requireActualDom = false,
    canvasWidth = 1080,
    canvasHeight = 1920,
    safeMarginX = 36,
    safeMarginTop = 36,
    subtitleSafeBandY = [1520, 1780],
    intentionalOverlaps = [],
    ignoreRegions = [],
    expectedFonts = [],
  } = policy;

  const normalizedSource = EVIDENCE_SOURCES.includes(evidenceSource) ? evidenceSource : 'SYNTHETIC_GEOMETRY';

  if (renderTargetKind === 'canvas-only') {
    return {
      version: DOM_VERIFY_VERSION,
      status: 'NOT_APPLICABLE',
      evidenceSource: normalizedSource,
      actualDomVerified: false,
      reason: 'Template declares renderTargetKind="canvas-only"; use pixel/motion checker instead of DOM audit.',
      framesInspected: 0,
      collisionCount: 0,
      clippingCount: 0,
      safeAreaCount: 0,
      findings: [],
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  if (requireActualDom && normalizedSource !== 'ACTUAL_DOM') {
    return {
      version: DOM_VERIFY_VERSION,
      status: 'FAIL',
      evidenceSource: normalizedSource,
      actualDomVerified: false,
      reason: `ACTUAL_DOM_REQUIRED_BUT_MISSING: check requires ACTUAL_DOM evidence, but received "${normalizedSource}".`,
      framesInspected: Array.isArray(frames) ? frames.length : 0,
      collisionCount: 0,
      clippingCount: 0,
      safeAreaCount: 0,
      findings: [
        {
          sceneId: 'global',
          phase: 'policy',
          ruleId: 'ACTUAL_DOM_REQUIRED_BUT_MISSING',
          severity: 'ERROR',
          message: `Actual Chromium DOM verification required, but only ${normalizedSource} was available.`,
        },
      ],
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  for (const reg of ignoreRegions) {
    const area = (reg.width ?? 0) * (reg.height ?? 0);
    if (area >= canvasWidth * canvasHeight * 0.5) {
      return {
        version: DOM_VERIFY_VERSION,
        status: 'FAIL',
        evidenceSource: normalizedSource,
        actualDomVerified: false,
        reason: 'INVALID_IGNORE_REGION: ignoreRegions cannot cover >= 50% of the canvas.',
        framesInspected: 0,
        collisionCount: 0,
        clippingCount: 0,
        safeAreaCount: 0,
        findings: [{ruleId: 'INVALID_IGNORE_REGION', severity: 'ERROR', message: 'Cannot ignore >= 50% of canvas.'}],
        durationMs: Number((performance.now() - t0).toFixed(3)),
      };
    }
  }

  if (!Array.isArray(frames) || frames.length === 0) {
    return {
      version: DOM_VERIFY_VERSION,
      status: 'UNSUPPORTED',
      evidenceSource: normalizedSource,
      actualDomVerified: false,
      reason: 'No DOM bounding-box snapshots supplied by template adapter.',
      framesInspected: 0,
      collisionCount: 0,
      clippingCount: 0,
      safeAreaCount: 0,
      findings: [],
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  const intentionalSet = new Set(
    intentionalOverlaps.map(([a, b]) => [String(a), String(b)].sort().join('::')),
  );

  const findings = [];
  for (const frame of frames) {
    const sceneId = frame.sceneId ?? 'unknown';
    const phase = frame.phase ?? `t=${frame.time ?? 0}`;
    const elements = frame.elements ?? [];

    for (const el of elements) {
      if (el.visible === false || (el.opacity !== undefined && el.opacity <= 0.01)) continue;
      const box = el.box;
      if (!box || box.width <= 0 || box.height <= 0) continue;

      // 0. Off-screen detection
      if (box.x + box.width <= 0 || box.x >= canvasWidth || box.y + box.height <= 0 || box.y >= canvasHeight) {
        findings.push({
          sceneId,
          phase,
          ruleId: 'DOM_OFFSCREEN_OBJECT',
          severity: 'ERROR',
          objectRef: el.id,
          message: `Element "${el.id}" is completely off-screen at ${phase}.`,
        });
        continue;
      }

      // 1. Safe Area & Edge Clipping (skip full-bleed background canvas)
      if (el.role !== 'background' && (box.x < safeMarginX || box.x + box.width > canvasWidth - safeMarginX || box.y < safeMarginTop || box.y + box.height > canvasHeight)) {
        findings.push({
          sceneId,
          phase,
          ruleId: 'DOM_SAFE_AREA_VIOLATION',
          severity: 'ERROR',
          objectRef: el.id,
          message: `Element "${el.id}" (${el.role ?? 'element'}) exceeds safe area at ${phase}.`,
        });
      }

      // 2. Subtitle-Safe Band Check (y: 1520..1780)
      if (el.role !== 'subtitle' && el.role !== 'background' && subtitleSafeBandY?.length === 2) {
        const subBox = {x: 0, y: subtitleSafeBandY[0], width: canvasWidth, height: subtitleSafeBandY[1] - subtitleSafeBandY[0]};
        if (boxesOverlap(box, subBox, 4)) {
          findings.push({
            sceneId,
            phase,
            ruleId: 'DOM_SUBTITLE_BAND_COLLISION',
            severity: 'ERROR',
            objectRef: el.id,
            message: `Element "${el.id}" intrudes into subtitle safe band y=${subtitleSafeBandY[0]}..${subtitleSafeBandY[1]} at ${phase}.`,
          });
        }
      }

      // 3. Text Clipping & Container Overflow
      if (el.role === 'text' || el.role === 'title' || el.role === 'label' || el.role === 'node-text') {
        if ((el.scrollWidth && el.clientWidth && el.scrollWidth > el.clientWidth + 2) ||
            (el.scrollHeight && el.clientHeight && el.scrollHeight > el.clientHeight + 2)) {
          findings.push({
            sceneId,
            phase,
            ruleId: 'DOM_TEXT_CLIPPING',
            severity: 'ERROR',
            objectRef: el.id,
            message: `Text element "${el.id}" overflows its container (${el.scrollWidth}x${el.scrollHeight} > ${el.clientWidth}x${el.clientHeight}) at ${phase}.`,
          });
        }
      }

      // 4. Font Substitution Detection (when computedFont & expectedFont are provided)
      if (el.computedFont && (el.expectedFont || expectedFonts.length > 0)) {
        const allowed = el.expectedFont ? [el.expectedFont] : expectedFonts;
        const cf = String(el.computedFont).toLowerCase();
        if (!allowed.some(f => cf.includes(String(f).toLowerCase()))) {
          findings.push({
            sceneId,
            phase,
            ruleId: 'DOM_FONT_SUBSTITUTION',
            severity: 'WARNING',
            objectRef: el.id,
            message: `Element "${el.id}" rendered with "${el.computedFont}" instead of expected [${allowed.join(', ')}] at ${phase}.`,
          });
        }
      }
      // 4b. Contrast & Wrapping Guard on subtitle / text elements when computed colors or text are provided
      if (el.role === 'subtitle' && el.computedColor) {
        const contrastRes = evaluateSubtitleContrast({
          textColor: el.computedColor,
          backgroundColor: el.effectiveBackgroundColor ?? policy.backgroundColor ?? null,
          backgroundKind: el.backgroundKind ?? policy.backgroundKind ?? 'solid',
          plateColor: el.computedBackgroundColor && el.computedBackgroundColor !== 'rgba(0, 0, 0, 0)' ? el.computedBackgroundColor : null,
          textOpacity: el.opacity ?? 1,
        });
        if (contrastRes.status !== 'PASS') {
          findings.push({
            sceneId,
            phase,
            ruleId: contrastRes.status === 'INSUFFICIENT_EVIDENCE' ? 'SUBTITLE_CONTRAST_UNVERIFIED' : 'SUBTITLE_CONTRAST_FAIL',
            severity: 'ERROR',
            qualitySeverity: contrastRes.severity ?? 'MAJOR',
            objectRef: el.id,
            geometry: box,
            evidenceSource: normalizedSource,
            message: contrastRes.findings?.[0]?.message ?? contrastRes.reason ?? `Subtitle "${el.id}" contrast failed.`,
            suggestedFix: contrastRes.suggestedFix ?? 'Use high-contrast text color or LIGHT_PLATE/DARK_PLATE (>= 4.5:1).',
          });
        }
      }

      if (el.role === 'subtitle' && typeof el.textContent === 'string' && el.textContent.trim().length > 0) {
        const wrapRes = validateSubtitleLines(el.textContent, el.originalText ?? null, {
          maxWidthPx: policy.subtitleMaxWidthPx ?? 900,
          fontSizePx: parseFloat(el.fontSize || '44') || 44,
        });
        for (const wf of wrapRes.findings) {
          findings.push({
            sceneId,
            phase,
            ruleId: wf.code,
            severity: wf.severity === 'CRITICAL' || wf.severity === 'MAJOR' ? 'ERROR' : 'WARNING',
            qualitySeverity: wf.severity,
            objectRef: el.id,
            geometry: box,
            evidenceSource: normalizedSource,
            message: wf.message,
            suggestedFix: 'Apply grapheme-safe, word-boundary-safe semantic line breaking.',
          });
        }
      }
    }

    // 5. Pairwise Semantic Collision Check (Nodes, Labels, R² Slots, Indicators, Subtitles)
    const isStageContainer = e => e.role === 'object' && String(e.id ?? '').endsWith('-stage');
    const isStageChild = e => ['model-node', 'edge-label', 'connector-path', 'indicator', 'r2-badge', 'node-text'].includes(e.role) || String(e.id ?? '').includes('-state-pill') || String(e.id ?? '').includes('-focus-callout');

    const foreground = elements.filter(
      e => e.visible !== false && (e.opacity === undefined || e.opacity > 0.01) && e.role !== 'background' && e.role !== 'connector-path' && e.box?.width > 0 && e.box?.height > 0,
    );
    for (let i = 0; i < foreground.length; i++) {
      for (let j = i + 1; j < foreground.length; j++) {
        const a = foreground[i];
        const b = foreground[j];
        // Intentional containment: child inside its declared container, or model elements inside the outer stage box
        if (a.containerId === b.id || b.containerId === a.id) continue;
        if ((isStageContainer(a) && isStageChild(b)) || (isStageContainer(b) && isStageChild(a))) continue;
        const pairKey = [String(a.id), String(b.id)].sort().join('::');
        if (intentionalSet.has(pairKey)) continue;
        if (boxesOverlap(a.box, b.box, 4)) {
          let ruleId = 'DOM_OBJECT_OVERLAP';
          if ((a.role === 'r2-badge' && b.role === 'node-text') || (b.role === 'r2-badge' && a.role === 'node-text')) {
            ruleId = 'DOM_R2_TEXT_COLLISION';
          } else if (a.role === 'model-node' && b.role === 'model-node') {
            ruleId = 'DOM_NODE_NODE_COLLISION';
          } else if ((a.role === 'edge-label' && b.role === 'model-node') || (b.role === 'edge-label' && a.role === 'model-node')) {
            ruleId = 'DOM_EDGE_LABEL_NODE_COLLISION';
          } else if (a.role === 'edge-label' && b.role === 'edge-label') {
            ruleId = 'DOM_LABEL_LABEL_COLLISION';
          } else if (a.role === 'text' || b.role === 'text' || a.role === 'title' || b.role === 'title' || a.role === 'subtitle' || b.role === 'subtitle') {
            ruleId = 'DOM_TEXT_OBJECT_COLLISION';
          }
          findings.push({
            sceneId,
            phase,
            ruleId,
            severity: 'ERROR',
            qualitySeverity: 'MAJOR',
            objectRef: `${a.id} <-> ${b.id}`,
            geometry: {a: a.box, b: b.box},
            evidenceSource: normalizedSource,
            message: `Unintended overlap (${ruleId}) between "${a.id}" and "${b.id}" at ${phase}.`,
            suggestedFix: 'Reflow node spacing, shift label candidate, or allocate dedicated R² slot.',
          });
        }
      }
    }

    // 6. SVG Connector Path vs. Node Interior Collision Check (allows valid port attachment at source/target borders)
    const modelNodes = foreground.filter(e => e.role === 'model-node');
    const connectors = elements.filter(
      e => e.visible !== false && (e.opacity === undefined || e.opacity > 0.01) && e.role === 'connector-path' && Array.isArray(e.pathSamples) && e.pathSamples.length > 0,
    );
    for (const conn of connectors) {
      for (const node of modelNodes) {
        const isEndpoint = conn.sourceId === node.id || conn.targetId === node.id;
        // For endpoints, use a generous 18px inset so port attachment at border is valid while interior traversal is caught
        const inset = isEndpoint ? 18 : 6;
        const hit = conn.pathSamples.find(pt => pointInsideBox(pt, node.box, inset));
        if (hit) {
          findings.push({
            sceneId,
            phase,
            ruleId: 'DOM_CONNECTOR_NODE_COLLISION',
            severity: 'ERROR',
            qualitySeverity: 'MAJOR',
            objectRef: `${conn.id} -> ${node.id}`,
            geometry: {point: hit, nodeBox: node.box},
            evidenceSource: normalizedSource,
            message: `Connector "${conn.id}" crosses interior of node "${node.id}" at (${hit.x}, ${hit.y}) during ${phase}.`,
            suggestedFix: 'Use obstacle-avoiding bypass lane or vertical reflow with explicit connector ports.',
          });
          break;
        }
      }
    }
  }

  for(const frame of frames)for(const observation of frame.titleObservations??[]){
    const audit=auditTitleObservation(observation);
    for(const f of audit.findings)findings.push({sceneId:frame.sceneId,phase:frame.phase,ruleId:f.rule,severity:f.severity,objectRef:'title',evidenceSource:observation.evidenceSource,message:f.rule});
  }
  const passed = !findings.some(f => f.severity === 'ERROR');
  return {
    version: DOM_VERIFY_VERSION,
    status: passed ? 'PASS' : 'FAIL',
    evidenceSource: normalizedSource,
    actualDomVerified: normalizedSource === 'ACTUAL_DOM' && passed,
    framesInspected: frames.length,
    collisionCount: findings.filter(f => f.ruleId.includes('COLLISION') || f.ruleId.includes('OVERLAP')).length,
    clippingCount: findings.filter(f => f.ruleId === 'DOM_TEXT_CLIPPING').length,
    safeAreaCount: findings.filter(f => f.ruleId === 'DOM_SAFE_AREA_VIOLATION' || f.ruleId === 'DOM_OFFSCREEN_OBJECT').length,
    findings,
    durationMs: Number((performance.now() - t0).toFixed(3)),
  };
}

/**
 * Generates deterministic multi-phase SYNTHETIC_GEOMETRY snapshots when Chromium DOM extraction
 * is not requested or unavailable. Explicitly tagged as SYNTHETIC_GEOMETRY.
 */
export function buildContractDomSnapshots(plan, layoutPolicy = {}) {
  const safeBand = layoutPolicy.subtitleSafeBandY ?? [1520, 1780];
  const stageBottom = Math.min(1460, safeBand[0] - 40);
  const frames = [];

  for (let i = 0; i < (plan.scenes ?? []).length; i++) {
    const s = plan.scenes[i];
    const dur = s.duration ?? 5;
    const samplePhases = [
      {phase: 'entry', time: 0.25},
      {phase: 'early-transition', time: Number(Math.min(dur * 0.25, 1.0).toFixed(2))},
      {phase: 'mid-motion', time: Number((dur * 0.5).toFixed(2))},
      {phase: 'keyframe', time: Number((dur * 0.72).toFixed(2))},
      {phase: 'exit', time: Number(Math.max(0.3, dur - 0.25).toFixed(2))},
    ];
    if (i > 0 && s.transition?.duration) {
      samplePhases.unshift({phase: 'transition-boundary', time: Number((s.transition.duration * 0.5).toFixed(2))});
    }

    for (const sp of samplePhases) {
      const elements = [
        {id: `${s.id}-masthead`, role: 'label', box: {x: 72, y: 72, width: 936, height: 64}},
        {id: `${s.id}-headline`, role: 'title', box: {x: 72, y: 176, width: 936, height: 220}, clientWidth: 936, scrollWidth: 920, clientHeight: 220, scrollHeight: 200},
        {id: `${s.id}-stage`, role: 'object', box: {x: 72, y: 440, width: 936, height: stageBottom - 440}},
      ];
      frames.push({sceneId: s.id, phase: sp.phase, time: sp.time, elements, evidenceSource: 'SYNTHETIC_GEOMETRY'});
    }
  }
  return frames;
}

/**
 * Real Chromium ACTUAL_DOM Snapshot Extractor (Phase 5F Workstream D).
 * Reuses existing esbuild + playwright + local Chrome runtime (no new browser framework).
 * Bundles the video's actual React/Remotion Root.tsx with a deterministic frame controller,
 * renders each scene across multi-phase timestamps in real 1080x1920 headless Chromium,
 * and measures real DOM getBoundingClientRect(), scrollWidth/Height, visibility & computed typography.
 */
export async function extractActualDomSnapshotsFromChromium({projectRoot, base, plan, entryRel = 'src/Root.tsx', textEvidence = false, requestedFrames = [], screenshotDir = null}) {
  const t0 = performance.now();
  const entryAbs = path.join(base, entryRel);
  if (!fs.existsSync(entryAbs)) {
    return {ok: false, reason: `ENTRY_NOT_FOUND: ${entryRel}`, frames: [], durationMs: 0};
  }

  const req = createRequire(path.join(projectRoot, 'package.json'));
  let esbuild;
  let playwright;
  try {
    esbuild = req('esbuild');
    playwright = req('playwright');
  } catch (err) {
    return {ok: false, reason: `RUNTIME_UNAVAILABLE: ${err.message}`, frames: [], durationMs: 0};
  }

  const chromePath =
    process.env.CHROME_EXECUTABLE ??
    [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find(p => fs.existsSync(p));

  const fps = plan.fps ?? 30;
  const width = plan.width ?? 1080;
  const height = plan.height ?? 1920;

  // Deterministic Remotion runtime shim so the exact React Root.tsx renders inside Chromium
  // at any requested (sceneId, frame) without Remotion Studio chrome.
  const remotionShimPlugin = {
    name: 'remotion-dom-qa-shim',
    setup(build) {
      build.onResolve({filter: /^remotion$/}, () => ({path: 'remotion-shim', namespace: 'qa-shim'}));
      build.onLoad({filter: /.*/, namespace: 'qa-shim'}, () => ({
        contents: `
          import React from 'react';
          const state = { frame: 0, fps: ${fps}, width: ${width}, height: ${height}, durationInFrames: 300, compositions: [] };
          export const __QA_STATE__ = state;
          export const useCurrentFrame = () => state.frame;
          export const useVideoConfig = () => ({ fps: state.fps, width: state.width, height: state.height, durationInFrames: state.durationInFrames });
          export const AbsoluteFill = ({style, children, ...rest}) => React.createElement('div', {style: {position: 'absolute', inset: 0, width: '100%', height: '100%', ...style}, ...rest}, children);
          export const interpolate = (input, inputRange, outputRange, opts = {}) => {
            const left = opts.extrapolateLeft ?? 'extend';
            const right = opts.extrapolateRight ?? 'extend';
            let v = input;
            if (left === 'clamp' && v < inputRange[0]) v = inputRange[0];
            if (right === 'clamp' && v > inputRange[inputRange.length - 1]) v = inputRange[inputRange.length - 1];
            for (let i = 0; i < inputRange.length - 1; i++) {
              const x0 = inputRange[i], x1 = inputRange[i + 1];
              if ((v >= x0 && v <= x1) || i === inputRange.length - 2) {
                const t = x1 === x0 ? 0 : (v - x0) / (x1 - x0);
                return outputRange[i] + t * (outputRange[i + 1] - outputRange[i]);
              }
            }
            return outputRange[0];
          };
          export const spring = ({frame, fps: f = ${fps}, config = {}}) => {
            const t = Math.max(0, frame / Math.max(1, f));
            const damping = config.damping ?? 14;
            const stiffness = config.stiffness ?? 120;
            const val = 1 - Math.exp(-damping * 0.5 * t) * Math.cos(Math.sqrt(stiffness) * t * 0.4);
            return Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1));
          };
          export const Easing = {
            linear: t => t,
            ease: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
            out: fn => t => 1 - fn(1 - t),
            in: fn => t => fn(t),
            inOut: fn => t => t < 0.5 ? fn(2 * t) / 2 : 1 - fn(2 * (1 - t)) / 2,
            cubic: t => t * t * t,
            quad: t => t * t,
            bezier: () => t => t,
          };
          export const delayRender=()=>1;export const continueRender=()=>{};export const cancelRender=e=>{window.__TITLE_QA_ERROR__=String(e)};
          export const staticFile = p => p;
          export const Audio = () => null;
          export const OffthreadVideo = () => null;
          export const Img = props => React.createElement('img',props);
          export const Sequence = ({children}) => children;
          export const Freeze = ({children}) => children;
          export const Composition = (props) => {
            state.compositions.push(props);
            return null;
          };
          export const registerRoot = (RootComp) => {
            window.__QA_ROOT__ = RootComp;
          };
        `,
        loader: 'js',
        resolveDir: projectRoot,
      }));
    },
  };

  const harnessEntry = `
    import React from 'react';
    import {createRoot} from 'react-dom/client';
    import {__QA_STATE__} from 'remotion';
    import ${JSON.stringify(entryAbs)};

    const rootEl = document.getElementById('qa-root');
    const reactRoot = createRoot(rootEl);

    // Collect registered compositions once by rendering Root into a detached fragment
    const collectEl = document.createElement('div');
    const collectRoot = createRoot(collectEl);
    window.__QA_INIT__ = async () => {
      __QA_STATE__.compositions.length = 0;
      if (window.__QA_ROOT__) {
        collectRoot.render(React.createElement(window.__QA_ROOT__));
        await new Promise(r => setTimeout(r, 30));
      }
      return __QA_STATE__.compositions.map(c => ({id: c.id, sceneId: c.defaultProps?.sceneId ?? c.id, durationInFrames: c.durationInFrames}));
    };

    window.__QA_RENDER_FRAME__ = async (sceneId, frame) => {
      const comp = __QA_STATE__.compositions.find(c => (c.defaultProps?.sceneId ?? c.id) === sceneId) ?? __QA_STATE__.compositions[0];
      if (!comp) return {error: 'NO_COMPOSITION'};
      __QA_STATE__.frame = frame;
      __QA_STATE__.durationInFrames = comp.durationInFrames ?? 300;
      reactRoot.render(React.createElement(comp.component, comp.defaultProps ?? {}));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

      await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));if(window.__TITLE_QA_ERROR__)throw new Error(window.__TITLE_QA_ERROR__);
      const nodes = Array.from(rootEl.querySelectorAll('[data-qa-id]'));
      const elements = nodes.map(node => {
        const rect = node.getBoundingClientRect();
        const cs = window.getComputedStyle(node);
        const role = node.getAttribute('data-qa-role') || 'object';
        let effectiveOpacity=1;for(let ancestor=node;ancestor;ancestor=ancestor.parentElement)effectiveOpacity*=parseFloat(window.getComputedStyle(ancestor).opacity||'1');
        const canvas=rootEl.querySelector('[data-qa-role=\"background\"]');
        const effectiveBackgroundColor=canvas?window.getComputedStyle(canvas).backgroundColor:null;
        let pathSamples;
        if (role === 'connector-path' && typeof node.getTotalLength === 'function' && typeof node.getPointAtLength === 'function') {
          try {
            const totalLen = node.getTotalLength();
            const ctm = typeof node.getScreenCTM === 'function' ? node.getScreenCTM() : null;
            if (totalLen > 10) {
              pathSamples = [];
              for (let k = 1; k <= 13; k++) {
                const t = 0.08 + (k / 14) * 0.84;
                const p = node.getPointAtLength(t * totalLen);
                const vx = ctm ? p.x * ctm.a + p.y * ctm.c + ctm.e : p.x + rect.left;
                const vy = ctm ? p.x * ctm.b + p.y * ctm.d + ctm.f : p.y + rect.top;
                pathSamples.push({x: Math.round(vx), y: Math.round(vy)});
              }
            }
          } catch {}
        }
        return {
          id: node.getAttribute('data-qa-id'),
          role,
          containerId: node.getAttribute('data-qa-container') || undefined,
          sourceId: node.getAttribute('data-source-id') || undefined,
          targetId: node.getAttribute('data-target-id') || undefined,
          visible: cs.display !== 'none' && cs.visibility !== 'hidden' && effectiveOpacity>.01,
          opacity: effectiveOpacity,
          effectiveBackgroundColor,
          computedFont: cs.fontFamily,
          fontSize: cs.fontSize,
          computedColor: cs.color,
          computedBackgroundColor: cs.backgroundColor,
          textContent: role === 'subtitle' || role === 'node-text' || role === 'edge-label' ? (node.textContent || '').trim() : undefined,
          pathSamples,
          clientWidth: Math.round(node.clientWidth || rect.width),
          scrollWidth: Math.round(node.scrollWidth || rect.width),
          clientHeight: Math.round(node.clientHeight || rect.height),
          scrollHeight: Math.round(node.scrollHeight || rect.height),
          box: {
            x: Math.round(rect.left),
            y: Math.round(rect.top),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          },
        };
      });
      const textObjects = ${textEvidence} ? Array.from(rootEl.querySelectorAll('svg text, :not(svg) div, span, p, h1, h2, h3')).filter(node =>
        (node.matches('svg text') || (!node.closest('svg') && Array.from(node.childNodes).some(n => n.nodeType === 3 && n.textContent.trim())))
      ).flatMap(node => {
        const css = getComputedStyle(node);
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height || css.visibility === 'hidden') return [];
        let opacity = 1;
        let matrix = new DOMMatrix();
        for (let p=node; p; p=p.parentElement) {
          const style = getComputedStyle(p);
          opacity *= Number(style.opacity);
          if (!node.closest('svg') && style.transform !== 'none') matrix = new DOMMatrix(style.transform).multiply(matrix);
        }
        if (opacity < .15) return [];
        if (node instanceof SVGGraphicsElement) matrix = node.getScreenCTM() ?? matrix;
        const sx = Math.hypot(matrix.a, matrix.b), sy = Math.hypot(matrix.c, matrix.d);
        return [{text:node.textContent, box:[rect.x,rect.y,rect.width,rect.height], font:css.fontFamily,
          weight:css.fontWeight, style:css.fontStyle, color:css.color, synthesis:css.fontSynthesis, effectiveSize:parseFloat(css.fontSize)*sy,
          scale:[sx,sy], skew:sx && sy ? Math.abs(matrix.a*matrix.c+matrix.b*matrix.d)/(sx*sy):0,
          lengthAdjust:node.hasAttribute('textLength'), letterSpacing:parseFloat(css.letterSpacing)||0,
          role:node.closest('[data-qa-role="subtitle"],[data-zone="subtitles"]')?'subtitle':node.closest('svg')?'svg':'html'}];
      }) : [];
      const containmentPairs = ${textEvidence} ? Array.from(rootEl.querySelectorAll('[data-containment-role]')).flatMap(group => {
        const boxEl = group.querySelector('[data-containment-box]');
        const txtEl = group.querySelector('[data-containment-text]');
        if (!boxEl || !txtEl) return [];
        let opacity = 1;
        for (let p = group; p; p = p.parentElement) opacity *= Number(getComputedStyle(p).opacity);
        if (opacity < 0.15) return [];
        const c = boxEl.getBoundingClientRect();
        const t = txtEl.getBoundingClientRect();
        if (!c.width || !c.height || !t.width || !t.height) return [];
        return [{
          role: group.getAttribute('data-containment-role') || 'node',
          label: group.getAttribute('data-containment-label') || (txtEl.textContent || '').trim(),
          frame,
          containerBox: {x: c.x, y: c.y, width: c.width, height: c.height},
          textBox: {x: t.x, y: t.y, width: t.width, height: t.height},
        }];
      }) : [];
      const caption = rootEl.querySelector('[data-qa-id="subtitle-region"]');
      const captionLines = caption ? Array.from(caption.querySelectorAll('[data-caption-line]')).map(n=>n.textContent) : [];
      return {textObjects, containmentPairs, captionLines, captionText: caption?.textContent, cueIds:caption ? Array.from(caption.querySelectorAll('[data-caption-id]')).map(n=>n.dataset.captionId):[], sceneId, frame, elementCount: elements.length, elements, titleObservations: (${collectTitleObservations.toString()})(rootEl)};
    };
  `;

  let bundleCode;
  try {
    const sharedSources = isolatedVideoSharedSources(projectRoot, base);
    const plugins = [remotionShimPlugin];
    if (sharedSources) {
      plugins.push({
        name: 'isolated-video-shared-sources',
        setup(build) {
          build.onResolve({filter: /^\.\.\//}, args => {
            const mapped = resolveIsolatedVideoImport(sharedSources, path.join(base, 'src'), args.resolveDir, args.path);
            if (mapped) return build.resolve(mapped, {kind: args.kind, resolveDir: args.resolveDir});
          });
        },
      });
    }
    const built = await esbuild.build({
      stdin: {
        contents: harnessEntry,
        resolveDir: base,
        loader: 'tsx',
      },
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      jsx: 'automatic',
      plugins,
      define: {'process.env.NODE_ENV': '"production"'},
      logLevel: 'silent',
    });
    bundleCode = built.outputFiles[0].text;
  } catch (err) {
    return {ok: false, reason: `BUNDLE_FAILED: ${err.message}`, frames: [], durationMs: Number((performance.now() - t0).toFixed(3))};
  }

  let browser;
  try {
    browser = await playwright.chromium.launchPersistentContext(path.join(base,'.work/browser-contract-qa'), {
      headless: true,
      executablePath: chromePath,
      viewport:{width,height},downloadsPath:path.join(base,'.work/downloads'),
      args: ['--no-sandbox', '--disable-gpu'],
    });
    const page = await browser.newPage();
    await page.setContent(
      `<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0;padding:0;}html,body,#qa-root{width:${width}px;height:${height}px;overflow:hidden;position:relative;}</style></head><body><div id="qa-root"></div></body></html>`,
      {waitUntil: 'load'},
    );
    await page.addScriptTag({content: bundleCode});
    const comps = await page.evaluate(() => window.__QA_INIT__());
    if (!comps || comps.length === 0) {
      return {ok: false, reason: 'NO_COMPOSITIONS_REGISTERED', frames: [], durationMs: Number((performance.now() - t0).toFixed(3))};
    }

    const frames = [];
    const fontEvidence = [];
    const cdp = textEvidence ? await browser.newCDPSession(page) : null;
    if (cdp) { await cdp.send('DOM.enable'); await cdp.send('CSS.enable'); }
    if (screenshotDir) fs.mkdirSync(screenshotDir,{recursive:true});
    async function capture(sceneId, frame, phase, time) {
      const res = await page.evaluate(({sid,f}) => window.__QA_RENDER_FRAME__(sid,f),{sid:sceneId,f:frame});
      if (screenshotDir && phase === 'requested') await page.screenshot({path:path.join(screenshotDir,'frame-'+frame+'.png')});
      if (cdp && (fontEvidence.length === 0 || phase === 'mid-motion' || phase === 'requested' && (requestedFrames.length <= 12 || frame === requestedFrames[Math.floor(requestedFrames.length/2)]))) {
        const {root:doc} = await cdp.send('DOM.getDocument');
        const {nodeIds} = await cdp.send('DOM.querySelectorAll',{nodeId:doc.nodeId,selector:'svg text, [data-editorial-title] span, [data-caption-line] span, [data-zone="subtitles"] span, [data-font-probe]'});
        const faces = await Promise.all(nodeIds.map(async nodeId => {
          const {fonts} = await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
          const {object} = await cdp.send('DOM.resolveNode',{nodeId});
          const {result} = await cdp.send('Runtime.callFunctionOn',{objectId:object.objectId,returnByValue:true,
            functionDeclaration:'function(){const s=getComputedStyle(this);return {text:this.textContent,requested:s.fontFamily,weight:s.fontWeight,caption:!!this.closest("[data-caption-line]")}}'});
          await cdp.send('Runtime.releaseObject',{objectId:object.objectId});
          return fonts.filter(font=>font.glyphCount>0).map(font=>({...font,...result.value}));
        }));
        fontEvidence.push({frame,faces:faces.flat()});
      }
      return {...res,sceneId,frame,phase,time,evidenceSource:'ACTUAL_DOM'};
    }
    let totalElements = 0;
    for (let i = 0; i < (plan.scenes ?? []).length; i++) {
      const s = plan.scenes[i];
      const dur = s.duration ?? 5;
      const samplePhases = [
        {phase: 'entry', time: 0.25},
        {phase: 'early-transition', time: Number(Math.min(dur * 0.25, 1.0).toFixed(2))},
        {phase: 'mid-motion', time: Number((dur * 0.5).toFixed(2))},
        {phase: 'keyframe', time: Number((dur * 0.72).toFixed(2))},
        {phase: 'exit', time: Number(Math.max(0.3, dur - 0.25).toFixed(2))},
      ];
      if (i > 0 && s.transition?.duration) {
        samplePhases.unshift({phase: 'transition-boundary', time: Number((s.transition.duration * 0.5).toFixed(2))});
      }

      for (const sp of samplePhases) {
        const frameNum = Math.max(0, Math.round(((s.globalStart??0)+sp.time) * fps));
        const res = await capture(s.id, frameNum, sp.phase, sp.time);
        totalElements += res.elementCount ?? 0;
        frames.push(res);
      }
    }

    for (const frame of requestedFrames) {
      const res = await capture(plan.compositionId ?? comps[0].id,frame,'requested',frame/fps);
      totalElements += res.elementCount ?? 0;
      frames.push(res);
    }
    if (totalElements === 0 && !frames.some(f=>f.textObjects?.length)) {
      return {
        ok: false,
        reason: 'NO_DATA_QA_ELEMENTS_IN_DOM',
        frames: [],
        durationMs: Number((performance.now() - t0).toFixed(3)),
      };
    }

    return {
      ok: true,
      evidenceSource: 'ACTUAL_DOM',
      frames,
      totalElements,
      fontEvidence,
      browserEngine: chromePath ? path.basename(chromePath) : 'playwright-chromium',
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  } catch (err) {
    return {ok: false, reason: `CHROMIUM_ERROR: ${err.message}`, frames: [], durationMs: Number((performance.now() - t0).toFixed(3))};
  } finally {
    if (browser) await browser.close();
  }
}

/**
 * Assess measured DOM/SVG text. Unknown fonts and absent frames stay visibly
 * unverified. Scope is the sampled DOM, never the encoded media.
 */
export function auditRenderedTypography(frames, {width=1080,height=1920,captions=[],fontEvidence=[]} = {}) {
  const findings = [];
  let checkedTextObjects = 0;
  let checkedCaptions = 0;
  let checkedKaraokeWindows = 0;
  const previous = new Map();
  const issue = (code, frame, detail, severity='ERROR') => findings.push({code,frame:frame.frame,detail,severity});
  for (const frame of frames) {
    const time = frame.time;
    const priorText = new Map();
    const actual = frame.captionLines ?? [];
    if (frame.captionText !== undefined && captions.length) {
      const cue = captions.find((g,i) => time >= g.start && time < Math.min(g.end+.25,captions[i+1]?.start ?? Infinity));
      checkedCaptions++;
      const expected = cue?.lines ?? (cue ? [cue.words.map(word=>word.word).join(' ')] : []);
      if (JSON.stringify(actual) !== JSON.stringify(expected) || frame.captionText !== expected.join('') || frame.cueIds?.length !== (cue ? 1 : 0)) {
        issue('CAPTION_TEXT_INTEGRITY',frame,{expected,actual,rendered:frame.captionText,ids:frame.cueIds});
      }
      const tokens = frame.textObjects.filter(t=>t.role==='subtitle').map(t=>[t.text,t.box]);
      if (cue && tokens.length) {
        const key = cue.id ?? cue.start;
        if (previous.has(key)) {
          checkedKaraokeWindows++;
          if (JSON.stringify(tokens)!==previous.get(key)) issue('KARAOKE_GEOMETRY_DRIFT',frame,key);
        } else previous.set(key,JSON.stringify(tokens));
      }
    }
    for (const text of frame.textObjects ?? []) {
      checkedTextObjects++;
      const [x,y,w,h] = text.box;
      const [sx,sy] = text.scale;
      // Report a second near-coincident copy of the same text for review.
      // An authored shadow/outline can have the same geometry intentionally.
      const key = text.role + ':' + text.text;
      for (const box of priorText.get(key) ?? []) {
        if (box.every((value,i)=>Math.abs(value-text.box[i]) <= 4)) {
          issue('POSSIBLE_DUPLICATE_GLYPH_LAYER',frame,text,'WARNING');
          break;
        }
      }
      priorText.set(key,[...(priorText.get(key) ?? []),text.box]);
      if (text.text.includes('\uFFFD')) issue('TEXT_REPLACEMENT_CHARACTER',frame,text.text);
      if (sx && sy && (Math.abs(sx/sy-1)>.025 || text.skew>.025)) issue('NON_UNIFORM_GLYPH_TRANSFORM',frame,text);
      if (text.lengthAdjust) issue('SVG_TEXT_LENGTH_OVERRIDE',frame,text,'WARNING');
      if (text.letterSpacing < -text.effectiveSize*.06) issue('TIGHT_LETTER_SPACING',frame,text);
      if (text.effectiveSize < 24) issue('SMALL_EFFECTIVE_TEXT',frame,text,'WARNING');
      if (x < -2 || y < -2 || x+w > width+2 || y+h > height+2) issue('TEXT_OUTSIDE_CANVAS',frame,text,'WARNING');
    }
  }
  for (const evidence of fontEvidence) for (const face of evidence.faces) {
    const primary = face.requested?.split(',')[0].replace(/["']/g,'').trim().toLowerCase();
    const fallback = primary && primary !== face.familyName?.toLowerCase();
    if (fallback && !['serif','sans-serif','system-ui','monospace','inherit'].includes(primary)) {
      issue('PLATFORM_FONT_FALLBACK',evidence,face,face.caption && primary==='times new roman'?'ERROR':'WARNING');
    }
    if (face.caption && Number(face.weight)>=700 && /^(TimesNewRomanPSMT)$/i.test(face.postScriptName)) {
      issue('MISSING_NATIVE_CAPTION_BOLD',evidence,face);
    }
  }
  const allContainmentPairs = frames.flatMap(f => f.containmentPairs ?? []);
  const containmentAudit = allContainmentPairs.length > 0 ? auditDomContainmentPairs(allContainmentPairs) : null;
  if (containmentAudit) {
    for (const f of containmentAudit.findings) {
      findings.push({code: f.code, frame: f.frame, detail: f, severity: f.severity});
    }
  }
  const faces = [...new Set(fontEvidence.flatMap(f=>f.faces.map(face=>face.postScriptName)))];
  return {status:findings.some(f=>f.severity==='ERROR')?'FAIL':checkedTextObjects?'PASS':'NO_DATA',
    checkedTextObjects,checkedCaptions,checkedKaraokeWindows,
    checkedContainmentPairs: allContainmentPairs.length,
    fontStatus:faces.length?'OBSERVED':'NO_DATA',faces,findings};
}

/** Sample all cue boundaries in short jobs and evenly across longer jobs. */
export async function verifyVideoTypography({projectRoot,base,composition,profile}) {
  const {id,width,height,fps,durationInFrames} = composition;
  const subtitlePath = path.join(base,'config/chart-subtitles.json');
  const planned = fs.existsSync(subtitlePath) ? JSON.parse(fs.readFileSync(subtitlePath,'utf8')) : [];
  const captions = Array.isArray(planned) && planned.some(cue=>Array.isArray(cue.lines)) ? planned : [];
  const timelinePath = path.join(base,'public/timeline.json');
  const timeline = fs.existsSync(timelinePath) ? JSON.parse(fs.readFileSync(timelinePath,'utf8')) : {};
  const subtitleIntegrity = auditFrozenCaptionIntegrity(captions,timeline.words ?? []);
  const valid = frame => frame >= 0 && frame < durationInFrames;
  const requested = new Set([0,durationInFrames-1]);
  const specPath = path.join(base,'spec.json');
  if (fs.existsSync(specPath)) {
    const spec = JSON.parse(fs.readFileSync(specPath,'utf8'));
    for (const phase of (spec.workspace?.phases ?? spec.phases ?? spec.scenes ?? [])) {
      if (!Number.isFinite(phase.start)) continue;
      requested.add(Math.round(phase.start*fps));
      requested.add(Math.round((phase.start+.7)*fps));
      if (Number.isFinite(phase.end)) requested.add(Math.round((phase.start+phase.end)*fps/2));
    }
  }
  const stride = Math.max(1, Math.ceil(captions.length/24));
  for (let i=0;i<captions.length;i++) {
    const current = captions[i];
    // Duplicate times in a cue pose a known reconciliation risk.
    const duplicated = new Set(current.words.map(w=>w.start)).size !== current.words.length;
    if (i%stride !== 0 && !duplicated && i !== captions.length-1) continue;
    const start = Math.ceil(current.start*fps);
    const middle = Math.floor((current.start+current.end)*fps/2);
    const next = Math.ceil((captions[i+1]?.start ?? current.end)*fps);
    for (const frame of [start,middle,next-1,next,next+1]) requested.add(frame);
  }
  const steps = Math.min(12,durationInFrames);
  for (let i=0;i<steps;i++) requested.add(Math.floor(i*durationInFrames/steps));
  const requestedFrames = [...requested].filter(valid).sort((a,b)=>a-b);
  const plan = {width,height,fps,compositionId:id};
  const measured = await extractActualDomSnapshotsFromChromium({projectRoot,base,plan,textEvidence:true,requestedFrames});
  const report = auditRenderedTypography(measured.frames,{width,height,captions,fontEvidence:measured.fontEvidence});
  if (!measured.ok || (captions.length && !report.checkedCaptions)) report.status = 'NO_DATA';
  if (subtitleIntegrity.status === 'FAIL') report.status = 'FAIL';
  report.subtitleIntegrity = subtitleIntegrity;
  report.reason = measured.reason;
  report.sampledFrames = measured.frames.length;
  report.profile = profile;
  report.fontEvidence = measured.fontEvidence;
  report.frames = measured.frames;
  report.durationMs = measured.durationMs;
  fs.mkdirSync(path.join(base,'.work'),{recursive:true});
  fs.writeFileSync(path.join(base,'.work/text-rendering-qa.json'),JSON.stringify(report,null,2));
  return report;
}
