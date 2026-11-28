import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {normalizeCompactPlan,compactPlan,buildTaskContext,cachedTaskContext,capabilities,reuseCompactBrief,writeCompactBrief} from './ai-context.mjs';

const project=process.cwd();
const report=path.join(project,'.test-work','reports/synthetic-performance-phase2b');
const rows=[];
const cases=[
  ['synthetic-simple','synthetic','test-a-spss.json',true],
  ['synthetic-complex','synthetic','test-f-brand-new-story.json',false],
  ['chart-simple','template-chart','storytelling-demo.json',true],
  ['chart-complex','template-chart','demo.json',false],
];
function setup(name,kind,file,simple) {
  const base=path.join(project,'.test-work','videos','phase2b-'+name);fs.mkdirSync(path.join(base,'script'),{recursive:true});fs.mkdirSync(path.join(base,'public'),{recursive:true});fs.mkdirSync(path.join(base,'config'),{recursive:true});
  const fixture=JSON.parse(fs.readFileSync(path.join(project,`docs/templates/creative/${kind}-examples/${file}`),'utf8'));
  if(simple)fixture.scenes=fixture.scenes.slice(0,1);
  const script={script:fixture.scenes.map(s=>({id:s.id,text:s.narration?.text??s.title,notes:'retain authored creative intent'}))};
  const timeline={duration:fixture.scenes.at(-1).start+fixture.scenes.at(-1).duration,segments:[],captions:[]};
  fixture.scenes.forEach((s,i)=>{
    const tokens=script.script[i].text.split(/\s+/);const step=s.duration/tokens.length;
    timeline.segments.push({start:s.start,end:s.start+s.duration,text:script.script[i].text});
    timeline.captions.push({text:script.script[i].text,start:s.start,end:s.start+s.duration,words:tokens.map((text,j)=>({text,start:s.start+j*step,end:s.start+(j+1)*step}))});
  });
  for(const [p,v]of [['script/script.json',script],['public/timeline.json',timeline],['config/source-facts.json',fixture.facts??[]],['config/chart-plan.json',fixture]]) fs.writeFileSync(path.join(base,p),JSON.stringify(v,null,2));
  fs.writeFileSync(path.join(base,'template.txt'),`creative/${kind}`);
  return {base,fixture,timeline,script};
}
for(const [name,kind,file,simple]of cases)test(name,async()=>{
  const {base,fixture}=setup(name,kind,file,simple);
  const run=flag=>{const t=performance.now();execFileSync(process.execPath,[`scripts/${kind}-direct.mjs`,path.basename(base),...(flag?[flag]:[])],{cwd:project,env:{...process.env,VIDEO_TEST_RUN:'1'}});return performance.now()-t;};
  const beforeMs=run('--full');const full=JSON.parse(fs.readFileSync(path.join(base,'config/visual-director-brief.json')));const beforeBytes=fs.statSync(path.join(base,'config/visual-director-brief.json')).size;
  const afterMs=run();const cachedMs=run();const brief=JSON.parse(fs.readFileSync(path.join(base,'config/visual-director-brief.json')));const afterBytes=fs.statSync(path.join(base,'config/visual-director-brief.json')).size;
  assert.deepEqual(brief.scenes.map(s=>s.narration),full.inputs.approvedScript.script.map(s=>s.text));
  assert.deepEqual(brief.facts,full.inputs.sourceFacts);
  assert.equal(reuseCompactBrief(base,project),true);
  const blockContext=await buildTaskContext(base,project,{block:brief.scenes[0].id});
  assert.deepEqual(blockContext.alignedWords,full.inputs.alignedTimeline.captions[0].words);
  for(const ref of brief.references)assert.ok(fs.existsSync(path.join(ref.scope==='video'?base:project,ref.path)));
  assert.deepEqual(normalizeCompactPlan(compactPlan(fixture)),fixture);
  const {fps,width,height,...rest}=fixture;
  const shorthand={...rest,compactVersion:1,defaults:{plan:{fps,width,height}}};
  fs.writeFileSync(path.join(base,'config/chart-plan.json'),JSON.stringify(shorthand));
  execFileSync(process.execPath,[`scripts/${kind}-direct.mjs`,path.basename(base),'--audit'],{cwd:project,env:{...process.env,VIDEO_TEST_RUN:'1'}});
  fs.writeFileSync(path.join(base,'config/chart-plan.json'),JSON.stringify(fixture));
  const first=await cachedTaskContext(base,project,{scene:fixture.scenes[0].id});
  const second=await cachedTaskContext(base,project,{scene:fixture.scenes[0].id});assert.equal(second.cacheHit,true);
  assert.deepEqual(first.context.current,fixture.scenes[0]);
  const p=path.join(base,'config/chart-plan.json');const changed=structuredClone(fixture);changed.scenes[0].title+=' updated '+Date.now();fs.writeFileSync(p,JSON.stringify(changed));
  const third=await cachedTaskContext(base,project,{scene:fixture.scenes[0].id});assert.equal(third.cacheHit,false);assert.equal(third.context.current.title,changed.scenes[0].title);
  fs.writeFileSync(p,JSON.stringify(fixture));
  const ctx=await buildTaskContext(base,project,{capability:'data'});assert.ok(ctx.documents.every(d=>d.text.length));
  fs.appendFileSync(path.join(base,'script/script.json'),' ');
  assert.equal(reuseCompactBrief(base,project),false);
  await assert.rejects(buildTaskContext(base,project,{}),/Stale brief/);
  run();
  const output=compactPlan(fixture);
  rows.push({template:kind,testCase:name,inputBytesBefore:beforeBytes,inputBytesAfter:afterBytes,
    estimatedTokensBefore:Math.ceil(beforeBytes/4),estimatedTokensAfter:Math.ceil(afterBytes/4),estimateMethod:'UTF-8 bytes / 4 heuristic; not provider tokenizer',
    outputBytesBefore:Buffer.byteLength(JSON.stringify(fixture)),outputBytesAfter:Buffer.byteLength(JSON.stringify(output)),
    contextPreparationMsBefore:beforeMs,contextPreparationMsAfter:afterMs,contextPreparationMsCached:cachedMs,
    actualUsage:null,model:null,planningDuration:null,aiCalls:null,retryCount:null,totalGenVideoDuration:null,
    measurementSource:'Executed original --full and compact direct CLI on identical authored fixtures; timings include Node startup. Synthetic word times are test timings, not STT.',
    sceneContextBytes:Buffer.byteLength(JSON.stringify(first.context)),cacheHitVerified:true});
});

test('compact overrides preserve arrays, values, precision, custom fields and unknown future visuals',()=>{
  const input={schemaVersion:2,compactVersion:1,tokens:{ink:'#25352E'},defaults:{scene:{duration:4},visual:{color:{$token:'ink'},items:[1,2]}},scenes:[{id:'new-lighthouse',visuals:[{id:'fog',type:'original-react',items:[],value:-0.00420,year:2026,custom:{mechanism:'lighthouse beam through fog'},position:{x:12,y:44}}]}]};
  const out=normalizeCompactPlan(input);assert.equal(out.scenes[0].duration,4);assert.equal(out.scenes[0].visuals[0].color,'#25352E');assert.deepEqual(out.scenes[0].visuals[0].items,[]);assert.equal(out.scenes[0].visuals[0].value,-0.0042);assert.equal(out.scenes[0].visuals[0].custom.mechanism,'lighthouse beam through fog');assert.ok(!('compactVersion'in out));
  assert.throws(()=>normalizeCompactPlan({...input,tokens:{}}),/Unknown token/);
  assert.throws(()=>normalizeCompactPlan({...input,compactVersion:9}),/Unsupported/);
});
test('scene repair follows non-adjacent carry, semantic IDs, QA groups, exact words and asset changes',async()=>{
  const {base,fixture,timeline}=setup('repair','template-chart','storytelling-demo.json',false);
  fixture.scenes[0].visuals[0].id='origin';fixture.scenes[0].visuals[0].semanticId='shared';
  fixture.scenes.at(-1).visuals[0].carryFrom='origin';fixture.scenes.at(-1).visuals[0].semanticId='shared';
  fs.writeFileSync(path.join(base,'config/chart-plan.json'),JSON.stringify(fixture));
  execFileSync(process.execPath,['scripts/template-chart-direct.mjs',path.basename(base)]);
  const qa=path.join(base,'.work/qa/chart');fs.mkdirSync(qa,{recursive:true});
  fs.writeFileSync(path.join(qa,'error-summary.json'),JSON.stringify({groups:[{scene:fixture.scenes.at(-1).id,kind:'overlap',representativeFrames:[{file:'qa.png'}]},{scene:'unrelated',kind:'overflow'}]}));
  const result=await cachedTaskContext(base,project,{scene:fixture.scenes.at(-1).id});
  assert.ok(result.context.neighbors.some(s=>s.id===fixture.scenes[0].id));assert.equal(result.context.validation[0].report.groups.length,1);
  assert.deepEqual(result.context.alignedWords,timeline.captions.at(-1).words);
  fs.writeFileSync(path.join(base,'public/original.svg'),`<svg>${Date.now()}</svg>`);assert.equal((await cachedTaskContext(base,project,{scene:fixture.scenes.at(-1).id})).cacheHit,false);
});
test('capability references all exist; no closed scene catalog',()=>{
  for(const kind of ['synthetic','template-chart'])for(const cap of capabilities(kind))for(const doc of cap.docs) assert.ok(fs.existsSync(doc),doc);
});
test('registry lookup returns selected custom asset parts only',async()=>{
  const {base,script,timeline}=setup('asset','synthetic','test-a-spss.json',true);
  const registry=path.join(base,'public/assets/generated');fs.mkdirSync(registry,{recursive:true});
  fs.writeFileSync(path.join(registry,'registry.json'),JSON.stringify({assets:[{id:'original-lighthouse',parts:['lens','beam'],kind:'svg'},{id:'other',parts:['unrelated']}]}));
  writeCompactBrief(base,project,{template:'creative/synthetic',inputs:{approvedScript:script,alignedTimeline:timeline}});
  const result=await buildTaskContext(base,project,{asset:'original-lighthouse'});assert.deepEqual(result.asset.parts,['lens','beam']);assert.ok(!JSON.stringify(result).includes('unrelated'));
});
test('write benchmark',()=>{
  fs.mkdirSync(report,{recursive:true});fs.writeFileSync(path.join(report,'03_TOKEN_CONTEXT_BENCHMARK.json'),JSON.stringify({phase:'2B',actualModelUsage:null,actualModelContext:'Only documents/tool outputs observed in this run; generated files are not evidence of automatic provider ingestion.',unavailable:['billing tokens','provider cache usage','AI planning latency','live full /gen-video duration'],cases:rows},null,2));
});
