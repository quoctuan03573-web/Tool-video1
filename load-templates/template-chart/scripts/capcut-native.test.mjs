import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planNativeTargets} from './capcut-native-prepare.mjs';
import {compileFilterReflow} from '../src/motion/filter-reflow.mjs';
import {sceneFor} from './filter-reflow-fixtures.mjs';
const plan=(count=6,remove=['r2','r5'])=>{const s=sceneFor(count,remove);s.behaviors[0].inspect=false;return {width:1080,height:1920,fps:30,scenes:[compileFilterReflow(s)]};};
test('basic filter uses native survivors and retains removal/highlight in clip',()=>{const d=planNativeTargets(plan(),'HYBRID');assert.equal(d.targets.length,4);assert.equal(d.decisions.filter(x=>x.mode==='INTERMEDIATE').length,2);});
test('20-row pages retain stable object IDs and bounded layer allocation',()=>{const d=planNativeTargets(plan(20,['r1','r7','r12','r20']),'HYBRID');assert.equal(d.targets.length,16);assert.equal(new Set(d.targets.map(t=>t.visualId+'/'+t.rowId)).size,16);});
test('native preferred reserves text budget conservatively without changing style',()=>{const d=planNativeTargets(plan(),'NATIVE_PREFERRED',6);assert.equal(d.targets.length,2);assert.equal(d.reservedLayers,6);assert.ok(d.decisions.some(x=>x.reason==='NATIVE_LAYER_BUDGET'));});
test('original SVG/custom object remains independent of native table decision',()=>{const p=plan();const custom={id:'signal',type:'custom',renderer:'SignalLens',at:0,items:[]};p.scenes[0].visuals.push(custom);const before=JSON.stringify(p);planNativeTargets(p,'HYBRID');assert.equal(JSON.stringify(p),before);});
test('unsupported scan, numeric motion and cameras fallback on affected objects',()=>{
  let p=plan();p.scenes[0].visuals[0].scan=[{at:1,row:'r1'}];assert.equal(planNativeTargets(p,'HYBRID').targets.length,0);
  p=plan();p.scenes[0].visuals[0].rows[0].cells[0].value=.84;const d=planNativeTargets(p,'HYBRID');assert.equal(d.targets.length,3);assert.ok(d.decisions.some(x=>x.reason==='NUMERIC_ANIMATION_RETAINED_IN_CLIP'));
});
test('late columns and animated cell colors cannot freeze incomplete row content',()=>{
  const delayed=plan();delayed.scenes[0].visuals[0].columns[0].at=5;assert.equal(planNativeTargets(delayed,'HYBRID').targets.length,0);
  const animated=plan();animated.scenes[0].visuals[0].rows[0].cells[0].keyframes=[{at:4,highlight:1}];const d=planNativeTargets(animated,'HYBRID');assert.equal(d.targets.length,3);assert.ok(d.decisions.some(x=>x.reason==='CELL_ANIMATION_RETAINED_IN_CLIP'));
});
test('AUTO is gated until visual capability verified; LEGACY stays unmodified',()=>{assert.equal(planNativeTargets(plan(),'AUTO').targets.length,0);assert.equal(planNativeTargets(plan(),'LEGACY').targets.length,0);});
test('scene offset and fps do not change source narration or target handoff clock',()=>{const p=plan();p.scenes[0].start=120;p.fps=60;const d=planNativeTargets(p,'HYBRID');assert.equal(d.targets[0].handoffFrame,180);assert.equal(p.scenes[0].start,120);});
test('unverified canvas, invalid modes and unsafe IDs cannot silently produce native layers',()=>{const p=plan();p.width=1920;assert.equal(planNativeTargets(p,'HYBRID').targets.length,0);assert.throws(()=>planNativeTargets(plan(),'BAD'));assert.throws(()=>planNativeTargets(plan(),'HYBRID',200));});
