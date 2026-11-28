import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileFilterReflow,filterRowState} from '../src/motion/filter-reflow.mjs';
import {resolvePlan as chartResolve} from '../src/templates/creative/template-chart/timing.mjs';
import {resolvePlan as syntheticResolve} from '../src/templates/creative/synthetic/timing.mjs';
import {sceneFor} from './filter-reflow-fixtures.mjs';
test('1 basic: deterministic IDs, unchanged cells, exact final order and reverse seek',()=>{
  const s=sceneFor(),copy=structuredClone(s),a=compileFilterReflow(s),b=compileFilterReflow(s);assert.deepEqual(a,b);assert.deepEqual(s,copy);
  assert.deepEqual(a.motionBehaviors[0].finalIds,['r1','r3','r4','r6']);
  assert.equal(filterRowState(a.visuals[0],7,'r6').rank,3);assert.equal(filterRowState(a.visuals[0],7,'r2').opacity,0);assert.equal(filterRowState(a.visuals[0],0,'r6').rank,5);
  assert.deepEqual(a.visuals[0].rows.map(r=>r.cells.map(c=>c.text)),s.visuals[0].rows.map(r=>r.cells.map(c=>c.text)));
});
test('2 twenty rows paginate without shrinking text; arbitrary row removals retain order',()=>{
  const s=sceneFor(20,['r1','r7','r12','r20']);s.behaviors[0].duration=6;
  const a=compileFilterReflow(s);assert.equal(a.visuals.length,4);assert.ok(a.visuals.every(v=>v.rows.length<=6));assert.equal(a.motionBehaviors[0].finalIds.length,16);
  assert.deepEqual(a.visuals.flatMap(v=>v.filterReflow.finalIds),a.motionBehaviors[0].finalIds);
});
test('3 empty removal keeps all rows',()=>{const a=compileFilterReflow(sceneFor(6,[]));assert.equal(a.motionBehaviors[0].finalIds.length,6);});
test('4 all removal leaves a valid empty state, never invents placeholder data',()=>{
  const a=compileFilterReflow(sceneFor(3,['r1','r2','r3']));assert.deepEqual(a.motionBehaviors[0].finalIds,[]);assert.ok(a.visuals[0].rows.every(r=>filterRowState(a.visuals[0],7,r.id).opacity===0));
});
test('5 long text is lossless; pagination capacity remains explicit for measured typography QA',()=>{const s=sceneFor();s.visuals[0].rows[0].label='Cảm biến nhiệt độ có nhãn tiếng Việt dài cần xuống dòng đúng nghĩa';s.behaviors[0].maxRows=3;assert.equal(compileFilterReflow(s).visuals[0].rows[0].label,s.visuals[0].rows[0].label);});
test('6 both normal resolvers align phase anchors with real word timestamps',()=>{
  for(const resolve of [chartResolve,syntheticResolve]){
    const s=sceneFor();s.behaviors[0]={behavior:'filter-reflow',version:1,target:'sensors',remove:['r2'],at:0,highlightAt:{phrase:'Quan sát'},removeAt:{phrase:'Loại'},reflowAt:{phrase:'Giữ'},completeAt:6};
    const p={schemaVersion:2,template:resolve===chartResolve?'creative/template-chart':'creative/synthetic',width:1080,height:1920,fps:30,scenes:[s],facts:[],publication:{audience:'internal'}};
    const out=resolve(p,{words:[{word:'Quan',start:1,end:1.2},{word:'sát',start:1.2,end:1.5},{word:'Loại',start:2,end:2.3},{word:'Giữ',start:4,end:4.4}]});
    assert.equal(out.scenes[0].visuals[0].filterReflow.phases.remove,2);assert.equal(out.scenes[0].visuals[0].filterReflow.phases.reflow,4);
  }
});
test('7 & 12 original composition coexists; behavior does not invent domain objects',()=>{const s=sceneFor();s.visuals.push({id:'new-lighthouse-svg',type:'custom',renderer:'OriginalSignalLens',at:0,items:[]});assert.deepEqual(compileFilterReflow(s).visuals[1],s.visuals[1]);});
test('9 legacy has identical data and no injected program',()=>{const s=sceneFor();delete s.behaviors;assert.strictEqual(compileFilterReflow(s),s);});
test('10 removal finishes before reflow: no surviving row crossings at 201 intermediate times',()=>{
  const v=compileFilterReflow(sceneFor()).visuals[0],p=v.filterReflow.phases;
  for(let i=0;i<=200;i++){
    const t=8*i/200,live=v.rows.map(r=>filterRowState(v,t,r.id)).filter(s=>s.opacity>.001).map(s=>s.rank).sort((a,b)=>a-b);
    for(let j=1;j<live.length;j++)assert.ok(live[j]-live[j-1]>=1-1e-9);
    if(t>=p.reflow)assert.equal(filterRowState(v,t,'r2').opacity,0);
  }
});
test('11 invalid version, IDs, durations, overlap, unknown config and dense anchored paging fail',()=>{
  assert.throws(()=>compileFilterReflow({...sceneFor(),behaviors:{}}),/must be an array/);
  assert.throws(()=>compileFilterReflow({...sceneFor(),behaviors:[null]}),/must be an object/);
  for(const change of [b=>b.version=9,b=>b.remove=['missing'],b=>b.remove=['r2','r2'],b=>b.duration=-1,b=>b.removeAt=7,b=>b.reflowAt=2,b=>b.maxRows=0,b=>b.preset='fixed']){const s=sceneFor();change(s.behaviors[0]);assert.throws(()=>compileFilterReflow(s),/FILTER_REFLOW/);}
  const s=sceneFor(20,[]);s.behaviors[0].removeAt=3;assert.throws(()=>compileFilterReflow(s),/explicit phase anchors/);
});
test('shared object grouping reflows within each existing group',()=>{
  const s=sceneFor(4,['r2']);s.visuals[0]={id:'sensors',type:'grouping',at:0,groups:[{id:'a',label:'A',at:0},{id:'b',label:'B',at:0}],items:[{id:'r1',group:'a',label:'Một',at:0},{id:'r2',group:'a',label:'Hai',at:0},{id:'r3',group:'a',label:'Ba',at:0},{id:'r4',group:'b',label:'Bốn',at:0}]};
  const v=compileFilterReflow(s).visuals[0];assert.equal(filterRowState(v,7,'r3').rank,1);assert.equal(filterRowState(v,7,'r4').rank,0);
});
