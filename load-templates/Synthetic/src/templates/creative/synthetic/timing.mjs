import {compilePersistentWorkspace} from '../../../motion/continuous-quality.mjs';
import {compileMotionBehaviors} from '../../../motion/behaviors.mjs';
import {assertVisualStory} from './director.mjs';
import {validatePrimitives} from './primitiveValidation.mjs';

const visualKinds = new Set([
  'composition',
  'scene-story',
  'interaction',
  'simulation',
  'custom',
  'bars',
  'line',
  'donut',
  'model',
  'table',
  'grouping',
  'process',
  'number',
  'illustration',
  'artwork',
]);
const transitionKinds = new Set([
  'shared-element',
  'camera-pan',
  'camera-zoom',
  'continuous-canvas',
  'paper-slide',
  'page-turn',
  'page-roll',
  'page-peel',
  'mask-reveal',
  'iris-reveal',
  'object-morph',
  'chart-to-object',
  'object-to-chart',
  'table-to-kpi',
  'layered-dissolve',
  'directional-wipe',
]);
const interactionKinds = new Set([
  'pick-up',
  'drop',
  'move-into',
  'move-out',
  'attach',
  'detach',
  'group',
  'ungroup',
  'split',
  'merge',
  'transform-into',
  'open',
  'close',
  'expand',
  'collapse',
  'reveal-content',
  'follow-path',
  'connect-flow',
  'reorder',
  'filter',
  'highlight',
  'scan-detect',
  'weigh-compare',
  'split-classify',
  'grow-scale',
  'pulse-highlight',
]);
const numericState = ['value', 'x', 'y', 'opacity', 'scale', 'rotate', 'highlight', 'rank'];

export function progress(time, at = 0, duration = 0.38) {
  if (duration <= 0) return time >= at ? 1 : 0;
  return Math.max(0, Math.min(1, (time - at) / duration));
}

export function stateAt(item, time) {
  const entrance = progress(time, item.at, item.duration ?? 0.36);
  const initialRank = item.rank ?? 0;
  const state = {value: 0, x: 0, y: 0, opacity: 1, scale: 1, rotate: 0, highlight: 0, rank: initialRank};
  const frames = item.keyframes ?? [];
  for (const property of numericState) {
    const initial = property === 'value' ? (item.fromValue ?? 0) : (item[property] ?? state[property]);
    const track = [];
    if (property === 'value')
      track.push({
        at: item.at,
        duration: item.duration ?? 0.42,
        target: item.value ?? 0,
        ease: item.ease ?? 'smooth',
      });
    for (const frame of frames) {
      if (frame[property] !== undefined)
        track.push({
          at: frame.at,
          duration: frame.duration ?? (property === 'highlight' ? 0.28 : 0.42),
          target: frame[property],
          ease: frame.ease ?? item.ease ?? 'smooth',
        });
    }
    let value = initial;
    for (let index = 0; index < track.length; index++) {
      const step = track[index];
      if (time < step.at) break;
      const until = Math.min(time, track[index + 1]?.at ?? time);
      const p = progress(until, step.at, step.duration);
      value += (step.target - value) * (step.ease === 'linear' ? p : p * p * (3 - 2 * p));
    }
    state[property] = value;
  }
  let group = item.group;
  let previousGroup = group;
  let groupProgress = 1;
  for (const frame of frames) {
    if (frame.at > time) break;
    if (frame.group !== undefined) {
      previousGroup = group;
      group = frame.group;
      groupProgress = progress(time, frame.at, frame.duration ?? 0.45);
    }
  }
  const visible = time >= item.at && (item.end === undefined || time < item.end);
  return {
    ...state,
    opacity: visible ? state.opacity * (entrance * entrance * (3 - 2 * entrance)) : 0,
    visible,
    progress: entrance,
    group,
    previousGroup,
    groupProgress,
  };
}

function normalWord(word) {
  return word.normalize('NFC').toLocaleLowerCase('vi').replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, '');
}

function wordTimeline(timeline) {
  if (Array.isArray(timeline?.words) && timeline.words.length) {
    let previousStart = -Infinity;
    for (const word of timeline.words) {
      if (
        typeof word.word !== 'string' ||
        !word.word.trim() ||
        !Number.isFinite(word.start) ||
        !Number.isFinite(word.end) ||
        word.start < 0 ||
        word.start < previousStart ||
        word.end < word.start
      ) {
        throw Error('Word timing requires nonempty text and finite ordered timestamps.');
      }
      previousStart = word.start;
    }
    return {words: timeline.words, approximate: false};
  }
  const words = [];
  for (const segment of timeline?.segments ?? []) {
    if (!Number.isFinite(segment.start) || !Number.isFinite(segment.end) || segment.end <= segment.start) {
      throw Error('Sentence timing requires finite increasing start/end values.');
    }
    const tokens = String(segment.text ?? '').trim().split(/\s+/).filter(Boolean);
    const width = (segment.end - segment.start) / tokens.length;
    tokens.forEach((word, index) =>
      words.push({word, start: segment.start + index * width, end: segment.start + (index + 1) * width}),
    );
  }
  return {words, approximate: true};
}

function phraseCue(cue, words) {
  if (typeof cue.phrase !== 'string' || !cue.phrase.trim()) throw Error('A phrase cue needs nonempty phrase text.');
  const tokens = cue.phrase.trim().split(/\s+/).map(normalWord);
  const hits = [];
  for (let index = 0; index <= words.length - tokens.length; index++) {
    if (tokens.every((token, offset) => token === normalWord(words[index + offset].word))) hits.push(index);
  }
  if (!hits.length) throw Error(`Narration cue not found: ${cue.phrase}`);
  if (hits.length > 1 && cue.occurrence === undefined)
    throw Error(`Ambiguous narration cue: ${cue.phrase}. Set occurrence (1-based).`);
  const occurrence = cue.occurrence ?? 1;
  if (!Number.isInteger(occurrence) || occurrence < 1 || occurrence > hits.length)
    throw Error(`Invalid occurrence for narration cue: ${cue.phrase}`);
  if (cue.edge !== undefined && cue.edge !== 'start' && cue.edge !== 'end')
    throw Error(`Invalid cue edge: ${cue.edge}`);
  if (!Number.isFinite(cue.offset ?? 0)) throw Error('Cue offset must be finite.');
  const index = hits[occurrence - 1];
  const word = cue.edge === 'end' ? words[index + tokens.length - 1] : words[index];
  return word[cue.edge ?? 'start'] + (cue.offset ?? 0);
}

function resolveFields(value, words, origin) {
  if (Array.isArray(value)) return value.map(entry => resolveFields(entry, words, origin));
  if (!value || typeof value !== 'object') return value;
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (
      ['at', 'end', 'start', 'labelAt', 'titleAt', 'thresholdAt', 'axesAt','inspectAt','highlightAt','removeAt','reflowAt','completeAt', 'morphAt'].includes(key) &&
      child &&
      typeof child === 'object' &&
      'phrase' in child
    ) {
      result[key] = phraseCue(child, words) - origin;
    } else result[key] = resolveFields(child, words, origin);
  }
  return result;
}

export function resolvePlan(plan, timeline = {}) {
  if(plan.orchestrationMode==='continuous-canvas'){compilePersistentWorkspace(plan);return structuredClone(plan);}
  if (!plan || !Array.isArray(plan.scenes)) throw Error('Expected a visual plan with scenes.');
  const {words, approximate} = wordTimeline(timeline);
  const result = {
    ...plan,
    scenes: plan.scenes.map(scene => {
      const start = typeof scene.start === 'object' ? phraseCue(scene.start, words) : scene.start;
      const local = resolveFields({...scene, start}, words, start);
      for (const beat of local.director?.beats ?? []) {
        if (!beat.focus) continue;
        const visual = local.visuals.find(entry => entry.id === beat.focus.visual);
        if (!visual) throw Error('RHYTHM_FOCUS: unknown visual ' + beat.focus.visual);
        visual.focus = [
          ...(visual.focus ?? []),
          {
            at: beat.at,
            duration: beat.focus.duration,
            targets: beat.focus.targets,
          },
        ].sort((a, b) => a.at - b.at);
      }
      local.start = start;
      return compileMotionBehaviors(local,plan.facts??[]);
    }),
  };
  const hasCue = JSON.stringify(plan).includes('"phrase"');
  result.timingEvidence = {
    precision: hasCue ? (approximate ? 'segment' : 'word') : 'manual',
    warnings:
      hasCue && approximate
        ? ['Phrase timing was estimated proportionally within sentences; manually review every cue.']
        : [],
  };
  validatePlan(result);
  return result;
}

function finite(value, path, minimum = -Infinity, maximum = Infinity) {
  if (!Number.isFinite(value) || value < minimum || value > maximum)
    throw Error(`${path} must be finite and between ${minimum} and ${maximum}.`);
}

function unique(objects, path) {
  const ids = new Set();
  for (const item of objects) {
    if (typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id))
      throw Error(`${path} needs unique nonempty ids.`);
    ids.add(item.id);
  }
  return ids;
}

function timed(item, duration, path) {
  finite(item.at, `${path}.at`, 0, duration);
  if (item.duration !== undefined) finite(item.duration, `${path}.duration`, 0, duration - item.at);
  if (item.end !== undefined) finite(item.end, `${path}.end`, item.at, duration);
  let previous = item.at;
  for (const [index, frame] of (item.keyframes ?? []).entries()) {
    timed({...frame, keyframes: []}, duration, `${path}.keyframes[${index}]`);
    if (frame.at < previous) throw Error(`${path} keyframes must be ordered.`);
    previous = frame.at;
    for (const property of numericState) {
      if (frame[property] !== undefined) finite(frame[property], `${path}.keyframes[${index}].${property}`);
    }
    if (frame.opacity !== undefined) finite(frame.opacity, `${path}.keyframes[${index}].opacity`, 0, 1);
    if (frame.highlight !== undefined) finite(frame.highlight, `${path}.keyframes[${index}].highlight`, 0, 1);
    if (frame.scale !== undefined) finite(frame.scale, `${path}.keyframes[${index}].scale`, 0.05, 4);
  }
  if (item.value !== undefined) finite(item.value, `${path}.value`);
  if (item.fromValue !== undefined) finite(item.fromValue, `${path}.fromValue`);
  for (const property of ['x', 'y']) if (item[property] !== undefined) finite(item[property], `${path}.${property}`);
  if (item.decimals !== undefined && (!Number.isInteger(item.decimals) || item.decimals < 0 || item.decimals > 6))
    throw Error(`${path}.decimals must be an integer from 0 to 6.`);
}

export function validatePlan(plan) {
  if(plan.orchestrationMode==='continuous-canvas'){compilePersistentWorkspace(plan);return true;}
  if (!['creative/synthetic', 'Synthetic', 'synthetic', 'creative/template-chart'].includes(plan.template))
    throw Error('Expected creative/synthetic or Synthetic.');
  finite(plan.fps, 'fps', 1, 120);
  if (!Number.isInteger(plan.fps)) throw Error('fps must be an integer.');
  finite(plan.width, 'width', 360, 4096);
  finite(plan.height, 'height', 640, 8192);
  if (Math.abs(plan.width / plan.height - 9 / 16) > 0.005) throw Error('Synthetic requires a 9:16 canvas.');
  if (!Array.isArray(plan.scenes) || !plan.scenes.length) throw Error('Expected nonempty scenes.');
  unique(plan.scenes, 'scenes');
  let previousEnd = 0;
  for (const [sceneIndex, scene] of plan.scenes.entries()) {
    const path = `scene ${scene.id}`;
    finite(scene.start, `${path}.start`, Math.max(0, previousEnd - 0.000001));
    finite(scene.duration, `${path}.duration`, 0.1, 600);
    if (Math.abs(scene.start - previousEnd) > 0.002)
      throw Error('Scenes must cover the timeline contiguously, starting at zero.');
    previousEnd = scene.start + scene.duration;
    if (!['illustrative', 'source', 'conceptual', 'synthetic'].includes(scene.evidence))
      throw Error(`${path} needs evidence=illustrative, source, conceptual or synthetic.`);
    if (scene.evidence === 'source' && (typeof scene.source !== 'string' || !scene.source.trim()))
      throw Error(`${path} source evidence needs a citation/provenance string.`);
    if (scene.title !== undefined && typeof scene.title !== 'string') throw Error(`${path} title must be a string.`);
    if (scene.titleAt !== undefined) finite(scene.titleAt, `${path}.titleAt`, 0, scene.duration);
    if (scene.transition) {
      if (!transitionKinds.has(scene.transition.kind))
        throw Error(`${path} has unknown transition kind: ${scene.transition.kind}`);
      if (scene.transition.duration !== undefined)
        finite(scene.transition.duration, `${path}.transition.duration`, 0.1, Math.min(2.0, scene.duration * 0.6));
    }
    if (!Array.isArray(scene.visuals) || (!(plan.schemaVersion >= 2 && scene.director?.textOnly) && !scene.visuals.length))
      throw Error(`${path} needs at least 1 visual.`);
    unique(scene.visuals, `${path}.visuals`);
    for (const visual of scene.visuals)
      for (const property of ['x', 'y', 'width', 'height']) {
        if (visual[property] !== undefined) finite(visual[property], `${path}.${visual.id}.${property}`);
      }

    for (const [visualIndex, visual] of scene.visuals.entries()) {
      const visualPath = `${path}.${visual.id}`;
      if (!visualKinds.has(visual.type)) throw Error(`Unknown visual type: ${visual.type}`);
      if (visual.carryFrom !== undefined) {
        const sameSceneSource = scene.visuals.slice(0, visualIndex).find(entry => entry.id === visual.carryFrom);
        const previous = plan.scenes[sceneIndex - 1];
        const prevSceneSource = previous?.visuals.find(entry => entry.id === visual.carryFrom);
        const source = sameSceneSource ?? prevSceneSource;
        if (!source) throw Error(`${visualPath} needs a valid carryFrom source in the previous or current scene.`);
        if (!sameSceneSource) {
          if (source.at >= previous.duration || (source.end !== undefined && source.end < previous.duration))
            throw Error(`${visualPath} carry source must remain visible at the previous scene end.`);
          if (visual.at !== 0) throw Error(`${visualPath} cross-scene carried visual must start at zero.`);
        }
        if (visual.carryDuration !== undefined)
          finite(visual.carryDuration, `${visualPath}.carryDuration`, Number.EPSILON, scene.duration);
      } else if (visual.carryDuration !== undefined) {
        throw Error(`${visualPath} carryDuration requires carryFrom.`);
      }
      timed(visual, scene.duration, visualPath);
      if (visual.summary) timed(visual.summary, scene.duration, `${visualPath}.summary`);
      if (visual.type === 'composition') validatePrimitives(visual.stage, scene.duration, visual.at);
      if (
        visual.type === 'custom' &&
        (!visual.renderer || !visual.description || !Number.isFinite(visual.preferredHeight) || visual.preferredHeight <= 0)
      )
        throw Error('CUSTOM_VISUAL_CONTRACT ' + visual.id);
      const rowIds = new Set((visual.rows ?? []).map(row => row.id));
      for (const step of visual.scan ?? []) {
        timed(step, scene.duration, visualPath + '.scan');
        if (visual.type !== 'table' || !rowIds.has(step.row)) throw Error('TABLE_SCAN: unknown row.');
      }
      let completedStep = visual.at;
      for (const step of visual.tableSteps ?? []) {
        timed(step, scene.duration, visualPath + '.tableSteps');
        if (
          visual.type !== 'table' ||
          step.at < completedStep ||
          !Array.isArray(step.rows) ||
          new Set(step.rows).size !== step.rows.length ||
          step.rows.some(id => !rowIds.has(id))
        )
          throw Error('TABLE_STEP: expected ordered, non-overlapping steps and known row IDs.');
        completedStep = step.at + (step.duration ?? 0.45);
        if (completedStep > scene.duration + 0.001) throw Error('TABLE_STEP: animation exceeds scene duration.');
      }
      for (const act of visual.interactions ?? []) {
        timed(act, scene.duration, visualPath + '.interactions');
        if (!interactionKinds.has(act.kind)) throw Error(`INTERACTION_KIND: unknown interaction ${act.kind}`);
      }
      for (const step of [...(visual.focus ?? []), ...(visual.zoomFocus ?? []), ...(visual.camera ?? []), ...(visual.actions ?? [])])
        timed(step, scene.duration, visualPath + '.motion');
      for (const property of ['axesAt','inspectAt','highlightAt','removeAt','reflowAt','completeAt', 'thresholdAt'])
        if (visual[property] !== undefined) finite(visual[property], visualPath + '.' + property, visual.at, scene.duration);
      if (
        visual.type === 'artwork' &&
        (typeof visual.src !== 'string' ||
          !visual.src.trim() ||
          /^(?:[a-z]+:|[/\\])/i.test(visual.src) ||
          visual.src.split(/[/\\]/).includes('..'))
      ) {
        throw Error(visualPath + ' artwork needs a local public-relative image path.');
      }
      if (!Array.isArray(visual.items)) {
        if (['table', 'composition', 'custom', 'artwork'].includes(visual.type)) visual.items = [];
        else throw Error(`${visualPath}.items must be an array.`);
      }
      const itemIds = unique(visual.items, `${visualPath}.items`);
      const groupIds = unique(visual.groups ?? [], `${visualPath}.groups`);
      for (const group of visual.groups ?? []) timed(group, scene.duration, `${visualPath}.group.${group.id}`);
      for (const item of visual.items) {
        timed(item, scene.duration, `${visualPath}.${item.id}`);
        if (item.at < visual.at) throw Error(`${visualPath}.${item.id} appears before its visual.`);
        if (item.group && !groupIds.has(item.group)) throw Error(`${visualPath}.${item.id} references unknown group.`);
        for (const frame of item.keyframes ?? []) {
          if (frame.group && !groupIds.has(frame.group))
            throw Error(`${visualPath}.${item.id} keyframe references unknown group.`);
        }
      }
      if (visual.type === 'table') {
        const columnIds = unique(visual.columns ?? [], `${visualPath}.columns`);
        unique(visual.rows ?? [], `${visualPath}.rows`);
        for (const column of visual.columns ?? []) timed(column, scene.duration, `${visualPath}.column.${column.id}`);
        for (const step of visual.columnSteps ?? []) {
          timed(step, scene.duration, visualPath + '.columnSteps');
          if (!Array.isArray(step.columns) || step.columns.some(id => !columnIds.has(id))) {
            throw Error('COLUMN_STEP: expected known column IDs.');
          }
        }
        for (const row of visual.rows ?? []) {
          timed(row, scene.duration, `${visualPath}.row.${row.id}`);
          for (const cell of row.cells ?? []) {
            if (!columnIds.has(cell.column))
              throw Error(`${visualPath}.row.${row.id} references unknown column ${cell.column}.`);
            timed(cell, scene.duration, `${visualPath}.row.${row.id}.${cell.column}`);
          }
        }
      }
      if (visual.type === 'model' || visual.type === 'process' || visual.type === 'illustration') {
        unique(visual.edges ?? [], `${visualPath}.edges`);
        for (const edge of visual.edges ?? []) {
          if (!itemIds.has(edge.from) || !itemIds.has(edge.to))
            throw Error(`${visualPath}.edge.${edge.id} references unknown node.`);
          timed(edge, scene.duration, `${visualPath}.edge.${edge.id}`);
          const from = visual.items.find(item => item.id === edge.from);
          const to = visual.items.find(item => item.id === edge.to);
          if (edge.at < Math.max(from.at, to.at)) throw Error(`${visualPath} edge appears before its nodes.`);
          if (edge.labelAt !== undefined) finite(edge.labelAt, `${visualPath}.edge.${edge.id}.labelAt`, edge.at, scene.duration);
        }
      }
    }
    for (const block of scene.theory ?? []) {
      if (typeof block.id !== 'string' || !block.id.trim() || typeof block.text !== 'string' || !block.text.trim()) {
        throw Error(`${path}.theory needs id and text.`);
      }
      finite(block.at, `${path}.theory.${block.id}.at`, 0, scene.duration);
      finite(block.end, `${path}.theory.${block.id}.end`, block.at + 0.2, scene.duration);
    }
  }
  assertVisualStory(plan);
  return true;
}

