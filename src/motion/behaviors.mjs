// Intent -> existing canonical renderer fields. No theme, pixels or model calls here.
import {compileFilterReflow} from './filter-reflow.mjs';
const clone=x=>structuredClone(x);
const error=s=>{throw Error('MOTION_BEHAVIOR: '+s);};
const finite=(n,s)=>{if(!Number.isFinite(n))error(s+' must be finite');return n;};
const definitions={
 'filter-reflow':{targets:['table','grouping'],fields:['remove','inspectAt','highlightAt','removeAt','reflowAt','completeAt','inspect','highlight','maxRows'],description:'Remove declared IDs, then compact survivors',required:['remove']},
 'compare-transform':{targets:['bars','line','number','grouping','model','illustration'],fields:['changes','mode','emphasis'],description:'Compare declared values/positions; no inferred percentages',required:['changes'],modes:['transform','sequential','side-by-side']},
 'group-classify':{targets:['grouping'],fields:['assignments','releaseAt','strategy'],description:'Move unassigned cards into declared measured containers',required:['assignments'],strategies:['columns','containers']},
 'reveal-connect':{targets:['model','process'],fields:['nodes','edges','moves','focus','flow'],description:'Reveal existing nodes and relationships, route connectors',required:['nodes','edges']},
 'object-to-data':{targets:['grouping','model','illustration'],fields:['destination','mapping','transition'],description:'Explicit object-to-mark semantic handoff; no aggregation inferred',required:['destination','mapping'],transitions:['semantic']},
 'focus-explain':{targets:['bars','line','donut','number','table','model','process','grouping','illustration'],fields:['steps'],description:'Focus, dim and restore declared objects; bounded visual zoom',required:['steps']},
};
function fieldSchema(k,id){
 if(k==='behavior')return {const:id};if(k==='version')return {const:1};
 if(k==='target'||k==='destination')return {type:'string',minLength:1};
 if(k==='after')return {type:'integer',minimum:0};
 if(['at','inspectAt','highlightAt','removeAt','reflowAt','completeAt'].includes(k))return {oneOf:[{type:'number',minimum:0},{type:'object',required:['phrase'],properties:{phrase:{type:'string'},occurrence:{type:'integer',minimum:1},edge:{enum:['start','end']},offset:{type:'number'}},additionalProperties:false}]};
 if(k==='releaseAt')return {type:'number',minimum:0};
 if(k==='duration')return {type:'number',exclusiveMinimum:0};if(k==='maxRows')return {type:'integer',minimum:1,maximum:8};
 if(['inspect','highlight','flow'].includes(k))return {type:'boolean'};
 if(['remove','nodes','edges','focus','emphasis'].includes(k))return {type:'array',uniqueItems:true,items:{type:'string'}};
 if(k==='assignments')return {type:'object',additionalProperties:{type:'string'}};
 if(k==='mode')return {enum:['transform','sequential','side-by-side']};if(k==='strategy')return {enum:['columns','containers']};if(k==='transition')return {const:'semantic'};
 const nested=k==='changes'?{id:{type:'string'},from:{type:'number'},to:{type:'number'},toFactRef:{type:'string'},x:{type:'number'},y:{type:'number'},unit:{type:'string'}}:k==='mapping'?{source:{type:'string'},mark:{type:'string'}}:k==='moves'?{id:{type:'string'},x:{type:'number'},y:{type:'number'}}:{targets:{type:'array',items:{type:'string'}},duration:{type:'number',minimum:.4},zoom:{type:'number',minimum:1,maximum:1.18},pan:{type:'array',minItems:2,maxItems:2,items:{type:'number',minimum:-.08,maximum:.08}},style:{enum:['highlight','spotlight','magnifier']}};
 return {type:'array',minItems:1,items:{type:'object',required:k==='mapping'?['source','mark']:k==='steps'?['targets']:['id'],properties:nested,additionalProperties:false}};
}
export const behaviorRegistry=Object.freeze(Object.fromEntries(Object.entries(definitions).map(([id,d])=>[id,Object.freeze({
  id,
  version:1,
  description:d.description,
  supportedTargets:d.targets,
  supportedObjectTypes:d.targets,
  requiredCapabilities:['motion'],
  optionalCapabilities:['capcut-hybrid','custom-svg'],
  requiredMotionFeatures:id==='filter-reflow'?['layout-reflow','opacity']:id==='compare-transform'?['value-interpolation','scale']:id==='focus-explain'?['focus-zoom','dimming']:['keyframe-timing'],
  supportedExportTargets:['remotion-scene-clip','capcut-hybrid','capcut-native-preferred'],
  // @deprecated Kept for backward compatibility only; use checkBehaviorCompatibility(id, manifest)
  supportedTemplates:['creative/synthetic','creative/template-chart'],
  inputSchema:{type:'object',additionalProperties:false,required:['behavior','version','target',...d.required],properties:Object.fromEntries(['behavior','version','target','at','duration','after',...d.fields].map(k=>[k,fieldSchema(k,id)]))},
  outputSchema:'Existing canonical Visual fields plus motionBehaviors provenance',
  defaults:{at:'target.at',duration:id==='filter-reflow'?2.4:1.2},
  exportLimitations:'Complex motion stays in intermediate clip; native eligibility is decided per object',
  knownLimitations:'Requires valid object IDs and non-overlapping property ownership within visual lifetime',
  fallbackPolicy:'Explicit Adaptive/Creative route; invalid intent fails without dropping content',
  fallbackBehavior:'creative-path-custom-motion',
})])));

/**
 * Capability-driven behavior compatibility check (Phase 5D Workstream C).
 * Evaluates a behavior against a template's Capability Manifest WITHOUT checking hardcoded template names.
 */
export function checkBehaviorCompatibility(behaviorId, manifest, {version = 1, objectType = null} = {}) {
  const entry = behaviorRegistry[behaviorId];
  if (!entry) {
    return {compatible: false, reason: 'UNKNOWN_BEHAVIOR', fallback: 'creative-path'};
  }
  if (version !== entry.version) {
    return {compatible: false, reason: 'BEHAVIOR_VERSION_MISMATCH', expectedVersion: entry.version, fallback: null};
  }
  if (!manifest || typeof manifest !== 'object') {
    return {compatible: false, reason: 'MISSING_CAPABILITY_MANIFEST', fallback: null};
  }
  const declared = Array.isArray(manifest.availableMotionBehaviors) ? manifest.availableMotionBehaviors : [];
  if (!declared.includes(behaviorId)) {
    const canCreative = Boolean(manifest.assetRequirements?.supportsCustomSvg || manifest.customCompositionSupport?.supportsCustomReactComponents);
    return {
      compatible: false,
      reason: 'BEHAVIOR_NOT_DECLARED_IN_MANIFEST',
      fallback: canCreative ? entry.fallbackBehavior : null,
    };
  }
  const renderTargets = Array.isArray(manifest.supportedRenderTargets) ? manifest.supportedRenderTargets : [];
  const hasExportTarget = renderTargets.some(t => entry.supportedExportTargets.includes(t));
  if (!hasExportTarget) {
    return {compatible: false, reason: 'UNSUPPORTED_EXPORT_TARGET', fallback: null};
  }
  if (objectType && !entry.supportedObjectTypes.includes(objectType)) {
    return {compatible: false, reason: 'UNSUPPORTED_OBJECT_TYPE', supportedObjectTypes: entry.supportedObjectTypes, fallback: entry.fallbackBehavior};
  }
  return {compatible: true, reason: 'CAPABILITY_MATCHED', behavior: entry};
}

export function selectCompatibleBehaviors(manifest) {
  return Object.keys(behaviorRegistry).filter(id => checkBehaviorCompatibility(id, manifest).compatible);
}
export function discoverBehaviors(){return Object.values(behaviorRegistry).map(({id,version,description})=>({id,version,description}));}
export function routeMotion({behaviors=[],custom=false,needs=[]}={}){
 const missing=[...new Set([...needs,...behaviors.map(b=>typeof b==='string'?b:b.behavior)])].filter(id=>!behaviorRegistry[id]);
 return {path:missing.length?'CREATIVE':custom&&behaviors.length?'ADAPTIVE':behaviors.length?'FAST':'CREATIVE',missing,modelCalls:0,reason:missing.length?'Keep original creative intent; implement custom composition':custom?'Compose with custom SVG/React':'Author chooses, never keyword-forced'};
}
function interval(i,v,scene){const at=finite(i.at??v.at??0,'at'),duration=finite(i.duration??1.2,'duration');if(duration<=0||at<v.at||at+duration>(v.end??scene.duration)+1e-8)error('timing outside visual lifetime');return {at,duration,end:at+duration};}
function unique(ids,name){if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!id))error('unique '+name+' required');return ids;}
function objects(v){return [...(v.items??[]),...(v.rows??[])];}
function find(v,id){const o=objects(v).find(x=>x.id===id);if(!o)error('unknown object '+v.id+'/'+id);return o;}
function append(item,frame){item.keyframes=[...(item.keyframes??[]),frame].sort((a,b)=>a.at-b.at);}
export function compileMotionBehaviors(input,facts=[]){
 if(input.behaviors===undefined||input.behaviors.length===0)return input;
 if(!Array.isArray(input.behaviors))error('behaviors must be an array');
 let out=clone(input);const intents=out.behaviors;delete out.behaviors;
 const claims=[],metadata=[],ends=new Map();let owner=-1;
 const claim=(visual,id,property,at,end)=>{
  const geometry=new Set(['layout','x','y','rank','group']);
  if(claims.some(c=>c.owner!==owner&&c.visual===visual&&(c.id===id||c.id==='*'||id==='*')&&(c.property===property||(c.property==='layout'||property==='layout'||c.property==='group'||property==='group')&&geometry.has(c.property)&&geometry.has(property))&&Math.max(c.at,at)<Math.min(c.end,end)-1e-8))error(`conflict ${visual}/${id}.${property}`);
  claims.push({visual,id,property,at,end,owner});
 };
 const count=v=>{let n=0;const walk=x=>{if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(walk);return;}for(const [k,value] of Object.entries(x)){if(k==='keyframes'&&Array.isArray(value))n+=value.length;else if(['focus','camera'].includes(k)&&Array.isArray(value))n+=value.length;else if(k==='focusCamera'&&Array.isArray(value))n+=value.length*3;else walk(value);}};walk(v);return n;};
 for(let index=0;index<intents.length;index++){
  owner=index;const i=intents[index],def=definitions[i?.behavior];if(!def||i.version!==1)error('unknown behavior/version');
  const allowed=new Set(['behavior','version','target','at','duration','after',...def.fields]);for(const k of Object.keys(i))if(!allowed.has(k))error('unknown parameter '+k);
  for(const k of def.required)if(i[k]===undefined)error('missing '+k);
  const v=out.visuals.find(v=>v.id===i.target);if(!v||!def.targets.includes(v.type))error('unsupported/unknown target '+i.target);
  unique(objects(v).map(o=>o.id),'object IDs');
  if(i.after!==undefined){if(!Number.isInteger(i.after)||i.after<0||i.after>=index||!ends.has(i.after))error('after must reference an earlier behavior index');i.at=Math.max(i.at??0,ends.get(i.after));}
  const t=interval(i.behavior==='filter-reflow'?{...i,duration:i.completeAt!==undefined?i.completeAt-(i.at??v.at):(i.duration??2.4)}:i,v,out);ends.set(index,t.end);const before=count(v),b=i.behavior;
  const own=(id,p,at=t.at,end=t.end)=>{
   const o=objects(v).find(x=>x.id===id);if(o?.keyframes?.some(k=>k[p]!==undefined&&Math.max(k.at,at)<Math.min(k.at+(k.duration??.42),end)-1e-8))error('manual track conflict '+id+'.'+p);
   if(o&&(at<o.at||(o.end!==undefined&&end>o.end)))error('behavior outside object lifetime '+id);
   if(p==='focus'&&(v.focus??[]).some(k=>Math.max(k.at,at)<Math.min(k.at+(k.duration??.28),end)-1e-8))error('focus conflict');
   claim(v.id,id,p,at,end);
  };
  if(b==='filter-reflow'){
   // Preserve the Phase 3A implementation and its exact standalone output.
   objects(v).forEach(o=>['layout','opacity','highlight'].forEach(p=>own(o.id,p)));
   const {after,...legacy}=i;const result=compileFilterReflow({...out,behaviors:[legacy]});out=result;metadata.push(...result.motionBehaviors);continue;
  }
  if(b==='compare-transform'){
   const mode=i.mode??'transform';if(!['transform','sequential','side-by-side'].includes(mode))error('comparison mode');
   if(!Array.isArray(i.changes)||!i.changes.length)error('changes required');
   unique(i.changes.map(c=>c.id),'change IDs');
   for(const c of i.changes){
    if(Object.keys(c).some(k=>!['id','from','to','toFactRef','x','y','unit'].includes(k)))error('unknown change field');
    const o=find(v,c.id);if(c.unit!==undefined&&c.unit!==(o.unit??v.unit))error('unit change forbidden');
    if(c.to===undefined&&c.x===undefined&&c.y===undefined)error('change needs a value or position');
    const at=mode==='sequential'?t.at+i.changes.indexOf(c)*t.duration/i.changes.length:t.at,duration=mode==='sequential'?t.duration/i.changes.length:t.duration;
    if(c.to!==undefined){finite(c.to,'to');if(c.from!==undefined&&c.from!==o.value)error('from must match original value');const fact=facts.find(f=>f.id===c.toFactRef);if(o.factRef||c.toFactRef){if(!fact||fact.value!==c.to||(fact.unit??'')!==(o.unit??v.unit??''))error('destination value/unit must match declared fact');}own(o.id,'value');append(o,{at,duration,value:c.to,...(c.toFactRef?{factRef:c.toFactRef}:{})});}
    for(const p of ['x','y'])if(c[p]!==undefined){if(!['model','grouping','illustration'].includes(v.type))error('position transition needs a positional renderer');finite(c[p],p);own(o.id,p);append(o,{at,duration,[p]:c[p]});}
   }
   if(mode==='sequential'){const ids=i.changes.map(c=>c.id),step=t.duration/ids.length;ids.forEach((id,n)=>{const o=find(v,id);o.at=Math.max(o.at,t.at+n*step);o.duration=Math.min(o.duration??.3,step);});}
   // Side-by-side uses the original measured chart layout, never fixed shared pixels.
   if(i.emphasis){unique(i.emphasis,'emphasis');i.emphasis.forEach(id=>find(v,id));own('*','focus');v.focus=[...(v.focus??[]),{at:t.at,duration:.2,targets:i.emphasis},{at:t.end-.2,duration:.2,targets:[]}];}
  }else if(b==='group-classify'){
   if(!['columns','containers'].includes(i.strategy??'containers'))error('layout strategy needs Adaptive custom composition');
   if(!i.assignments||typeof i.assignments!=='object'||Array.isArray(i.assignments))error('assignments required');
   const ids=Object.keys(i.assignments);if(ids.length!==v.items.length||v.items.some(o=>!ids.includes(o.id)))error('declare exactly one group for every item');
   if(v.items.some(o=>o.group||o.x!==undefined||o.y!==undefined||o.keyframes?.length)||v.filterReflow)error('group-classify needs unassigned, layout-owned cards; use a separate visual for reclassification');
   const groups=new Set((v.groups??[]).map(g=>g.id));if(!groups.size||groups.size>3||ids.some(id=>!groups.has(i.assignments[id])))error('unknown group assignment or >3 lanes; use timed panels');
   if(i.releaseAt!==undefined&&(finite(i.releaseAt,'releaseAt')<t.end||i.releaseAt+t.duration>(v.end??out.duration)))error('release outside lifetime');
   for(const o of v.items){own(o.id,'layout');own(o.id,'group');o.keyframes=[{at:t.at,duration:t.duration,group:i.assignments[o.id]}];if(i.releaseAt!==undefined)append(o,{at:i.releaseAt,duration:t.duration,group:undefined});}
   v.classifyMotion={version:1,...t,assignments:clone(i.assignments),releaseAt:i.releaseAt,strategy:i.strategy??'containers'};
   for(const g of v.groups??[]){append(g,{at:t.end-.2,duration:.2,highlight:1});if(t.end+.2<=(v.end??out.duration))append(g,{at:t.end,duration:.2,highlight:0});}
   if(i.releaseAt!==undefined)v.actions=[...(v.actions??[]),{at:i.releaseAt,duration:t.duration,purpose:'group-classify release'}];
   if(i.releaseAt!==undefined)for(const o of v.items)claim(v.id,o.id,'layout',i.releaseAt,i.releaseAt+t.duration);
  }else if(b==='reveal-connect'){
   unique(i.nodes,'nodes');unique(i.edges,'edges');i.nodes.forEach(id=>find(v,id));
   const edges=(v.edges??[]);for(const id of i.edges)if(!edges.some(e=>e.id===id))error('unknown edge '+id);
   const step=t.duration/(i.nodes.length+i.edges.length+1);
   i.nodes.forEach((id,n)=>{const o=find(v,id);own(id,'opacity');if(o.keyframes?.some(k=>k.opacity!==undefined))error('manual reveal conflict');o.at=Math.max(o.at,t.at+n*step);o.duration=Math.min(.35,step);if(o.at+o.duration>t.end)error('node cue outside behavior');});
   i.edges.forEach((id,n)=>{const edge=edges.find(e=>e.id===id);const a=find(v,edge.from),z=find(v,edge.to);edge.at=Math.max(t.at+(i.nodes.length+n)*step,a.at+(a.duration??.35),z.at+(z.duration??.35));edge.duration=Math.min(step,t.end-edge.at);if(edge.duration<=0)error('not enough edge drawing time');edge.labelAt=edge.at+edge.duration;});
   for(const move of i.moves??[]){const o=find(v,move.id);for(const p of ['x','y'])if(move[p]!==undefined){finite(move[p],p);own(o.id,p);append(o,{at:t.at,duration:t.duration,[p]:move[p]});}}
   if(i.focus){unique(i.focus,'focus');for(const id of i.focus)if(!objects(v).some(o=>o.id===id)&&!edges.some(e=>e.id===id))error('unknown relationship focus');own('*','focus');v.focus=[...(v.focus??[]),{at:t.at,duration:.25,targets:i.focus},{at:t.end-.2,duration:.2,targets:[]}];}
   v.connectionFlow=i.flow===true;
  }else if(b==='object-to-data'){
   if((i.transition??'semantic')!=='semantic')error('geometric morph not implemented: use Adaptive custom primitive tracks');
   const dest=out.visuals.find(x=>x.id===i.destination);if(!dest||dest===v||!['bars','line','donut','number'].includes(dest.type))error('data destination must be an existing chart/number');
   if(!Array.isArray(i.mapping)||!i.mapping.length)error('explicit correspondence required');
   const sources=new Set(),targets=new Set();
   for(const m of i.mapping){if(Object.keys(m).some(k=>!['source','mark'].includes(k)))error('mapping is identity only; aggregation must be authored upstream');const source=find(v,m.source),mark=find(dest,m.mark);if(sources.has(source.id)||targets.has(mark.id))error('one-to-one mapping required; declare aggregation as upstream data');sources.add(source.id);targets.add(mark.id);if(source.value!==undefined&&mark.value!==undefined&&(source.value!==mark.value||(source.unit??v.unit)!==(mark.unit??dest.unit)))error('mapping changes data/unit');if(source.factRef&&mark.factRef!==source.factRef)error('mapping loses source fact identity');own(source.id,'opacity');claim(dest.id,mark.id,'opacity',t.at,t.end);append(source,{at:t.at,duration:t.duration*.45,opacity:0});mark.at=Math.max(dest.at,t.at+t.duration*.45);mark.duration=t.duration*.55;if(mark.at+mark.duration>(dest.end??out.duration))error('destination lifetime');}
   if(sources.size!==v.items.length||targets.size!==dest.items.length)error('all source/mark IDs need correspondence');
   v.semanticHandoff={destination:dest.id,transition:'semantic',mapping:clone(i.mapping),...t};
  }else if(b==='focus-explain'){
   if(!Array.isArray(i.steps)||!i.steps.length)error('focus steps required');let cursor=t.at;
   for(const step of i.steps){if(Object.keys(step).some(k=>!['targets','duration','zoom','pan','style'].includes(k)))error('unknown focus field');unique(step.targets,'focus targets');const known=new Set([...objects(v).map(o=>o.id),...(v.edges??[]).map(e=>e.id)]);if(step.targets.some(id=>!known.has(id)))error('unknown focus target');const duration=finite(step.duration??t.duration/i.steps.length,'step duration');if(duration<.4||cursor+duration>t.end+1e-8)error('focus timing');const zoom=finite(step.zoom??1,'zoom');if(zoom<1||zoom>1.18)error('focus zoom must be 1..1.18');if(step.pan&&step.pan.some(n=>!Number.isFinite(n)||Math.abs(n)>.08)||step.pan&&step.pan.length!==2)error('pan is a bounded normalized pair');if(step.style&&!['highlight','spotlight','magnifier'].includes(step.style))error('focus style');own('*','focus',cursor,cursor+duration);v.focus=[...(v.focus??[]),{at:cursor,duration:.2,targets:step.targets},{at:cursor+duration-.2,duration:.2,targets:[]}];
    // Dimming alone is a no-op for a single object. Use each renderer's existing highlight.
    for(const id of step.targets){const object=objects(v).find(o=>o.id===id);if(!object)continue;own(id,'highlight',cursor,cursor+duration);for(const o of object.cells??[object]){append(o,{at:cursor,duration:.2,highlight:1});append(o,{at:cursor+duration-.2,duration:.2,highlight:0});}}
    if(zoom>1||step.pan){claim(v.id,'*','camera',cursor,cursor+duration);if(v.camera?.length)error('manual camera conflict');v.focusCamera=[...(v.focusCamera??[]),{at:cursor,duration,zoom,pan:step.pan??[0,0],style:step.style??'highlight'}];}
    cursor+=duration;
   }
  }
  v.actions=[...(v.actions??[]),{at:t.at,duration:t.duration,purpose:b}];
  metadata.push({behavior:b,version:1,target:v.id,at:t.at,end:t.end,generatedKeyframes:Math.max(0,count(v)-before),exportPolicy:'per-object native capability; otherwise original scene clip',transitionKind:b==='object-to-data'?'semantic':undefined});
 }
 out.motionBehaviors=metadata;out.motionClaims=claims;return out;
}
export function focusCameraAt(cues,time){let zoom=1,x=0,y=0;for(const c of cues??[]){if(time<c.at||time>=c.at+c.duration)continue;const p=Math.min(1,(time-c.at)/.2,(c.at+c.duration-time)/.2);const k=Math.max(0,p*p*(3-2*p));zoom=1+(c.zoom-1)*k;x=c.pan[0]*k;y=c.pan[1]*k;}return {zoom,x,y};}

// Measured adapters provide card geometry. Parallel non-crossing lanes; no hidden teleport.
export function classifyPosition(program,id,time,metrics){
 const {groupWidth,columns,cardHeight,headerHeight,rowOffsets,staging}=metrics;
 const group=program.assignments[id],groupIndex=metrics.groupIds.indexOf(group),ids=metrics.itemIds.filter(k=>program.assignments[k]===group),rank=ids.indexOf(id);
 const x=(groupIndex%columns+.5)*groupWidth;
 const sourceY=cardHeight/2+rank*(cardHeight+16),targetY=staging+rowOffsets[Math.floor(groupIndex/columns)]+headerHeight+cardHeight/2+rank*(cardHeight+16);
 let p=Math.max(0,Math.min(1,(time-program.at)/program.duration));p=p*p*(3-2*p);
 if(program.releaseAt!==undefined&&time>=program.releaseAt){let q=Math.max(0,Math.min(1,(time-program.releaseAt)/program.duration));p=1-q*q*(3-2*q);}
 return {x,y:sourceY+(targetY-sourceY)*p,progress:p};
}

// Optional continuous-canvas handoff; preserves the six registered scene behaviors.
export {compileHandoffTrack,sampleHandoffTrack} from './continuous-quality.mjs';
