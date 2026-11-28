export function serializeFactsSnapshot(plan) {
  return JSON.stringify(plan?.facts ?? []);
}

export function applyDeterministicRepairPass(plan, errors) {
  const actions = [];
  const next = JSON.parse(JSON.stringify(plan));
  const appliedKeys = new Set();

  const recordOnce = (key, fn) => {
    if (appliedKeys.has(key)) return;
    appliedKeys.add(key);
    fn();
  };

  for (const err of errors) {
    const scene = (next.scenes ?? []).find(s => s.id === err.scene) ?? next.scenes?.[0];
    if (!scene) continue;

    // 1. Background flash or broken transition boundary -> safe paper-slide
    if (err.kind === 'SCENE_TRANSITION_FAILURE' || err.kind === 'BACKGROUND_PAPER_FAILURE') {
      recordOnce(`transition:${scene.id}`, () => {
        if (scene.transition?.kind !== 'paper-slide') {
          scene.transition = {
            kind: 'paper-slide',
            duration: 0.62,
            direction: 'left',
            reason: 'Auto-repair to warm continuous paper slide',
          };
          actions.push({scene: scene.id, repair: 'transition-to-paper-slide'});
        }
      });
    }

    // 2. Title or text overflow -> switch editorial wrapping without cutting text
    if (err.kind === 'text-overflow' || err.kind === 'TITLE_OVERFLOW') {
      recordOnce(`titleStyle:${scene.id}`, () => {
        if (scene.titleStyle === 'handwritten') {
          scene.titleStyle = 'editorial';
          actions.push({scene: scene.id, repair: 'titleStyle-handwritten-to-editorial'});
        }
      });
    }

    // 3. Text-graphic overlap / label collision -> safely relax expand/pick-up or set end on absorbed move-into items
    if (err.kind === 'text-graphic-overlap' || err.kind === 'no-safe-label-placement') {
      for (const visual of scene.visuals ?? []) {
        if (!Array.isArray(visual.interactions)) continue;
        // 3a. Downgrade aggressive scale/lift interactions (expand / pick-up) to clean highlight without altering text/facts
        for (const inter of visual.interactions) {
          if (inter.kind === 'expand' || inter.kind === 'pick-up') {
            const key = `relax-inter:${scene.id}:${visual.id}:${inter.from}:${inter.at}`;
            recordOnce(key, () => {
              const prevKind = inter.kind;
              inter.kind = 'highlight';
              actions.push({scene: scene.id, repair: `relax-interaction(${prevKind}->highlight:${inter.from ?? 'target'})`});
            });
          }
        }
        // 3b. Ensure items absorbed via move-into get an explicit end time so multiple items don't pile up inside the target
        const itemsById = new Map((visual.items ?? []).map(it => [it.id, it]));
        for (const inter of visual.interactions) {
          if (inter.kind === 'move-into' && inter.from && typeof inter.at === 'number') {
            const srcItem = itemsById.get(inter.from);
            const absorbEnd = Number((inter.at + (inter.duration ?? 0.65)).toFixed(2));
            if (srcItem && (srcItem.end === undefined || srcItem.end > absorbEnd + 0.1)) {
              const key = `absorb-end:${scene.id}:${visual.id}:${srcItem.id}`;
              recordOnce(key, () => {
                srcItem.end = absorbEnd;
                actions.push({scene: scene.id, repair: `set-move-into-end(${srcItem.id}@${absorbEnd}s)`});
              });
            }
          }
        }
      }
    }

    // 4. Stage capacity / outside region / object overlap -> adjust stage height, set move-into end, or reset auto slots
    if (
      [
        'object-overlap',
        'text-overlap',
        'object-outside-region',
        'text-outside-region',
        'FREE_LAYOUT_CAPACITY',
      ].includes(err.kind)
    ) {
      for (const visual of scene.visuals ?? []) {
        if (visual.type === 'composition' && visual.stage) {
          recordOnce(`enlarge-stage:${scene.id}:${visual.id}`, () => {
            visual.stage.height = Math.min(1220, Math.max(visual.stage.height ?? 860, 1080));
            visual.stage.gap = Math.min(48, (visual.stage.gap ?? 24) + 12);
            actions.push({scene: scene.id, repair: `enlarge-stage(${visual.id})`, newHeight: visual.stage.height});
          });
        } else if (['scene-story', 'interaction', 'simulation'].includes(visual.type) && (visual.items?.length ?? 0) >= 2) {
          recordOnce(`reset-slots:${scene.id}:${visual.id}`, () => {
            visual.items = visual.items.map(it => {
              const copy = {...it};
              delete copy.x;
              delete copy.y;
              return copy;
            });
            actions.push({scene: scene.id, repair: `reset-auto-grid-slots(${visual.id})`});
          });
        }
      }
    }

    // 5. Stalled scene interval / static motion -> add narration-aligned highlight/focus micro-beat (NEVER modifying facts/values)
    if (err.kind === 'ACTUAL_VISUAL_STALL' || err.kind === 'RHYTHM_STALL') {
      const targetAt = Number((((err.start ?? err.startTime ?? 1) + (err.end ?? err.endTime ?? scene.duration ?? 5)) * 0.5).toFixed(2));
      recordOnce(`stall-focus:${scene.id}:${targetAt}`, () => {
        const v = scene.visuals?.[0];
        if (v) {
          const focusTarget = v.items?.[0]?.id ?? v.rows?.[0]?.id ?? v.stage?.nodes?.[0]?.id;
          if (focusTarget && targetAt < (scene.duration ?? 5) - 0.3) {
            v.focus = [...(v.focus ?? []), {at: targetAt, duration: 0.45, targets: [focusTarget]}].sort((a, b) => a.at - b.at);
            actions.push({scene: scene.id, repair: `add-focus-cue(${focusTarget}@${targetAt}s)`});
          }
        }
      });
    }
  }

  return {repairedPlan: next, actions};
}
