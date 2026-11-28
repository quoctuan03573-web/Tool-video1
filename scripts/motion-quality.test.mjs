import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {compileHandoffTrack,sampleHandoffTrack,motionValue,cueWeight,contentHandoff,titleMotion,selectStableSubtitle,classifyBoundaries,directVisualIntent,motionQualityCapabilities} from '../src/motion/continuous-quality.mjs';
import {evaluateWorkspaceAtTime,buildClipCheckpointDependency,validateWorkspaceSpec} from '../src/templates/creative/research-model-intro-flow/continuousCanvas.ts';
import {coordinateSemanticMotion} from './secondary-motion-director.mjs';
import {validateCapabilityManifest} from './shared-template-contract.mjs';
import {evaluateReadyGates,inferOrchestrationMode} from './template-factory.mjs';
import {createTemplateAdapter} from './template-adapters/research-model-intro-flow-adapter.mjs';
import {analyzeMotionBoundary} from './motion-quality-qa.mjs';
import {digest} from './scene-asset-cache.mjs';
const root=process.cwd(),base=path.join(root,'videos/2026-11-23-gen-z-motion-quality-upgrade');
const data=JSON.parse(fs.readFileSync(path.join(base,'src/timing.json'),'utf8')),ws=data.workspace;
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);

test('J01–J09: punctuation and subtitle events are classified separately, never compile visual resets',()=>{
 const b=classifyBoundaries({words:[{word:'hết.',end:2}],subtitles:[{id:'sub',start:2}],phases:[{id:'phase',start:4}],clips:[{id:'clip',start:5}],events:[{id:'move',start:6,end:7}]});
 assert.deepEqual(b[0].kinds,['sentence','subtitle']);assert.ok(b.find(x=>x.kinds.includes('technical-clip')));assert.ok(b.find(x=>x.kinds.includes('logical-scene')));
 const track=compileHandoffTrack(10,[{start:0,end:4,to:50}]);const a=sampleHandoffTrack(track,2-1e-7),z=sampleHandoffTrack(track,2+1e-7);near(a.value,z.value,1e-4);near(a.velocity,z.velocity,1e-4);
 assert.equal(contentHandoff([{id:'a',start:0},{id:'b',start:4}],2).localTime,2);
});
test('J10/J11/M01–M05/M10–M12: value and velocity handoff survive overlapping events and random seeking',()=>{
 const first=compileHandoffTrack(0,[{start:1,end:5,to:100}]);const before=sampleHandoffTrack(first,2.5);
 const track=compileHandoffTrack(0,[{start:1,end:5,to:100},{start:2.5,end:4,to:75}]);
 const start=sampleHandoffTrack(track,2.5);near(start.value,before.value);near(start.velocity,before.velocity);
 const eps=1e-5;near(sampleHandoffTrack(track,2.5-eps).value,sampleHandoffTrack(track,2.5+eps).value,.002);
 near(sampleHandoffTrack(track,4).velocity,0);near(sampleHandoffTrack(track,4).value,75);
 const old=sampleHandoffTrack(track,3);sampleHandoffTrack(track,1);sampleHandoffTrack(track,8);assert.deepEqual(sampleHandoffTrack(track,3),old);
 assert.throws(()=>compileHandoffTrack(0,[{start:1,end:1,to:2}]),/start/);
});
test('J05/J06/M03/M06/M08: real workspace state keeps IDs and connector endpoints during adaptive reflow',()=>{
 assert.equal(validateWorkspaceSpec(ws).valid,true);
 const seen=evaluateWorkspaceAtTime(ws,140);const after=evaluateWorkspaceAtTime(ws,15);assert.deepEqual(evaluateWorkspaceAtTime(ws,140),seen);
 for(const e of ws.layoutEvents){for(const t of [e.start-1/30,e.start,e.start+1/30,e.end]){
  const s=evaluateWorkspaceAtTime(ws,t,936,760);for(const edge of s.edges){const a=s.nodes.find(n=>n.id===edge.edge.source),b=s.nodes.find(n=>n.id===edge.edge.target);near(edge.x1,a.x+a.width);near(edge.y1,a.cy);near(edge.x2,b.x);near(edge.y2,b.cy);}
 }}
 const q=ws.model.focusCues[3];const a=evaluateWorkspaceAtTime(ws,q.start-1e-6),b=evaluateWorkspaceAtTime(ws,q.start+1e-6);for(let i=0;i<a.nodes.length;i++)near(a.nodes[i].opacity,b.nodes[i].opacity,.001);
});
test('J04/M07/M09: absolute-time clip checkpoints preserve nodes, phases, new layout and motion dependencies',()=>{
 const clip=ws.logicalClips[2],local=12.5;
 assert.deepEqual(evaluateWorkspaceAtTime(ws,clip.start+local),evaluateWorkspaceAtTime(ws,clip.start+local));
 const key=buildClipCheckpointDependency(ws,clip.id);assert.ok(key.dependencies.layoutEvents.length);assert.ok(key.dependencies.focusCues.length);assert.equal(key.dependencies.motionQuality.enabled,true);
 const changed=structuredClone(ws);changed.layoutEvents[3].nodes.pi.width+=2;assert.notEqual(digest(buildClipCheckpointDependency(ws,clip.id)),digest(buildClipCheckpointDependency(changed,clip.id)));
});
test('T01–T08: role-aware title grammar masks/staggers words and retains outgoing context',()=>{
 const main=titleMotion('main',.3,0),later=titleMotion('main',.3,3),hyp=titleMotion('hypothesis',.3,3);
 assert.ok(main.reveal>later.reveal);assert.notEqual(later.translateY,hyp.translateY);assert.ok(titleMotion('summary',.6).emphasis>1);
 const transition=contentHandoff([{id:'a',start:0},{id:'b',start:5}],5.2);assert.equal(transition.previous.id,'a');assert.equal(transition.current.id,'b');assert.ok(transition.progress>0&&transition.progress<1);
 assert.equal(contentHandoff([{id:'a',start:0},{id:'b',start:5}],8).previous,null);
});
test('V01–V12: semantic direction varies by meaning, allows custom visuals and omission, never hypothesis index',()=>{
 const meanings=['Nhận thức sự hữu ích','Nhận thức tính dễ sử dụng','Niềm tin','Ảnh hưởng xã hội','Nhận thức rủi ro'];
 assert.equal(new Set(meanings.map(meaning=>directVisualIntent({meaning}).grammar)).size,5);
 assert.equal(directVisualIntent({meaning:'H1 khác',primaryExplains:true}).secondary,'omit');
 const c=coordinateSemanticMotion({meaning:'Niềm tin',orchestrationMode:'continuous-canvas',primaryExplains:true});assert.equal(c.secondary.necessary,false);assert.equal(c.events.length,2);assert.equal(c.restartOnPunctuation,false);
 assert.equal(directVisualIntent({meaning:'custom component'}).grammar,'relationship-focus');
});
test('S01–S08: approved Unicode and word intervals survive semantic wrapping and pause holds',()=>{
 const segments=data.karaoke.segments;const active=segments.find(s=>s.words.some(w=>/[ệứỡ]/u.test(w.text)));assert.ok(active);
 assert.equal(selectStableSubtitle(segments,active.start).id,active.id);
 const next=segments[segments.indexOf(active)+1],hold=Math.min(active.end+.1,next?.start-.001??active.end+.1);
 if(hold>=active.start)assert.equal(selectStableSubtitle(segments,hold,.65).id,active.id);
 const source=JSON.parse(fs.readFileSync(path.join(base,'public/timeline.json'),'utf8')).words;
 assert.deepEqual(segments.flatMap(s=>s.words.map(w=>w.text)),source.map(w=>w.word));
 assert.deepEqual(segments.flatMap(s=>s.words.map(w=>w.start)),source.map(w=>w.start));
});
test('C07: renderer closure fingerprint includes new title, shared motion and continuity QA',()=>{
 const files=createTemplateAdapter(root).getLayoutRuntimeFiles();for(const name of ['src/motion/continuous-quality.mjs','scripts/motion-quality-qa.mjs','src/templates/creative/research-model-intro-flow/ContinuousTitle.tsx'])assert.ok(files[name],name);
 const a=digest(files),changed={...files,'src/motion/continuous-quality.mjs':'changed'};assert.notEqual(a,digest(changed));
});
test('C08–C13: optional manifest and factory gates do not migrate legacy scene-based templates',()=>{
 assert.equal(inferOrchestrationMode('ordinary editorial scene-based'),'scene-based');assert.equal(motionQualityCapabilities('scene-based').enabled,false);
 const manifest=JSON.parse(fs.readFileSync('config/template-capabilities/research-model-intro-flow.json','utf8'));assert.equal(validateCapabilityManifest(manifest).valid,true);
 const bad=structuredClone(manifest);bad.motionQualityCapabilities.punctuationResets=true;assert.equal(validateCapabilityManifest(bad).valid,false);
 const gates=evaluateReadyGates(root,'research-model-intro-flow',{visualQaPass:true}).gates;assert.equal(gates.boundaryJitterPass,false);assert.equal(gates.motionVisualReviewRecorded,false);
 const legacy=evaluateReadyGates(root,'non-continuous-slug-check',{visualQaPass:true}).gates;assert.equal('boundaryJitterPass'in legacy,false);
});
test('J12 / negative evidence guard: mock geometry cannot claim measured acceptance',()=>{
 assert.equal(analyzeMotionBoundary(Array.from({length:7},(_,i)=>({frame:i,evidenceSource:'SYNTHETIC_GEOMETRY',elements:[]}))).status,'BLOCKED');
});
