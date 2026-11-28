import assert from 'node:assert/strict';
import test from 'node:test';
import {progress, stateAt, resolvePlan, validatePlan} from '../src/templates/creative/template-chart/timing.mjs';

const plan = () => ({
  template: 'creative/template-chart', fps: 30, width: 1080, height: 1920,
  scenes: [{id: 'one', start: 0, duration: 10, title: 'Minh họa', evidence: 'illustrative',
    visuals: [{id: 'count', type: 'number', at: 0, items: [{id: 'value', label: 'Phiếu', at: 1, value: 500}]}],
    theory: [{id: 'idea', text: 'Lọc phiếu', at: 1, end: 3}]}],
});

test('count down keeps its earlier state under reverse seeking', () => {
  const item = {at: 1, duration: 1, value: 500, keyframes: [{at: 3, duration: 2, value: 150}]};
  assert.equal(stateAt(item, 0).visible, false);
  assert.equal(stateAt(item, 1).value, 0);
  assert.equal(stateAt(item, 2).value, 500);
  assert.equal(stateAt(item, 4).value, 325);
  assert.equal(stateAt(item, 5).value, 150);
  assert.equal(stateAt(item, 2).value, 500);
  assert.equal(stateAt({...item, end: 6}, 6).visible, false);
});

test('superseding a numeric keyframe starts from the prior evaluated value', () => {
  const item = {at: 0, duration: 0, value: 0,
    keyframes: [{at: 1, duration: 4, value: 100}, {at: 3, duration: 2, value: 200}]};
  assert.equal(stateAt(item, 3).value, 50);
  assert.equal(stateAt(item, 4).value, 125);
  assert.equal(stateAt(item, 5).value, 200);
});

test('grouping exposes prior and next group with deterministic movement progress', () => {
  const item = {at: 0, group: 'a', keyframes: [{at: 3, duration: 2, group: 'b'}]};
  assert.equal(stateAt(item, 2).group, 'a');
  assert.equal(stateAt(item, 4).group, 'b');
  assert.equal(stateAt(item, 4).previousGroup, 'a');
  assert.equal(stateAt(item, 4).groupProgress, 0.5);
  assert.equal(stateAt(item, 2).groupProgress, 1);
});

test('word cue resolves exact phrase and end anchor', () => {
  const input = plan();
  input.scenes[0].visuals[0].items[0].at = {phrase: 'Năm trăm', edge: 'end', offset: 0.1};
  const timeline = {words: [{word: 'Năm', start: 2, end: 2.3}, {word: 'trăm,', start: 2.4, end: 2.8}]};
  const resolved = resolvePlan(input, timeline);
  assert.equal(resolved.scenes[0].visuals[0].items[0].at, 2.9);
  assert.equal(resolved.timingEvidence.precision, 'word');
  assert.equal(typeof input.scenes[0].visuals[0].items[0].at, 'object');
});

test('repeated narration cue requires an occurrence index', () => {
  const input = plan();
  input.scenes[0].visuals[0].items[0].at = {phrase: 'phiếu'};
  const timeline = {words: [{word: 'phiếu', start: 1, end: 1.4}, {word: 'phiếu', start: 4, end: 4.4}]};
  assert.throws(() => resolvePlan(input, timeline), /Ambiguous/);
  input.scenes[0].visuals[0].items[0].at.occurrence = 2;
  assert.equal(resolvePlan(input, timeline).scenes[0].visuals[0].items[0].at, 4);
});

test('segment fallback is labeled approximate and manual timing stays explicit', () => {
  const input = plan();
  input.scenes[0].visuals[0].items[0].at = {phrase: 'phiếu'};
  const resolved = resolvePlan(input, {segments: [{start: 1, end: 3, text: 'Thu phiếu'}]});
  assert.equal(resolved.scenes[0].visuals[0].items[0].at, 2);
  assert.equal(resolved.timingEvidence.precision, 'segment');
  assert.equal(resolved.timingEvidence.warnings.length, 1);
  assert.equal(resolvePlan(plan()).timingEvidence.precision, 'manual');
});

test('unknown or out-of-scene phrase cues fail instead of showing early text', () => {
  const input = plan();
  input.scenes[0].theory[0].at = {phrase: 'Thu phiếu'};
  assert.throws(() => resolvePlan(input, {words: [{word: 'Khác', start: 0, end: 1}]}), /not found/);
  input.scenes[0].theory[0].at = -1;
  assert.throws(() => validatePlan(input), /finite/);
});

test('diagram edges cannot arrive before nodes and dense visual counts reject', () => {
  const input = plan();
  input.scenes[0].visuals = [{id: 'model', type: 'model', at: 0,
    items: [{id: 'a', label: 'A', at: 0}, {id: 'b', label: 'B', at: 4}],
    edges: [{id: 'a-b', from: 'a', to: 'b', at: 2}]}];
  assert.throws(() => validatePlan(input), /before its nodes/);
  input.scenes[0].visuals[0].edges[0].at = 5;
  assert.equal(validatePlan(input), input);
  input.scenes[0].visuals[0].edges[0].to = 'missing';
  assert.throws(() => validatePlan(input), /unknown node/);
});

test('interpolation clamps at both ends including instantaneous changes', () => {
  assert.equal(progress(-1, 0, 1), 0);
  assert.equal(progress(2, 0, 1), 1);
  assert.equal(progress(-1, 0, 0), 0);
  assert.equal(progress(0, 0, 0), 1);
});


test('global phrase times become local timestamps in the second scene', () => {
  const input = plan();
  input.scenes.push({...structuredClone(input.scenes[0]), id: 'two', start: 10});
  input.scenes[1].theory[0] = {id: 'spoken', text: 'Giá trị', at: {phrase: 'Giá trị'}, end: {phrase: 'Giá trị', edge: 'end'}};
  const resolved = resolvePlan(input, {words: [{word: 'Giá', start: 12, end: 12.3}, {word: 'trị', start: 12.3, end: 12.9}]});
  assert.equal(resolved.scenes[1].start, 10);
  assert.equal(resolved.scenes[1].theory[0].at, 2);
  assert.ok(Math.abs(resolved.scenes[1].theory[0].end - 2.9) < 1e-9);
});

test('legacy rectangles are hints; the runtime engine owns safe boxes', () => {
  const input=plan(),first=input.scenes[0].visuals[0];
  Object.assign(first,{x:72,y:280,width:936,height:1200});
  assert.equal(validatePlan(input),input);
  input.scenes[0].visuals.push({...structuredClone(first),id:'second-panel'});
  assert.equal(validatePlan(input),input); // measured layout tests verify reflow, not these hints
  first.height=NaN;
  assert.throws(()=>validatePlan(input),/height.*finite/);
});

test('fromValue supports a direct count down and validates the initial value', () => {
  const item = {at: 1, duration: 2, fromValue: 500, value: 150};
  assert.equal(stateAt(item, 1).value, 500);
  assert.equal(stateAt(item, 2).value, 325);
  assert.equal(stateAt(item, 3).value, 150);
  assert.equal(stateAt(item, 2).value, 325);
  const input = plan();
  input.scenes[0].visuals[0].items[0].fromValue = Infinity;
  assert.throws(() => validatePlan(input), /fromValue/);
});

test('carry references require a compatible live visual in the adjacent scene', () => {
  const input = plan();
  const first = input.scenes[0];
  const second = {...structuredClone(first), id: 'two', start: 10};
  second.visuals[0].carryFrom = 'count';
  second.visuals[0].carryDuration = 1;
  input.scenes.push(second);
  assert.equal(validatePlan(input), input);
  first.visuals[0].end = 8;
  assert.throws(() => validatePlan(input), /remain visible/);
  delete first.visuals[0].end;
  second.visuals[0].at = 1;
  assert.throws(() => validatePlan(input), /start at zero/);
  second.visuals[0].at = 0;
  second.visuals[0].carryDuration = 0;
  assert.throws(() => validatePlan(input), /carryDuration/);
  second.visuals[0].carryDuration = 1;
  second.visuals[0].type = 'bars';
  assert.equal(validatePlan(input), input);
  second.visuals[0].type = 'number';
  second.visuals[0].carryFrom = 'missing';
  assert.throws(() => validatePlan(input), /valid carryFrom source/);
  first.visuals[0].carryFrom = 'count';
  assert.throws(() => validatePlan(input), /valid carryFrom source/);
});

test('incoming transitions are bounded and require a preceding scene',()=>{
 const input=plan();
 const second={...structuredClone(input.scenes[0]),id:'next',start:10,transition:{kind:'reveal',duration:.6}};
 input.scenes.push(second);
 assert.equal(validatePlan(input),input);
 second.transition.duration=2;
 assert.throws(()=>validatePlan(input),/CHART_TRANSITION/);
 second.transition.duration=.6;
 input.scenes[0].transition=second.transition;
 assert.throws(()=>validatePlan(input),/CHART_TRANSITION/);
});
