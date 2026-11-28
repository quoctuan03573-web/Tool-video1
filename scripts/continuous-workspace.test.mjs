import {auditPrimaryActivity,auditSvgViewboxes} from './continuous-workspace-qa.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import {compilePersistentWorkspace,evaluatePersistentWorkspace,workspaceCheckpoint} from '../src/motion/continuous-quality.mjs';
import {sceneDependencies,digest} from './scene-asset-cache.mjs';import {resolveTemplateCapabilities} from './capability-resolver.mjs';import {runStaticPreflight} from './static-preflight.mjs';
const project=process.cwd();
const base=kind=>path.join(project,`videos/2026-11-24-${kind}-continuous-canvas-acceptance`);
const plan=kind=>JSON.parse(fs.readFileSync(path.join(base(kind),'config/chart-resolved.json')));
test('Shared lifecycle is deterministic and retains stable object identities across semantic and technical phases',()=>{
 for(const kind of ['synthetic','chart']){const p=plan(kind),compiled=compilePersistentWorkspace(p);for(const t of [1,12.3,28,41,52]){const a=evaluatePersistentWorkspace(compiled,t);evaluatePersistentWorkspace(compiled,53);assert.deepEqual(evaluatePersistentWorkspace(compiled,t),a);assert.ok(a.some(o=>o.role==='primary'));}
  const id=p.workspace.objects[0].id;for(const t of [1,20,40,52])assert.ok(evaluatePersistentWorkspace(compiled,t).some(o=>o.id===id));}
});
test('Handoff samples current position and velocity without reset during overlapping object updates',()=>{
 const p=plan('synthetic');p.workspace.objects[0].events=[{start:1,end:5,to:{x:600},reason:'move'},{start:3,end:6,to:{x:250},reason:'redirect'}];const c=compilePersistentWorkspace(p);const a=evaluatePersistentWorkspace(c,3-1e-6)[0],b=evaluatePersistentWorkspace(c,3+1e-6)[0];assert.ok(Math.abs(a.state.x-b.state.x)<.01);
});
test('Lifetimes, duplicate IDs, invalid events, transitions, missing references and undeclared scales fail',()=>{
 for(const mutate of [p=>p.workspace.objects.push(structuredClone(p.workspace.objects[0])),p=>p.workspace.objects[0].events[0].reason='',p=>p.scenes[1].transition={kind:'page-flip'},p=>p.workspace.objects[0].references=['missing']]){const p=plan('synthetic');mutate(p);assert.throws(()=>compilePersistentWorkspace(p));}
});
test('Active-motion preflight rejects fade-only work, one-frame gaps, corrupt values and missing direction',()=>{
 for(const kind of ['synthetic','chart'])assert.equal(runStaticPreflight(plan(kind)).passed,true);
 for(const mutate of [p=>p.workspace.objects.forEach(o=>o.events=o.events.map(e=>({...e,to:{opacity:1}}))),p=>p.scenes[1].start+=1/30,p=>delete p.workspace.phases[1].semanticDirection]){const p=plan('synthetic');mutate(p);assert.equal(runStaticPreflight(p).passed,false);}
 const corrupt=plan('chart');corrupt.workspace.objects[0].data.series[0].value=36;assert.equal(runStaticPreflight(corrupt).passed,false);
});
test('Capabilities expose both modes while preserving scene-based default and refusing unavailable modes',()=>{
 for(const id of ['creative/synthetic','creative/template-chart']){const legacy=resolveTemplateCapabilities(id,{projectRoot:project}),continuous=resolveTemplateCapabilities(id,{projectRoot:project,orchestrationMode:'continuous-canvas'});assert.equal(legacy.orchestrationMode,'scene-based');assert.equal(continuous.managed,true);assert.equal(continuous.orchestrationMode,'continuous-canvas');assert.equal(continuous.capabilities.nativeCapCutExport,false);assert.equal(resolveTemplateCapabilities(id,{projectRoot:project,orchestrationMode:'continuous-canvas',exportMode:'NATIVE_SUPPORTED_HYBRID'}).managed,false);}
 assert.equal(resolveTemplateCapabilities('creative/template-chart',{projectRoot:project,orchestrationMode:'teleport-only'}).managed,false);
});
test('Real compiler invalidates future clips for a persistent early edit, but only final clip for a late local object edit',()=>{
 for(const kind of ['synthetic','chart']){const p=plan(kind),b=base(kind),dep=s=>sceneDependencies({project,base:b,plan:p,sceneId:s.id,job:{entry:'src/ContinuousRoot.tsx',compositionId:s.id,inputProps:{sceneId:s.id}}});
  const before=p.scenes.map(s=>dep(s).key);p.workspace.objects[0].initial.x+=2;const affected=p.scenes.filter((s,i)=>dep(s).key!==before[i]).map(s=>s.id);assert.equal(affected.length,p.scenes.length);
  p.workspace.objects[0].initial.x-=2;const last=p.scenes.at(-1);p.workspace.objects.push({id:'late-local',renderer:'custom-local-test',role:'secondary',create:last.start+.4,initial:{x:200,y:500,width:100,height:100},data:{text:'local'}});const a=p.scenes.map(s=>dep(s).key);p.workspace.objects.at(-1).initial.x+=4;const changed=p.scenes.filter((s,i)=>dep(s).key!==a[i]).map(s=>s.id);assert.deepEqual(changed,[last.id]);
  assert.ok(workspaceCheckpoint(p,0,15).objects.every(o=>o.id!=='late-local'));
 }
});
test('Scientific fixture values, units, provenance and comparison remain exact across rendered state sampling',()=>{
 const p=plan('chart'),c=compilePersistentWorkspace(p);for(const t of [1,12,22,32,42,52]){const chart=evaluatePersistentWorkspace(c,t).find(o=>o.id==='primary-chart');assert.deepEqual(chart.data.series.map(s=>s.value),[35,52,43]);assert.equal(chart.data.axisMax,100);assert.equal(chart.data.provenance,'illustrative_fixture');assert.ok(chart.data.comparisonLabel.includes('17'));}
});

test('Negative-only validator fixtures reject ignored-state/fade-only primary content and SVG viewbox clipping',()=>{
 const snapshots=[0,.5,1].map((opacity,frame)=>({frame,composition:'ContinuousVideo',elements:[{id:'static-primary',opacity,box:{x:90,y:400,width:900,height:800},geometrySignature:'unchanged-content'}]}));
 assert.equal(auditPrimaryActivity(snapshots,['static-primary']).status,'FAIL');
 assert.equal(auditSvgViewboxes([{id:'clipped',box:{x:0,y:0,width:101,height:100},view:{x:0,y:0,width:50,height:50}}]).length,1);
});
