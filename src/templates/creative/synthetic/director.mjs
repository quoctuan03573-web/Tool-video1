import {CANONICAL_OBJECT_KINDS, searchSemanticAssets} from './semanticAssets.mjs';

const normalize = text =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');

export const isDefaultEvidenceLabel = text =>
  /^(?:so lieu|du lieu) (?:chi mang tinh )?minh hoa[.!]?$/i.test(normalize(text));

export function duplicatesNarration(text, narration) {
  const visible = normalize(text);
  const spoken = normalize(narration);
  const words = visible.split(' ');
  return words.length >= 8 && visible.length >= 45 && spoken.includes(visible);
}

export function flattenPrimitives(nodes = []) {
  return nodes.flatMap(node => [node, ...flattenPrimitives(node.children)]);
}

export function factValue(facts, id) {
  const fact = facts.find(entry => entry.id === id);
  if (!fact || !Number.isFinite(fact.value)) throw Error('FACT_REFERENCE: unknown or nonnumeric fact ' + id);
  return fact.value;
}

export function formatFact(fact, value = fact.value) {
  const precision =
    fact.decimals ?? Math.min(8, Math.max(0, (String(fact.value).split('.')[1] ?? '').length));
  return value.toFixed(precision) + (fact.unit ?? '');
}

export function auditAntiFakeMotion(scene) {
  const issues = [];
  for (const visual of scene.visuals ?? []) {
    const items = visual.items ?? [];
    for (const item of items) {
      const kfs = item.keyframes ?? [];
      if (kfs.length >= 4) {
        const hasRealChange = kfs.some(
          k =>
            k.x !== undefined ||
            k.y !== undefined ||
            k.value !== undefined ||
            k.group !== undefined ||
            k.rank !== undefined ||
            k.objectKind !== undefined ||
            k.assetId !== undefined,
        );
        const onlySmallJitter = kfs.every(
          k =>
            k.scale !== undefined &&
            Math.abs(k.scale - 1) <= 0.06 &&
            k.x === undefined &&
            k.y === undefined &&
            k.value === undefined,
        );
        if (!hasRealChange && onlySmallJitter) {
          issues.push({
            scene: scene.id,
            code: 'FAKE_MOTION_LOOP',
            message: `Item "${item.id}" uses repetitive small scale oscillation with no semantic progression.`,
            severity: 'error',
            target: item.id,
          });
        }
      }
    }
  }
  return issues;
}

export function auditAssetCoverage(plan, registryAssets = []) {
  const issues = [];
  const registeredIds = new Set((registryAssets ?? []).map(a => a.id));
  const checkRef = (sceneId, id, kindOrAssetId, label, isExplicitAssetId = false) => {
    if (!kindOrAssetId) return;
    if (CANONICAL_OBJECT_KINDS.includes(kindOrAssetId) || registeredIds.has(kindOrAssetId)) return;
    const search = searchSemanticAssets(kindOrAssetId, {registryAssets, context: label});
    if (isExplicitAssetId || search.missing) {
      issues.push({
        scene: sceneId,
        code: 'MISSING_ASSET',
        message: `Object "${kindOrAssetId}" (${label ?? id}) does not exist in built-in 30 objects or dynamic Asset Registry. Generate it via synthetic-assets.mjs --create.`,
        severity: 'error',
        target: id,
      });
    }
  };
  for (const scene of plan.scenes ?? []) {
    for (const visual of scene.visuals ?? []) {
      for (const item of visual.items ?? []) {
        if (item.assetId) checkRef(scene.id, item.id, item.assetId, item.label, true);
        else if (item.objectKind) checkRef(scene.id, item.id, item.objectKind, item.label, false);
      }
      for (const act of visual.interactions ?? []) {
        if (act.toAssetId) checkRef(scene.id, act.from, act.toAssetId, act.label, true);
        else if (act.toObjectKind) checkRef(scene.id, act.from, act.toObjectKind, act.label, false);
      }
      for (const node of flattenPrimitives(visual.stage?.nodes)) {
        if (node.kind === 'asset' || node.assetId) {
          checkRef(scene.id, node.id, node.assetId ?? node.objectKind, node.text ?? node.id, true);
        } else if (node.kind === 'object' && node.objectKind) {
          checkRef(scene.id, node.id, node.objectKind, node.text ?? node.id, false);
        }
      }
    }
  }
  return issues;
}

export function auditStory(plan, options = {}) {
  const issues = [];
  const metrics = [];
  const add = (scene, code, message, severity = 'error', target) =>
    issues.push({scene, code, message, severity, target});
  const facts = plan.facts ?? [];
  const factIds = new Set();
  for (const fact of facts) {
    if (!fact.id || factIds.has(fact.id) || !Number.isFinite(fact.value) || !fact.source?.trim() || !fact.label?.trim())
      add(null, 'FACT_PROVENANCE', 'Facts need a unique id, finite value, label and source.');
    if (!['measurement', 'correlation', 'causal', 'hypothesis', 'synthetic'].includes(fact.kind))
      add(null, 'FACT_KIND', 'Declare the status of fact ' + fact.id);
    if (fact.decimals !== undefined && (!Number.isInteger(fact.decimals) || fact.decimals < 0 || fact.decimals > 8))
      add(null, 'FACT_PRECISION', 'Invalid precision ' + fact.id);
    factIds.add(fact.id);
  }
  if ((plan.schemaVersion ?? 1) < 2)
    return {
      status: 'legacy',
      issues: [{severity: 'warning', code: 'LEGACY_PLAN', message: 'Legacy plan: new generations use schemaVersion 2.'}],
      metrics,
    };

  for (const scene of plan.scenes ?? []) {
    const direction = scene.director;
    const narration = scene.narration?.text ?? '';
    if (
      !direction?.coreMeaning?.trim() ||
      !direction.visualIntent?.trim() ||
      !direction.rationale?.trim() ||
      !direction.beats?.length
    )
      add(scene.id, 'VISUAL_DIRECTION', 'Declare meaning, visual intent, rationale and audio-led beats.');
    if (!narration.trim())
      add(
        scene.id,
        'NARRATION_METADATA',
        'Keep scene narration separately in narration.text; it is never rendered automatically.',
      );
    const primitives = scene.visuals.flatMap(v => flattenPrimitives(v.stage?.nodes));
    if (scene === plan.scenes[0] && scene.narration?.kind === 'approved') {
      const deadline = Math.min(1, scene.duration / 2);
      const early = element => Number.isFinite(element.at) && element.at <= deadline &&
        (element.end ?? scene.duration) >= Math.min(scene.duration, element.at + .35);
      const illustrated = nodes => (nodes ?? []).some(node =>
        early(node) && (((node.kind === 'image' && node.src?.trim()) || (['object','asset'].includes(node.kind) && (node.assetId?.trim() || node.objectKind?.trim()))) || illustrated(node.children)));
      const hasIllustration = scene.visuals.some(visual => early(visual) && (
        (visual.type === 'artwork' && visual.src?.trim()) ||
        illustrated(visual.stage?.nodes)
          || (['scene-story','interaction','simulation'].includes(visual.type) &&
              visual.items.some(item => early(item) && (item.assetId?.trim() || item.objectKind?.trim())))
      ));
      if (!scene.title?.trim() || scene.showTitle === false || scene.titleStyle === 'none')
        add(scene.id,'OPENING_TITLE','Use a centered opening title above the lead illustration.');
      if (!hasIllustration)
        add(scene.id,'OPENING_ILLUSTRATION','Show a lead illustration in the first second. Use a local drawing/image or an authored illustration stage with a concrete subject.');
    }
    if (narration.split(/\s+/).length > 25 && scene.duration > 6 && (direction?.beats?.length ?? 0) < 2)
      add(
        scene.id,
        'VISUAL_DIRECTION_QUALITY',
        'A long explanation needs distinct audio-led explanatory states, not a single reveal.',
      );
    for (const fakeIssue of auditAntiFakeMotion(scene)) {
      issues.push(fakeIssue);
    }
    if (scene.duration > 6 && scene.visuals.every(v => v.type === 'artwork') && scene.visuals.some(v => v.camera?.length))
      add(
        scene.id,
        'CAMERA_IS_NOT_EXPLANATION',
        'Camera movement over a still image needs semantic visual review; it does not prove explanatory progression.',
        'warning',
      );
    const objects = new Set([
      ...primitives.map(n => n.id),
      ...scene.visuals.map(v => v.id),
      ...scene.visuals.flatMap(v => (v.summary ? [v.id + '-summary'] : [])),
      ...scene.visuals.flatMap(v => (v.items ?? []).map(i => i.id)),
      ...scene.visuals.flatMap(v => (v.rows ?? []).map(r => r.id)),
    ]);
    for (const beat of direction?.beats ?? []) {
      if (
        !Number.isFinite(beat.at) ||
        beat.at < 0 ||
        beat.at >= scene.duration ||
        !beat.why?.trim() ||
        !beat.reveal?.length
      )
        add(scene.id, 'VISUAL_BEAT', 'Every beat needs a valid cue, reveal targets and explanatory purpose.');
      for (const target of beat.reveal ?? [])
        if (!objects.has(target)) add(scene.id, 'UNKNOWN_BEAT_TARGET', 'Unknown object ' + target);
    }
    const exempt = target =>
      direction?.textExceptions?.some(
        e => e.target === target && e.reason?.trim() && ['formula', 'quotation', 'terminology'].includes(e.kind),
      );
    const texts = [
      ...(scene.title ? [{id: 'title', text: scene.title}] : []),
      ...(scene.theory ?? []).map(b => ({id: b.id, text: b.text})),
      ...primitives.filter(n => n.text).map(n => ({id: n.id, text: n.text})),
    ];
    for (const block of texts) {
      if (isDefaultEvidenceLabel(block.text))
        add(scene.id, 'DEFAULT_EVIDENCE_OVERLAY', 'Do not insert the legacy provenance footer.', 'error', block.id);
      if (!exempt(block.id) && duplicatesNarration(block.text, narration))
        add(
          scene.id,
          'NARRATION_AS_VISUAL',
          'Replace copied narration with an explanatory visual or declare a precise formula/quotation exception.',
          'error',
          block.id,
        );
      else if (!exempt(block.id) && String(block.text ?? '').length > 160)
        add(scene.id, 'TEXT_DENSITY', 'Review this text for a visual-first alternative; no automatic truncation.', 'warning', block.id);
    }
    for (const node of primitives.filter(n => n.text && !n.factRef)) {
      const numbers = [...node.text.matchAll(/[-+]?\d+(?:[.,]\d+)|[-+]?\d+\s*%/g)].map(m =>
        Number(m[0].replace('%', '').replace(',', '.').trim()),
      );
      if (!exempt(node.id) && numbers.some(value => !facts.some(f => Math.abs(f.value - value) < 1e-9)))
        add(
          scene.id,
          'UNSOURCED_NUMERIC_LABEL',
          'Statistical labels must use a source fact or a justified mathematical/axis annotation.',
          'error',
          node.id,
        );
    }
    const visualGraphic = scene.visuals.some(
      v =>
        v.type === 'custom' ||
        v.type !== 'composition' ||
        flattenPrimitives(v.stage?.nodes).some(n => !['text', 'label', 'group', 'container', 'mask'].includes(n.kind)),
    );
    if (
      !visualGraphic &&
      !(direction?.textOnly?.reason?.trim() && ['opening', 'question', 'emphasis', 'breath'].includes(direction.textOnly.purpose))
    )
      add(
        scene.id,
        'TEXT_ONLY_SCENE',
        'Explanation needs a meaningful graphic. Intentional typographic scenes need a purpose and rationale.',
      );
    for (const visual of scene.visuals) {
      if (
        visual.type === 'custom' &&
        (!visual.renderer?.trim() || !visual.description?.trim() || !Number.isFinite(visual.preferredHeight))
      )
        add(scene.id, 'CUSTOM_CONTRACT', 'Custom visuals need a renderer key, description and measured stage height.');
      if (!['composition', 'custom', 'artwork'].includes(visual.type)) {
        for (const item of visual.items ?? [])
          if (item.value !== undefined) {
            if (!factIds.has(item.factRef)) add(scene.id, 'UNBOUND_DATA', 'Quantitative item ' + item.id + ' needs factRef.');
            else if (factValue(facts, item.factRef) !== item.value)
              add(scene.id, 'DATA_MISMATCH', 'Item ' + item.id + ' differs from its source fact.');
            for (const frame of item.keyframes ?? [])
              if (
                frame.value !== undefined &&
                (!factIds.has(frame.factRef) || factValue(facts, frame.factRef) !== frame.value)
              )
                add(scene.id, 'DATA_MISMATCH', 'Numeric keyframes require matching source facts.');
          }
      }
      for (const row of visual.rows ?? [])
        for (const cell of row.cells ?? [])
          if (cell.value !== undefined && (!factIds.has(cell.factRef) || factValue(facts, cell.factRef) !== cell.value))
            add(scene.id, 'DATA_MISMATCH', 'Numeric table cells require matching source facts.');
      if (
        visual.summary?.value !== undefined &&
        (!factIds.has(visual.summary.factRef) || factValue(facts, visual.summary.factRef) !== visual.summary.value)
      )
        add(scene.id, 'DATA_MISMATCH', 'Numeric visual summary requires a matching source fact.');
    }
    for (const node of primitives) {
      for (const ref of [
        node.factRef,
        node.binding?.factRef,
        ...(node.tracks ?? []).flatMap(t => (typeof t.to === 'object' ? [t.to.factRef] : [])),
      ].filter(Boolean))
        if (!factIds.has(ref)) add(scene.id, 'FACT_REFERENCE', 'Unknown fact ' + ref, 'error', node.id);
      if (node.relation === 'causal' && node.factRef && facts.find(f => f.id === node.factRef)?.kind !== 'causal')
        add(scene.id, 'FALSE_CAUSALITY', 'Correlation/hypothesis does not establish causation.', 'error', node.id);
      if (node.kind === 'marker' && !node.factRef)
        add(scene.id, 'UNBOUND_DATA', 'Data markers require a source fact.', 'error', node.id);
      for (const track of node.tracks ?? [])
        if (track.property === 'value' && typeof track.to === 'number' && track.to !== 0)
          add(scene.id, 'UNBOUND_DATA', 'Numeric data transitions use factRef targets, not invented values.', 'error', node.id);
    }
    const hasExampleOrTransform = Boolean(
      (direction?.exampleFirst?.situation?.trim() && direction?.exampleFirst?.transformation?.trim()) ||
        Boolean(direction?.storyboard?.visualConcept?.trim()) ||
        scene.visuals.length >= 2 ||
        scene.visuals.some(
          v =>
            ['composition', 'scene-story', 'interaction', 'simulation', 'custom', 'grouping', 'artwork'].includes(v.type) ||
            (v.interactions?.length ?? 0) > 0 ||
            (v.scan?.length ?? 0) > 0 ||
            (v.tableSteps?.length ?? 0) > 0 ||
            Boolean(v.summary) ||
            Boolean(v.carryFrom) ||
            (v.items ?? []).some(i =>
              (i.keyframes ?? []).some(k => k.group !== undefined || k.value !== undefined || k.highlight !== undefined),
            ),
        ),
    );
    metrics.push({
      scene: scene.id,
      expression: direction?.visualIntent,
      exampleFirst: Boolean(direction?.exampleFirst || direction?.storyboard),
      hasExampleOrTransform,
      hasCarry: scene.visuals.some(v => Boolean(v.carryFrom)),
      transitionKind: scene.transition?.kind ?? null,
      visualTypes: [...new Set(scene.visuals.map(v => v.type))],
      primitiveKinds: [...new Set(primitives.map(n => n.kind))],
      customRenderers: scene.visuals.filter(v => v.type === 'custom').map(v => v.renderer),
      visibleTextCharacters: texts.reduce((sum, t) => sum + (t.text?.length ?? 0), 0),
      narrationCharacters: narration.length,
    });
  }
  const bodyScenes = (plan.scenes ?? []).slice(1);
  if (bodyScenes.length >= 3) {
    const richCount = metrics.slice(1).filter(m => m.hasExampleOrTransform).length;
    if (richCount < Math.ceil(bodyScenes.length * 0.6)) {
      add(
        null,
        'SLIDESHOW_PATTERN',
        'Avoid bare Title -> Table/Chart slideshows. Use concrete object stories, visual examples, scan/filter transformations, summary cards, or multi-stage progression.',
      );
    }
    const carryCount =
      metrics.filter(m => m.hasCarry || Boolean(m.transitionKind)).length +
      (plan.scenes ?? []).filter(s => s.visuals.length >= 2).length;
    if (carryCount < 1) {
      add(
        null,
        'MISSING_SCENE_CONTINUITY',
        'Include at least one carryFrom transition, declared scene transition, or multi-stage visual transformation across the video.',
      );
    }
    const allTypes = new Set(metrics.flatMap(m => m.visualTypes));
    if (plan.scenes.length >= 4 && allTypes.size < 2) {
      add(
        null,
        'MONOTONOUS_VISUAL_TYPES',
        'Combine at least two different visual approaches across a multi-scene video rather than repeating a single chart/table type.',
      );
    }
  }
  if (plan.publication?.audience === 'public' && facts.some(f => f.kind === 'synthetic' || f.synthetic)) {
    const context = plan.publication.syntheticContext;
    if (!context?.text?.trim() || !['narration', 'scene', 'description'].includes(context.channel))
      add(
        null,
        'PUBLIC_SYNTHETIC_CONTEXT',
        'Public synthetic data needs explicit contextual provenance, not a default watermark.',
      );
    else if (
      context.channel === 'narration' &&
      !plan.scenes.some(s => normalize(s.narration?.text).includes(normalize(context.text)))
    )
      add(null, 'PUBLIC_SYNTHETIC_CONTEXT', 'The declared spoken context is missing from narration.');
    else if (
      context.channel === 'scene' &&
      !plan.scenes.some(s =>
        [
          s.title,
          ...(s.theory ?? []).map(b => b.text),
          ...s.visuals.flatMap(v => flattenPrimitives(v.stage?.nodes).map(n => n.text ?? '')),
        ].some(t => normalize(t).includes(normalize(context.text))),
      )
    )
      add(null, 'PUBLIC_SYNTHETIC_CONTEXT', 'The declared scene context is not in visual content.');
  }
  return {
    semanticReviewRequired: true,
    status: issues.some(i => i.severity === 'error') ? 'failed' : 'passed',
    issues: [
      ...issues,
      ...(options.registryAssets ? auditAssetCoverage(plan, options.registryAssets) : []),
    ].filter((item, idx, arr) => idx === arr.findIndex(o => JSON.stringify(o) === JSON.stringify(item))),
    metrics,
  };
}

export function assertVisualStory(plan, options = {}) {
  const report = auditStory(plan, options);
  if (report.issues.some(i => i.severity === 'error'))
    throw Error('VISUAL_STORY_AUDIT ' + JSON.stringify(report.issues.filter(i => i.severity === 'error')));
  return {...report, status: 'passed'};
}

