import {discoverBehaviors} from '../src/motion/behaviors.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {COMPONENT_INDEX, findLocalComponents, loadLocalComponent, localComponentSources} from './component-discovery.mjs';
import {videoWorkspace} from './video-workspace.mjs';

const clone = value => structuredClone(value);
const hash = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const write = (file, value) => {fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file, JSON.stringify(value, null, 2)+'\n');};
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
function briefInputKey(base,project) {
  const entries=[];const modeFile=path.join(base,'config/chart-plan.json');entries.push(['orchestration',fs.existsSync(modeFile)?read(modeFile).orchestrationMode??'scene-based':'scene-based']);
  for(const rel of ['script/script.json','public/timeline.json','config/source-facts.json','public/assets/generated/registry.json','context.txt','plan.json']) {
    const p=path.join(base,rel);entries.push([rel,fs.existsSync(p)?hash(fs.readFileSync(p).toString('base64')):null]);
  }
  for(const rel of [COMPONENT_INDEX,'scripts/component-discovery.mjs']) {
    const p=path.join(project,rel);entries.push([rel,fs.existsSync(p)?hash(fs.readFileSync(p)):null]);
  }
  const walk=p=>{if(!fs.existsSync(p))return;const stat=fs.lstatSync(p);if(stat.isSymbolicLink())throw Error('Linked brief input');if(stat.isDirectory())for(const n of fs.readdirSync(p).sort())walk(path.join(p,n));else entries.push([path.relative(project,p),hash(fs.readFileSync(p).toString('base64'))]);};
  for(const source of localComponentSources(project)) walk(source);
  for(const rel of ['src/motion/continuous-quality.mjs','docs/gen-video/continuous-workspace.md','src/motion/behaviors.mjs','docs/gen-video/motion-behaviors.md','src/motion/filter-reflow.mjs','docs/gen-video/filter-reflow.md','scripts/ai-context.mjs','scripts/synthetic-direct.mjs','scripts/template-chart-direct.mjs','scripts/synthetic-assets.mjs','src/templates/creative/synthetic','src/templates/creative/template-chart','docs/gen-video/compact-context.md','docs/templates/creative/synthetic.md','docs/templates/creative/synthetic-visual-director.md','docs/templates/creative/template-chart.md','docs/templates/creative/template-chart-visual-director.md','public/assets/synthetic/registry.json'])walk(path.join(project,rel));
  return hash(entries);
}
export function markBriefCache(base,project) {
  const output=path.join(base,'config/visual-director-brief.json');
  const needs=path.join(base,'config/asset-needs.json');
  write(path.join(base,'.work/context/brief-cache.json'),{key:briefInputKey(base,project),outputHash:hash(fs.readFileSync(output).toString('base64')),needsHash:fs.existsSync(needs)?hash(fs.readFileSync(needs).toString('base64')):null});
}
export function reuseCompactBrief(base,project) {
  const file=path.join(base,'.work/context/brief-cache.json'),output=path.join(base,'config/visual-director-brief.json');
  if(!fs.existsSync(file)||!fs.existsSync(output))return false;
  try {const cache=read(file),needs=path.join(base,'config/asset-needs.json');return cache.key===briefInputKey(base,project)&&cache.outputHash===hash(fs.readFileSync(output).toString('base64'))&&cache.needsHash===(fs.existsSync(needs)?hash(fs.readFileSync(needs).toString('base64')):null);} catch{return false;}
}
function merge(a, b) {
  const out = clone(a);
  for (const [key,value] of Object.entries(b)) {
    if (['__proto__','prototype','constructor'].includes(key)) throw Error('Unsafe compact key');
    out[key] = object(value) && object(out[key]) ? merge(out[key],value) : clone(value);
  }
  return out;
}

// Opt-in lossless authoring shorthand. No motion, scene count or values are inferred.
export function normalizeCompactPlan(input) {
  if (!input || !Object.hasOwn(input,'compactVersion')) return clone(input);
  if (input.compactVersion !== 1) throw Error('Unsupported compactVersion');
  const {compactVersion, defaults={}, tokens={}, ...plan} = input;
  if (!Array.isArray(plan.scenes)) throw Error('Compact plan needs scenes');
  const expand = value => {
    if (Array.isArray(value)) return value.map(expand);
    if (!object(value)) return value;
    if (Object.keys(value).length === 1 && '$token' in value) {
      if (!Object.hasOwn(tokens,value.$token)) throw Error(`Unknown token: ${value.$token}`);
      return clone(tokens[value.$token]);
    }
    return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,expand(v)]));
  };
  // Defaults apply only where explicitly declared; arrays are replaced, never combined.
  const out = expand(merge(defaults.plan ?? {},plan));
  out.scenes = out.scenes.map(scene => {
    const s = merge(expand(defaults.scene ?? {}),scene);
    if (s.visuals) s.visuals = s.visuals.map(v=>merge(expand(defaults.visual ?? {}),v));
    return s;
  });
  return out;
}

// Extract only byte-identical common fields, including arbitrary extension fields.
export function compactPlan(input) {
  const plan=normalizeCompactPlan(input);
  const visuals=plan.scenes.flatMap(s=>s.visuals??[]);
  const common={};
  if(visuals.length>1) for(const key of Object.keys(visuals[0])) {
    if(['id','type','data','items','interactions','at','end','duration','carryFrom'].includes(key))continue;
    if(visuals.every(v=>Object.hasOwn(v,key)&&JSON.stringify(v[key])===JSON.stringify(visuals[0][key])))common[key]=clone(visuals[0][key]);
  }
  if(!Object.keys(common).length)return plan;
  for(const v of visuals)for(const key of Object.keys(common))delete v[key];
  const result={...plan,compactVersion:1,defaults:{visual:common}};
  return JSON.stringify(result).length<JSON.stringify(input).length?result:normalizeCompactPlan(input);
}

export function capabilities(template) {
  const kind = template.includes('synthetic') ? 'synthetic' : 'template-chart';
  const doc = `docs/templates/creative/${kind}`;
  return [
    {id:'scene-cache',purpose:'Optional per-video verified scene clips, scoped QA reuse and guarded incremental CapCut update; OFF by default.',input:'sceneAssetCache mode on/off/refresh/verify; capcut-render.mjs --cache',docs:['docs/gen-video/scene-cache.md']},
    {id:'capcut-native',purpose:'Optional bounded native row motion/text export; production legacy stays default. AUTO gates unverified app fidelity; per-object clip fallback.',input:'config/capcut.json exportStrategy; existing motion intent unchanged',docs:['docs/gen-video/capcut-native.md']},
    {id:'continuous-workspace',purpose:'Optional persistent canvas with active primary motion. Orchestration, not a style; scene-based remains default.',input:'plan.orchestrationMode=continuous-canvas + workspace version 1',docs:['docs/gen-video/continuous-workspace.md']},
    {id:'motion-behaviors',purpose:'Optional shared motion library: '+discoverBehaviors().map(b=>b.id).join(', ')+'. Author selects Fast/Adaptive/Creative; custom SVG/React remains unrestricted.',input:'scene.behaviors v1; node scripts/motion-behaviors-catalog.mjs <behavior-id> returns only the selected schema and guide',docs:['docs/gen-video/motion-behaviors.md']},
    {id:'filter-reflow',purpose:'Optional shared filtering and rank reflow; AI chooses removals, renderer computes motion. Supports tables/groups; arbitrary custom visuals remain available.',input:'scene.behaviors: behavior/version/target/remove plus optional timing, inspect and maxRows',docs:['docs/gen-video/filter-reflow.md']},
    {id:'storyboard',purpose:'Invent visual situations, metaphors, beats and continuity; listed tools are optional, never presets.',input:'scene narration + facts + entities + creative intent',docs:[`${doc}-visual-director.md`]},
    {id:'design',purpose:'Warm paper, typography, safe areas, opening illustration and centered title above it',input:'template design contract',docs:[`${doc}.md`]},
    {id:'svg',purpose:'Create original SVG/React assets and composed objects; no catalog-only restriction',input:'asset id, geometry, semantic parts, interactions',docs:['scripts/synthetic-assets.mjs','src/templates/creative/synthetic/assetGenerator.mjs']},
    {id:'data',purpose:'Charts, tables, models, grouping, animated numbers or original custom compositions',input:'visual type + source values/factRef + cues; preserve precision and meaning',docs:[`src/templates/creative/${kind}/types.ts`,`src/templates/creative/${kind}/timing.mjs`]},
    {id:'motion',purpose:'Meaningful multi-phase animation, carry state and shared-object transitions; custom React remains available',input:'objects + interactions + beats + transition dependencies',docs:[`${doc}-visual-director.md`, `src/templates/creative/${kind}/Scene.tsx`]},
    {id:'repair',purpose:'Read affected scene, neighbors, dependencies and grouped QA errors before editing',input:'scene id; then incremental verify AND final full verification',docs:['scripts/verify-qa-utils.mjs']},
    {id:'capcut',purpose:'Editable draft default; complex silent clips, separate narration/captions; all per-video files local',input:'verified canonical plan; no full MP4 unless explicitly requested',docs:['docs/gen-video/capcut.md','docs/gen-video/storage.md']},
  ];
}

function wordsOf(timeline) {
  const words = timeline.words ?? (timeline.captions ?? []).flatMap(c=>c.words ?? []);
  return words.length ? words : (timeline.segments ?? []).flatMap(s=>s.words ?? []);
}
function reference(base, project, relative, scope='video') {
  const file = path.resolve(scope === 'video' ? base : project,relative);
  if (!fs.existsSync(file)) throw Error(`Missing context reference: ${relative}`);
  return {scope,path:relative,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')};
}
export function writeCompactBrief(base, project, legacy) {
  const {approvedScript:script, alignedTimeline:timeline, sourceFacts=[]} = legacy.inputs;
  const modeFile=path.join(base,'config/chart-plan.json');const orchestrationMode=fs.existsSync(modeFile)?read(modeFile).orchestrationMode??'scene-based':'scene-based';
  const template = legacy.template ?? 'creative/template-chart';
  const kind = template.split('/').at(-1);
  const blocks = Array.isArray(script.script) ? script.script : [];
  const segments = blocks.map((b,i)=>({id:b.id ?? `block-${i+1}`,narration:b.text,
    timing:timeline.segments?.length===blocks.length ? {start:timeline.segments[i].start,end:timeline.segments[i].end} : null,
    // Never manufacture timestamps; agent resolves missing block boundaries from original words.
    timingStatus:timeline.segments?.length===blocks.length ? 'source-segment' : 'load-aligned-words',
    metadata:Object.fromEntries(Object.entries(b).filter(([k])=>!['id','text'].includes(k))),
    ...(legacy.directorAnalysis?.analyzedSegments?.[i] ? {semanticHints:Object.fromEntries(Object.entries(legacy.directorAnalysis.analyzedSegments[i]).filter(([k])=>['intent','mentionedEntities','mentionedNumbers','linkedFactIds'].includes(k)))} : {}),
  }));
  const full = path.join(base,'.work/context/full-brief.json');
  write(full,legacy);
  const refs = [reference(base,project,'script/script.json'),reference(base,project,'public/timeline.json'),reference(base,project,'.work/context/full-brief.json')];
  for (const rel of ['context.txt','plan.json','config/source-facts.json','public/assets/generated/registry.json']) if(fs.existsSync(path.join(base,rel))) refs.push(reference(base,project,rel));
  for (const rel of [`docs/templates/creative/${kind}.md`,`docs/templates/creative/${kind}-visual-director.md`,'public/assets/synthetic/registry.json']) if(fs.existsSync(path.join(project,rel))) refs.push(reference(base,project,rel,'project'));
  const compact = {
    schemaVersion:3,contextMode:'compact',template,
    global:{orchestrationMode,orchestrationGuide:orchestrationMode==='continuous-canvas'?'Use persistent IDs, absolute narration-driven primary changes and no page transitions. Fetch continuous-workspace capability.':'Keep scene-based behavior; continuous canvas requires explicit selection.',video:path.basename(base),duration:timeline.duration ?? null,aspectRatio:'9:16',
      creativeDirection:'Invent content-specific visual storytelling; original SVG/React/compositions, examples and multi-phase motion are unrestricted. No fewer beats or preset-only scenes.',
      invariants:['Preserve approved narration, exact source values and word timing','Use selected warm-paper design and opening illustration with centered title above','Narration only unless explicit audio flag','Default MP4; native editable CapCut only when requested; full QA and local per-video storage required','Visuals reveal when spoken; do not duplicate narration as paragraphs'],
    },scenes:segments,facts:sourceFacts,
    availableAssets:(legacy.inputs.availableDynamicAssets??[]).map(a=>({id:a.id,name:a.name,kind:a.kind})),
    assetNeeds:fs.existsSync(path.join(base,'config/asset-needs.json')) ? {path:'config/asset-needs.json'} : {path:'.work/context/full-brief.json',field:'directorAnalysis.missingAssets'},
    capabilities:capabilities(template),references:refs,
    localComponentCandidates:findLocalComponents(project, fs.existsSync(path.join(base,'context.txt'))
      ? fs.readFileSync(path.join(base,'context.txt'),'utf8') : ''),
    contextTool:'scripts/ai-context.mjs',
    deliverables:legacy.deliverables,
  };
  write(path.join(base,'config/visual-director-brief.json'),compact);
  return compact;
}

function sceneDependencies(plan,id) {
  const index=plan.scenes.findIndex(s=>s.id===id);
  if(index<0) throw Error(`Unknown scene: ${id}`);
  const selected = new Set([id]);
  // Reuse Phase 2A dependency resolver, including outgoing transition and shared semantic IDs.
  return import('./verify-qa-utils.mjs').then(({resolveTargetScenes})=>{
    for(const dep of resolveTargetScenes(plan,[id]).targetSceneIds) selected.add(dep);
    if(index>0) selected.add(plan.scenes[index-1].id);
    if(index+1<plan.scenes.length) selected.add(plan.scenes[index+1].id);
    // Explicit carryFrom references can point beyond adjacent scenes.
    let changed=true;
    while(changed){changed=false;for(const s of plan.scenes.filter(s=>selected.has(s.id))) {
      const serialized=JSON.stringify(s);
      for(const other of plan.scenes) if((serialized.includes(`"sceneId":"${other.id}"`)||
        (other.visuals??[]).some(v=>v.id&&serialized.includes(`"carryFrom":"${v.id}"`)))&&!selected.has(other.id)){selected.add(other.id);changed=true;}
    }}
    return plan.scenes.filter(s=>selected.has(s.id));
  });
}

export async function buildTaskContext(base, project, {scene,block,asset,capability,full=false}={}) {
  const brief=read(path.join(base,'config/visual-director-brief.json'));
  for(const ref of brief.references??[]) if(ref.scope==='video'&&!ref.path.includes('full-brief')) {
    if(reference(base,project,ref.path).sha256!==ref.sha256)throw Error(`Stale brief: ${ref.path} changed; rerun template-direct before loading context`);
  }
  if(full) return read(path.join(base,'.work/context/full-brief.json'));
  if(asset) {
    const sources=['public/assets/generated/registry.json'];
    const registries=sources.filter(p=>fs.existsSync(path.join(base,p))).map(p=>read(path.join(base,p)));
    if(fs.existsSync(path.join(project,'public/assets/synthetic/registry.json')))registries.push(read(path.join(project,'public/assets/synthetic/registry.json')));
    const entry=registries.flatMap(r=>r.assets??[]).find(a=>a.id===asset);
    if(!entry)throw Error(`Unknown asset: ${asset}; create an original asset when appropriate`);
    return {asset:entry,references:brief.references.filter(r=>r.path.includes('registry'))};
  }
  if(block) {
    const index=brief.scenes.findIndex(s=>s.id===block);if(index<0)throw Error(`Unknown block: ${block}`);
    const current=brief.scenes[index],all=wordsOf(read(path.join(base,'public/timeline.json')));
    return {global:brief.global,current,neighbors:brief.scenes.slice(Math.max(0,index-1),index+2).filter(s=>s.id!==block),facts:brief.facts,
      alignedWords:current.timing?all.filter(w=>w.end>current.timing.start&&w.start<current.timing.end):all,
      timingScope:current.timing?'block':'full-unresolved-block-boundaries',references:brief.references};
  }
  if(capability){const entry=brief.capabilities.find(c=>c.id===capability);if(!entry)throw Error('Unknown capability');
    return {capability:entry,documents:entry.docs.map(p=>({path:p,text:fs.readFileSync(path.join(project,p),'utf8')}))};}
  if(!scene) return brief;
  const planFile=['config/chart-resolved.json','config/synthetic-plan.json','config/chart-plan.json'].find(p=>fs.existsSync(path.join(base,p)));
  if(!planFile) throw Error('Author plan before requesting scene context');
  // Authored input takes precedence over stale resolved plans during repair.
  const authored=['config/synthetic-plan.json','config/chart-plan.json'].find(p=>fs.existsSync(path.join(base,p)));
  const plan=normalizeCompactPlan(read(path.join(base,authored ?? planFile)));
  const related=await sceneDependencies(plan,scene);
  const timeline=read(path.join(base,'public/timeline.json'));
  const current=related.find(s=>s.id===scene);
  const start=current.start ?? current.narration?.start;
  const end=current.duration !== undefined ? start+current.duration : current.narration?.end;
  const words=wordsOf(timeline);
  const hasBounds=Number.isFinite(start)&&Number.isFinite(end);
  const qaFiles=['.work/qa/error-summary.json','.work/qa/chart/error-summary.json','.work/qa/synthetic/error-summary.json'];
  const validation=qaFiles.filter(p=>fs.existsSync(path.join(base,p))).map(p=>({path:p,report:read(path.join(base,p))}));
  const filterErrors=value=>Array.isArray(value)?value.filter(v=>!(v?.sceneId??v?.scene)||related.some(s=>s.id===(v.sceneId??v.scene))).map(filterErrors):object(value)?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,filterErrors(v)])):value;
  return {schemaVersion:1,task:'scene-repair',global:brief.global,current,
    neighbors:related.filter(s=>s.id!==scene),facts:plan.facts ?? brief.facts,
    sharedConfiguration:Object.fromEntries(Object.entries(plan).filter(([k])=>!['scenes','facts'].includes(k))),
    alignedWords:hasBounds?words.filter(w=>w.end>start&&w.start<end):words,
    audioBoundary:{start:start??null,end:end??null,scope:hasBounds?'scene':'full-unresolved-timing'},
    validation:filterErrors(validation),references:brief.references,
    verification:'Incremental verify includes dependencies; final full verification remains mandatory. Global changes require full context and full verification.'};
}

// Content keys cover source inputs, docs, shared registry, code and QA. Cache lives in this video only.
export async function cachedTaskContext(base,project,options) {
  const tracked=[];
  for(const dir of ['config','script','public','src','.work/qa']) {
    const walk=p=>{if(!fs.existsSync(p))return;for(const d of fs.readdirSync(p,{withFileTypes:true})){
      const f=path.join(p,d.name);if(d.isSymbolicLink())throw Error('Context input must not be a symlink');
      if(d.isDirectory())walk(f);else if(/\.(json|tsx?|svg|mjs)$/.test(f))tracked.push([path.relative(base,f),hash(fs.readFileSync(f).toString('base64'))]);
    }};walk(path.join(base,dir));
  }
  const brief=read(path.join(base,'config/visual-director-brief.json'));
  for(const ref of brief.references??[]) if(ref.scope==='project') tracked.push([ref.path,hash(fs.readFileSync(path.join(project,ref.path)).toString('base64'))]);
  for(const c of capabilities(brief.template)) for(const p of c.docs) if(fs.existsSync(path.join(project,p))) tracked.push([p,hash(fs.readFileSync(path.join(project,p)).toString('base64'))]);
  tracked.push(['engine',hash(fs.readFileSync(fileURLToPath(import.meta.url)).toString('base64'))]);
  const key=hash({options,tracked});const file=path.join(base,'.work/context/cache',key+'.json');
  if(fs.existsSync(file))return {cacheHit:true,context:read(file)};
  const context=await buildTaskContext(base,project,options);write(file,context);
  return {cacheHit:false,context};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  const [slug,...flags]=process.argv.slice(2);
  if(slug==='--find-components' || slug==='--component') {
    const [value, option, aspectRatio, ...extra] = flags;
    if(!value || extra.length || (option && (slug!=='--find-components' || option!=='--aspect' || !aspectRatio))) {
      throw Error('Usage: ai-context.mjs --find-components "<visual intent>" [--aspect <ratio>] | --component <id>');
    }
    const result = slug==='--find-components' ? {candidates:findLocalComponents(project,value,aspectRatio)} : loadLocalComponent(project,value);
    console.log(JSON.stringify(result,null,2));
    process.exit(0);
  }
  if(!/^[a-z0-9][a-z0-9-]*$/.test(slug??''))throw Error('Expected video slug');
  const options={};for(let i=0;i<flags.length;i++){if(flags[i]==='--full')options.full=true;else if(['--scene','--block','--asset','--capability'].includes(flags[i])){if(!flags[i+1]||flags[i+1].startsWith('--'))throw Error('Missing flag value');options[flags[i].slice(2)]=flags[++i];}else throw Error('Unknown context flag');}
  if(Object.keys(options).length>1)throw Error('Choose one context task per call');
  const {base}=videoWorkspace(project,slug);
  if(fs.lstatSync(base).isSymbolicLink())throw Error('Video must not be a symlink');
  const result=await cachedTaskContext(base,project,options);
  const output=path.join(base,'.work/context/task-context.json');write(output,result.context);
  console.log(JSON.stringify({output,cacheHit:result.cacheHit,bytes:fs.statSync(output).size}));
}
