import {flattenPrimitives} from './director.mjs';

export function measureRhythm(plan, words = []) {
  return plan.scenes.map((scene, sceneIndex) => {
    const events = [];
    const add = (at, duration, purpose, target, motionClass = 'meaningful') => {
      if (Number.isFinite(at)) {
        events.push({
          at,
          end: Math.min(scene.duration, at + duration),
          purpose,
          target,
          motionClass,
        });
      }
    };
    if (sceneIndex > 0) {
      add(0, scene.transition?.duration ?? 0.62, 'transition', scene.id, 'transitional');
    }
    for (const visual of scene.visuals) {
      add(visual.at, Math.min(visual.duration ?? 0.35, 0.9), 'enter', visual.id, 'meaningful');
      if (visual.carryFrom) add(visual.at, visual.carryDuration ?? 0.55, 'carry', visual.id, 'transitional');
      const objects = [
        ...(visual.items ?? []),
        ...(visual.groups ?? []),
        ...(visual.rows ?? []),
        ...(visual.columns ?? []),
        ...(visual.edges ?? []),
        ...flattenPrimitives(visual.stage?.nodes),
      ];
      for (const row of visual.rows ?? []) {
        objects.push(...row.cells.map(cell => ({...cell, id: row.id + ':' + cell.column})));
      }
      for (const object of objects) {
        add(object.at, object.duration ?? 0.35, 'build', object.id, 'meaningful');
        for (const step of [...(object.keyframes ?? []), ...(object.tracks ?? [])]) {
          const isTransform =
            step.group !== undefined ||
            step.value !== undefined ||
            step.rank !== undefined ||
            step.x !== undefined ||
            step.y !== undefined ||
            step.objectKind !== undefined ||
            step.property !== undefined;
          const purpose = isTransform ? 'transform' : step.highlight !== undefined ? 'attention' : 'change';
          const motionClass = isTransform ? 'meaningful' : step.highlight !== undefined ? 'attention' : 'decorative';
          add(step.at, step.duration ?? 0.32, purpose, object.id, motionClass);
        }
      }
      for (const act of visual.interactions ?? []) {
        add(act.at, act.duration ?? 0.55, 'interact', act.from, 'meaningful');
      }
      for (const step of visual.scan ?? []) add(step.at, step.duration ?? 0.48, 'scan', visual.id, 'meaningful');
      for (const step of visual.tableSteps ?? []) add(step.at, step.duration ?? 0.45, 'transform', visual.id, 'meaningful');
      for (const step of [...(visual.focus ?? []), ...(visual.camera ?? [])])
        add(step.at, step.duration ?? 0.32, 'attention', visual.id, 'attention');
      if (visual.thresholdAt !== undefined) add(visual.thresholdAt, 0.45, 'reference', visual.id, 'meaningful');
      if (visual.axesAt !== undefined) add(visual.axesAt, 0.35, 'build', visual.id, 'meaningful');
      if (visual.summary) add(visual.summary.at, visual.summary.duration ?? 0.38, 'summary', visual.id + '-summary', 'meaningful');
      if (visual.type === 'custom') {
        for (const action of visual.actions ?? []) add(action.at, action.duration, action.purpose, visual.id, 'meaningful');
      }
    }
    let end = 0;
    const gaps = [];
    const boundary = at => {
      if (
        at - end < 2.0 ||
        (scene.director?.holds ?? []).some(
          h => h.why?.trim() && h.end - h.at <= 3.5 && h.at <= end + 0.25 && h.end >= at - 0.25,
        )
      )
        return;
      const speech = words.filter(w => w.start >= scene.start + end && w.start < scene.start + at);
      gaps.push({
        start: end,
        end: at,
        spokenWords: speech.length,
        excerpt: speech
          .slice(0, 8)
          .map(w => w.word)
          .join(' '),
      });
    };
    const sorted = events.sort((a, b) => a.at - b.at);
    for (const event of sorted) {
      if (event.motionClass === 'decorative') continue;
      boundary(event.at);
      end = Math.max(end, event.end);
    }
    boundary(scene.duration);
    const sceneWords = words.filter(w => w.start >= scene.start && w.start < scene.start + scene.duration);
    const meaningfulCount = sorted.filter(e => e.motionClass === 'meaningful').length;
    const attentionCount = sorted.filter(e => e.motionClass === 'attention').length;
    const hasInteractiveLayer =
      sorted.some(e => ['interact', 'scan', 'attention', 'transform', 'summary', 'carry'].includes(e.purpose)) ||
      scene.visuals.length >= 2;
    const isArtworkOnly = scene.visuals.every(v => v.type === 'artwork');
    return {
      scene: scene.id,
      duration: scene.duration,
      spokenWords: sceneWords.length,
      microBeatCount: sorted.length,
      meaningfulBeatCount: meaningfulCount,
      attentionBeatCount: attentionCount,
      avgSecondsPerBeat: Number((scene.duration / Math.max(1, sorted.length)).toFixed(2)),
      hasInteractiveLayer: isArtworkOnly || hasInteractiveLayer,
      events: sorted,
      gaps,
    };
  });
}

export function assertRhythm(report) {
  const gapFailures = report.flatMap(scene =>
    scene.gaps
      .filter(gap => gap.spokenWords >= 4)
      .map(gap => `${scene.scene}: ${gap.start.toFixed(2)}–${gap.end.toFixed(2)}s (${gap.spokenWords} spoken words): ${gap.excerpt}`),
  );
  if (gapFailures.length) {
    throw Error(
      'STATIC_NARRATION_GAP: add audio-led micro-beats (0.35–0.8s) or a short justified reading hold (<=3.5s).\n' +
        gapFailures.join('\n'),
    );
  }
  const flatScenes = report.filter(scene => scene.duration > 6.5 && scene.spokenWords >= 12 && !scene.hasInteractiveLayer);
  if (flatScenes.length) {
    throw Error(
      'FLAT_SCENE_PROGRESSION: scenes must include object interaction, highlight, scan, focus, transformation, summary, or multi-stage progression beyond basic item entrance: ' +
        flatScenes.map(s => s.scene).join(', '),
    );
  }
  return report;
}

