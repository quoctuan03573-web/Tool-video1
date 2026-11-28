/**
 * Geometry, Swept SVG Trajectory, Connector Routing & Primary Motion QA (v1.0.0)
 *
 * Implements:
 * - Fix 1: Full SVG trajectory swept bounds (width/height/scale/rotation/stroke/viewBox)
 * - Fix 2: Motion-aware object vs text/subtitle/object collision checks
 * - Fix 3: Anchor-based, obstacle-aware connector routing (no cutting through labels)
 * - Fix 6–8: Actual primary motion vs secondary motion & declared intentional reading holds
 * - Fix 9: Early Custom SVG Graphic Contract validation
 */

export const GEOMETRY_MOTION_QA_VERSION = '1.0.0';

export const DEFAULT_SAFE_AREA = {
  left: 48,
  top: 48,
  right: 1032,
  bottom: 1872,
  width: 1080,
  height: 1920,
  subtitleBand: {x: 60, y: 1510, width: 960, height: 280},
};

/**
 * Computes the axis-aligned bounding box of a rectangle after scale, rotation (deg),
 * and stroke expansion around its center.
 */
export function computeTransformedBox({x, y, width, height, scale = 1, rotationDeg = 0, strokeWidth = 0}) {
  const cx = x + width / 2;
  const cy = y + height / 2;
  const sw = width * scale + strokeWidth;
  const sh = height * scale + strokeWidth;
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const rotW = sw * cos + sh * sin;
  const rotH = sw * sin + sh * cos;
  return {
    x: Number((cx - rotW / 2).toFixed(2)),
    y: Number((cy - rotH / 2).toFixed(2)),
    width: Number(rotW.toFixed(2)),
    height: Number(rotH.toFixed(2)),
    right: Number((cx + rotW / 2).toFixed(2)),
    bottom: Number((cy + rotH / 2).toFixed(2)),
  };
}

/**
 * Computes the swept bounding envelope of an animated SVG object across all trajectory
 * samples (linear, curved/bezier, or explicit keyframe samples), including scale & rotation.
 */
export function computeSweptBounds(obj, sampleCount = 12) {
  const base = {
    x: obj.x ?? 0,
    y: obj.y ?? 0,
    width: obj.width ?? 0,
    height: obj.height ?? 0,
    scale: obj.scale ?? 1,
    rotationDeg: obj.rotationDeg ?? 0,
    strokeWidth: obj.strokeWidth ?? 0,
  };

  const keyframes = Array.isArray(obj.trajectory) && obj.trajectory.length > 0
    ? obj.trajectory
    : [
        {t: 0, x: base.x, y: base.y, scale: base.scale, rotationDeg: base.rotationDeg},
        ...(obj.to ? [{t: 1, x: obj.to.x ?? base.x, y: obj.to.y ?? base.y, scale: obj.to.scale ?? base.scale, rotationDeg: obj.to.rotationDeg ?? base.rotationDeg}] : []),
      ];

  const sampledBoxes = [];
  if (keyframes.length === 1) {
    sampledBoxes.push({t: 0, ...computeTransformedBox({...base, ...keyframes[0]})});
  } else {
    const steps = Math.max(2, sampleCount);
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const segPos = u * (keyframes.length - 1);
      const idx = Math.min(keyframes.length - 2, Math.floor(segPos));
      const localU = segPos - idx;
      const k0 = keyframes[idx];
      const k1 = keyframes[idx + 1];
      const arcY = obj.arcLiftPx ? -Math.sin(localU * Math.PI) * obj.arcLiftPx : 0;
      const sample = {
        x: (k0.x ?? base.x) + ((k1.x ?? base.x) - (k0.x ?? base.x)) * localU,
        y: (k0.y ?? base.y) + ((k1.y ?? base.y) - (k0.y ?? base.y)) * localU + arcY,
        width: base.width,
        height: base.height,
        scale: (k0.scale ?? base.scale) + ((k1.scale ?? base.scale) - (k0.scale ?? base.scale)) * localU,
        rotationDeg: (k0.rotationDeg ?? base.rotationDeg) + ((k1.rotationDeg ?? base.rotationDeg) - (k0.rotationDeg ?? base.rotationDeg)) * localU,
        strokeWidth: base.strokeWidth,
      };
      sampledBoxes.push({t: Number(u.toFixed(3)), ...computeTransformedBox(sample)});
    }
  }

  const minX = Math.min(...sampledBoxes.map(b => b.x));
  const minY = Math.min(...sampledBoxes.map(b => b.y));
  const maxRight = Math.max(...sampledBoxes.map(b => b.right));
  const maxBottom = Math.max(...sampledBoxes.map(b => b.bottom));

  return {
    envelope: {
      x: Number(minX.toFixed(2)),
      y: Number(minY.toFixed(2)),
      width: Number((maxRight - minX).toFixed(2)),
      height: Number((maxBottom - minY).toFixed(2)),
      right: Number(maxRight.toFixed(2)),
      bottom: Number(maxBottom.toFixed(2)),
    },
    samples: sampledBoxes,
  };
}

export function boxesIntersect(a, b, pad = 0) {
  if (!a || !b) return false;
  const aRight = a.right ?? (a.x + a.width);
  const aBottom = a.bottom ?? (a.y + a.height);
  const bRight = b.right ?? (b.x + b.width);
  const bBottom = b.bottom ?? (b.y + b.height);
  return a.x < bRight - pad && aRight - pad > b.x && a.y < bBottom - pad && aBottom - pad > b.y;
}

/**
 * Fix 1 & 2: Audits swept SVG trajectory bounds AND motion-aware collisions against
 * text zones, subtitle safe band, and other objects.
 */
export function auditTrajectoryAndCollisions(scene = {}, safeArea = DEFAULT_SAFE_AREA) {
  const objects = Array.isArray(scene.movingObjects) ? scene.movingObjects : [];
  const textZones = Array.isArray(scene.textZones) ? scene.textZones : [];
  const findings = [];
  const sweptResults = [];

  const viewBox = scene.viewBox ?? {x: safeArea.left, y: safeArea.top, width: safeArea.right - safeArea.left, height: safeArea.bottom - safeArea.top};
  const vbRight = viewBox.x + viewBox.width;
  const vbBottom = viewBox.y + viewBox.height;

  for (const obj of objects) {
    const swept = computeSweptBounds(obj, 12);
    sweptResults.push({id: obj.id, ...swept});

    // 1. Full swept bounds safety check
    if (
      swept.envelope.x < viewBox.x ||
      swept.envelope.y < viewBox.y ||
      swept.envelope.right > vbRight ||
      swept.envelope.bottom > vbBottom
    ) {
      findings.push({
        severity: 'ERROR',
        code: 'SVG_TRAJECTORY_OUT_OF_BOUNDS',
        objectId: obj.id,
        envelope: swept.envelope,
        viewBox,
        message: `Moving object "${obj.id}" exceeds safe viewBox during trajectory (envelope=[${swept.envelope.x},${swept.envelope.y},${swept.envelope.right},${swept.envelope.bottom}]).`,
        recovery: 'Reduce displacement, adjust exit direction, or lower scale within readable bounds — do not silently clip.',
      });
    }

    // 2. Subtitle band collision check
    if (obj.allowSubtitleOverlap !== true && safeArea.subtitleBand) {
      const hitSample = swept.samples.find(s => boxesIntersect(s, safeArea.subtitleBand, 2));
      if (hitSample) {
        findings.push({
          severity: 'ERROR',
          code: 'OBJECT_SUBTITLE_COLLISION',
          objectId: obj.id,
          atProgress: hitSample.t,
          message: `Moving object "${obj.id}" enters subtitle safe band at t=${hitSample.t}.`,
        });
      }
    }

    // 3. Moving object vs text zones (e.g. Longstring, Response Time, Mahalanobis)
    for (const tz of textZones) {
      if (obj.intentionalOverlapIds?.includes(tz.id)) continue;
      const hitSample = swept.samples.find(s => boxesIntersect(s, tz, 2));
      if (hitSample) {
        findings.push({
          severity: 'ERROR',
          code: 'MOVING_OBJECT_TEXT_COLLISION',
          objectId: obj.id,
          textZoneId: tz.id,
          atProgress: hitSample.t,
          message: `Moving object "${obj.id}" collides with text zone "${tz.id}" at t=${hitSample.t}.`,
        });
      }
    }
  }

  // 4. Moving vs moving collisions at matching progress samples
  for (let i = 0; i < sweptResults.length; i++) {
    for (let j = i + 1; j < sweptResults.length; j++) {
      const a = sweptResults[i];
      const b = sweptResults[j];
      const objA = objects[i];
      const objB = objects[j];
      if (objA.intentionalOverlapIds?.includes(objB.id) || objB.intentionalOverlapIds?.includes(objA.id)) continue;
      for (let k = 0; k < Math.min(a.samples.length, b.samples.length); k++) {
        if (boxesIntersect(a.samples[k], b.samples[k], 2)) {
          findings.push({
            severity: 'ERROR',
            code: 'MOVING_OBJECT_COLLISION',
            objectA: a.id,
            objectB: b.id,
            atProgress: a.samples[k].t,
            message: `Moving objects "${a.id}" and "${b.id}" collide at t=${a.samples[k].t}.`,
          });
          break;
        }
      }
    }
  }

  return {
    passed: findings.filter(f => f.severity === 'ERROR').length === 0,
    sweptResults,
    findings,
  };
}

/**
 * Segment-vs-AABB intersection check (Liang-Barsky) for connector routing QA.
 */
export function segmentIntersectsBox(p1, p2, box, pad = 2) {
  const minX = box.x - pad;
  const maxX = (box.right ?? box.x + box.width) + pad;
  const minY = box.y - pad;
  const maxY = (box.bottom ?? box.y + box.height) + pad;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  let t0 = 0;
  let t1 = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [p1.x - minX, maxX - p1.x, p1.y - minY, maxY - p1.y];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

/**
 * Fix 3: Anchor-based, obstacle-aware connector router.
 * Prefers straight path -> curved path -> elbow bypass lane around blocking labels/nodes.
 */
export function routeConnectorAvoidingObstacles(sourceBox, targetBox, obstacles = [], options = {}) {
  const srcAnchor = options.sourcePort ?? {
    x: sourceBox.x + sourceBox.width,
    y: sourceBox.y + sourceBox.height / 2,
  };
  const tgtAnchor = options.targetPort ?? {
    x: targetBox.x,
    y: targetBox.y + targetBox.height / 2,
  };

  const blockedStraight = obstacles.some(obs => segmentIntersectsBox(srcAnchor, tgtAnchor, obs, 4));
  if (!blockedStraight) {
    return {
      mode: 'straight',
      sourceAnchor: srcAnchor,
      targetAnchor: tgtAnchor,
      points: [srcAnchor, tgtAnchor],
      pathD: `M ${srcAnchor.x} ${srcAnchor.y} L ${tgtAnchor.x} ${tgtAnchor.y}`,
      obstaclesAvoided: 0,
    };
  }

  // Try upper and lower elbow/bypass lanes cleanly clearing every obstacle
  const minObsTop = Math.min(...obstacles.map(o => o.y));
  const maxObsBottom = Math.max(...obstacles.map(o => (o.bottom ?? o.y + o.height)));
  const candidates = [
    {laneY: minObsTop - 28, mode: 'elbow-top'},
    {laneY: maxObsBottom + 28, mode: 'elbow-bottom'},
  ];

  for (const cand of candidates) {
    const pA = {x: srcAnchor.x + 24, y: srcAnchor.y};
    const pB = {x: srcAnchor.x + 24, y: cand.laneY};
    const pC = {x: tgtAnchor.x - 24, y: cand.laneY};
    const pD = {x: tgtAnchor.x - 24, y: tgtAnchor.y};
    const pts = [srcAnchor, pA, pB, pC, pD, tgtAnchor];
    let hit = false;
    for (let i = 0; i < pts.length - 1; i++) {
      if (obstacles.some(obs => segmentIntersectsBox(pts[i], pts[i + 1], obs, 2))) {
        hit = true;
        break;
      }
    }
    if (!hit) {
      return {
        mode: cand.mode,
        sourceAnchor: srcAnchor,
        targetAnchor: tgtAnchor,
        points: pts,
        pathD: pts.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' '),
        obstaclesAvoided: obstacles.length,
      };
    }
  }

  // Fallback high-clearance curved bypass
  const midX = (srcAnchor.x + tgtAnchor.x) / 2;
  const liftY = minObsTop - 52;
  return {
    mode: 'curved-bypass',
    sourceAnchor: srcAnchor,
    targetAnchor: tgtAnchor,
    points: [srcAnchor, {x: midX, y: liftY}, tgtAnchor],
    pathD: `M ${srcAnchor.x} ${srcAnchor.y} Q ${midX} ${liftY} ${tgtAnchor.x} ${tgtAnchor.y}`,
    obstaclesAvoided: obstacles.length,
  };
}

/**
 * Audits all connectors in a scene for valid anchor attachment and obstacle collisions
 * (both nodes and text labels like "Khái niệm").
 */
export function auditConnectorRouting(scene = {}) {
  const connectors = Array.isArray(scene.connectors) ? scene.connectors : [];
  const nodes = new Map((scene.nodes ?? []).map(n => [n.id, n]));
  const labels = Array.isArray(scene.labels) ? scene.labels : [];
  const findings = [];

  for (const c of connectors) {
    const src = nodes.get(c.sourceId);
    const tgt = nodes.get(c.targetId);
    if (!src || !tgt) {
      findings.push({
        severity: 'ERROR',
        code: 'CONNECTOR_INVALID_ANCHOR',
        connectorId: c.id,
        message: `Connector "${c.id}" references missing source/target node (${c.sourceId} -> ${c.targetId}).`,
      });
      continue;
    }

    const pts = Array.isArray(c.points) && c.points.length >= 2
      ? c.points
      : [{x: src.x + src.width, y: src.y + src.height / 2}, {x: tgt.x, y: tgt.y + tgt.height / 2}];

    // Check anchor attachment tolerance (<= 6px from source/target box perimeter)
    const startOk = pointNearBox(pts[0], src, 8);
    const endOk = pointNearBox(pts[pts.length - 1], tgt, 8);
    if (!startOk || !endOk) {
      findings.push({
        severity: 'ERROR',
        code: 'CONNECTOR_DETACHED_ANCHOR',
        connectorId: c.id,
        message: `Connector "${c.id}" endpoints are not attached to source/target node boundaries.`,
      });
    }

    // Check against unrelated nodes
    for (const [nodeId, nodeBox] of nodes.entries()) {
      if (nodeId === c.sourceId || nodeId === c.targetId) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        if (segmentIntersectsBox(pts[i], pts[i + 1], nodeBox, 2)) {
          findings.push({
            severity: 'ERROR',
            code: 'CONNECTOR_NODE_COLLISION',
            connectorId: c.id,
            nodeId,
            message: `Connector "${c.id}" passes through node "${nodeId}".`,
          });
          break;
        }
      }
    }

    // Check against text labels (e.g. "Khái niệm")
    for (const lbl of labels) {
      if (c.ownLabelId === lbl.id) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        if (segmentIntersectsBox(pts[i], pts[i + 1], lbl, 2)) {
          findings.push({
            severity: 'ERROR',
            code: 'CONNECTOR_LABEL_COLLISION',
            connectorId: c.id,
            labelId: lbl.id,
            message: `Connector "${c.id}" crosses text label "${lbl.id}".`,
          });
          break;
        }
      }
    }
  }

  return {
    passed: findings.filter(f => f.severity === 'ERROR').length === 0,
    checkedConnectors: connectors.length,
    findings,
  };
}

function pointNearBox(pt, box, tol = 8) {
  const right = box.right ?? (box.x + box.width);
  const bottom = box.bottom ?? (box.y + box.height);
  return pt.x >= box.x - tol && pt.x <= right + tol && pt.y >= box.y - tol && pt.y <= bottom + tol;
}

/**
 * Fix 6–8: Audits actual rendered primary visual motion vs secondary-only motion,
 * accepts properly declared intentional reading holds, and catches undeclared stalls.
 */
export function auditPrimaryMotionAndHolds(scene = {}, motionSamples = [], options = {}) {
  const {maxUnexplainedStallSec = 2.0, minPrimaryDeltaPx = 2.5, maxHoldRatio = 0.50} = options;
  const holds = Array.isArray(scene.intentionalHolds) ? scene.intentionalHolds : [];
  const findings = [];

  // Validate declared intentional holds (must have reason + readingTarget, cannot blanket-mask whole scene)
  let totalHoldSec = 0;
  for (const h of holds) {
    const dur = Math.max(0, (h.end ?? 0) - (h.start ?? 0));
    totalHoldSec += dur;
    if (!h.reason || !h.readingTarget) {
      findings.push({
        severity: 'ERROR',
        code: 'INVALID_INTENTIONAL_HOLD',
        sceneId: scene.id,
        message: `Intentional hold in scene "${scene.id}" must declare both "reason" and "readingTarget".`,
      });
    }
  }
  const sceneDur = scene.duration ?? (motionSamples.at(-1)?.time ?? 0);
  if (sceneDur > 0 && totalHoldSec / sceneDur > maxHoldRatio) {
    findings.push({
      severity: 'ERROR',
      code: 'EXCESSIVE_INTENTIONAL_HOLD_MASKING',
      sceneId: scene.id,
      message: `Declared intentional holds cover ${Math.round((totalHoldSec / sceneDur) * 100)}% of scene "${scene.id}" (cap=${Math.round(maxHoldRatio * 100)}%).`,
    });
  }

  // Scan consecutive rendered samples for primary visual stillness
  let stallStart = null;
  let secondaryOnlyDuringStall = false;

  const isInsideHold = t => holds.some(h => t >= h.start && t <= h.end && h.reason && h.readingTarget);

  for (const sample of motionSamples) {
    const primaryActive =
      (sample.primaryDisplacementPx ?? 0) >= minPrimaryDeltaPx ||
      sample.primaryShapeChanged === true ||
      sample.primaryDataUpdated === true ||
      sample.primaryConstructionStep === true;

    const secondaryActive = (sample.secondaryDisplacementPx ?? 0) >= 1 || sample.secondaryChanged === true;

    if (primaryActive || isInsideHold(sample.time)) {
      if (stallStart !== null) {
        const stallDur = sample.time - stallStart;
        if (stallDur > maxUnexplainedStallSec) {
          findings.push({
            severity: 'ERROR',
            code: secondaryOnlyDuringStall ? 'SECONDARY_ONLY_MOTION_PRIMARY_STALL' : 'UNDECLARED_PRIMARY_VISUAL_STALL',
            sceneId: scene.id,
            start: stallStart,
            end: sample.time,
            durationSec: Number(stallDur.toFixed(2)),
            message: secondaryOnlyDuringStall
              ? `Scene "${scene.id}" primary visual stalled for ${stallDur.toFixed(2)}s (${stallStart}s–${sample.time}s); secondary motion alone is insufficient.`
              : `Scene "${scene.id}" primary visual stalled without declared intentional hold for ${stallDur.toFixed(2)}s.`,
          });
        }
        stallStart = null;
        secondaryOnlyDuringStall = false;
      }
    } else {
      if (stallStart === null) stallStart = sample.time;
      if (secondaryActive) secondaryOnlyDuringStall = true;
    }
  }

  // Close trailing stall
  if (stallStart !== null && motionSamples.length > 0) {
    const lastT = motionSamples[motionSamples.length - 1].time;
    const stallDur = lastT - stallStart;
    if (stallDur > maxUnexplainedStallSec) {
      findings.push({
        severity: 'ERROR',
        code: secondaryOnlyDuringStall ? 'SECONDARY_ONLY_MOTION_PRIMARY_STALL' : 'UNDECLARED_PRIMARY_VISUAL_STALL',
        sceneId: scene.id,
        start: stallStart,
        end: lastT,
        durationSec: Number(stallDur.toFixed(2)),
        message: `Scene "${scene.id}" primary visual stalled at end for ${stallDur.toFixed(2)}s.`,
      });
    }
  }

  return {
    passed: findings.filter(f => f.severity === 'ERROR').length === 0,
    totalHoldSec: Number(totalHoldSec.toFixed(2)),
    findings,
  };
}

/**
 * Fix 9: Early Custom SVG Graphic Contract Validator.
 * Validates metadata BEFORE rendering so unbounded/contractless graphics fail fast.
 */
export function validateGraphicContracts(plan = {}) {
  const scenes = Array.isArray(plan.scenes) ? plan.scenes : [];
  const findings = [];
  const seenIds = new Set();

  for (const scene of scenes) {
    for (const visual of scene.visuals ?? []) {
      const isCustomGraphic =
        visual.type === 'custom' ||
        visual.kind === 'custom-svg' ||
        visual.kind === 'svg' ||
        visual.graphicContract !== undefined;
      if (!isCustomGraphic) continue;

      const gc = visual.graphicContract;
      if (!gc || typeof gc !== 'object') {
        findings.push({
          severity: 'ERROR',
          code: 'MISSING_GRAPHIC_CONTRACT',
          sceneId: scene.id,
          visualId: visual.id ?? 'unnamed',
          message: `Custom graphic "${visual.id ?? 'unnamed'}" in scene "${scene.id}" is missing graphicContract metadata.`,
        });
        continue;
      }

      if (!gc.id || typeof gc.id !== 'string') {
        findings.push({severity: 'ERROR', code: 'GRAPHIC_CONTRACT_MISSING_ID', sceneId: scene.id, message: 'graphicContract.id is required.'});
      } else if (seenIds.has(`${scene.id}:${gc.id}`)) {
        findings.push({severity: 'ERROR', code: 'GRAPHIC_CONTRACT_DUPLICATE_ID', sceneId: scene.id, message: `Duplicate graphicContract.id "${gc.id}" in scene "${scene.id}".`});
      } else {
        seenIds.add(`${scene.id}:${gc.id}`);
      }

      if (!gc.bounds || !Number.isFinite(gc.bounds.width) || !Number.isFinite(gc.bounds.height) || gc.bounds.width <= 0 || gc.bounds.height <= 0) {
        findings.push({
          severity: 'ERROR',
          code: 'UNBOUNDED_CUSTOM_GRAPHIC',
          sceneId: scene.id,
          graphicId: gc.id,
          message: `Custom graphic "${gc.id}" must declare positive numeric bounds {x, y, width, height}.`,
        });
      }

      if (!gc.viewBox || !/^-?\d+(\.\d+)?\s+-?\d+(\.\d+)?\s+\d+(\.\d+)?\s+\d+(\.\d+)?$/.test(String(gc.viewBox).trim())) {
        findings.push({
          severity: 'ERROR',
          code: 'INVALID_GRAPHIC_VIEWBOX',
          sceneId: scene.id,
          graphicId: gc.id,
          message: `Custom graphic "${gc.id}" has missing or malformed viewBox "${gc.viewBox}".`,
        });
      }

      if (!gc.coordinateSystem || !gc.qaTarget) {
        findings.push({
          severity: 'ERROR',
          code: 'INCOMPLETE_GRAPHIC_CONTRACT',
          sceneId: scene.id,
          graphicId: gc.id,
          message: `Custom graphic "${gc.id}" must specify coordinateSystem and qaTarget.`,
        });
      }
    }
  }

  return {
    passed: findings.filter(f => f.severity === 'ERROR').length === 0,
    findings,
  };
}

