// Optional continuous-canvas primitives. No renderer, theme, template IDs or AI calls.
export const MOTION_QUALITY_VERSION = '1.0.0';
/** Shared lifecycle extension. Template renderers own appearance, never timeline state. */
export function compilePersistentWorkspace(plan){
 const w=plan.workspace;if(plan.orchestrationMode!=='continuous-canvas'||!w)throw Error('Explicit continuous workspace required');
 if(w.version!==1||!Array.isArray(w.objects)||!Array.isArray(w.phases))throw Error('Unsupported workspace contract');
 if(w.transitions?.length||plan.scenes?.some(s=>s.transition))throw Error('Continuous workspace forbids page transitions');
 const ids=new Set(),duration=plan.duration;
 if(!Number.isFinite(duration)||duration<=0)throw Error('Workspace duration required');
 const objects=w.objects.map(o=>{
  if(!o.id||ids.has(o.id))throw Error('Stable unique object ID required');ids.add(o.id);
  if(!o.renderer||!o.role||!Number.isFinite(o.create)||o.create<0||o.retire!==undefined&&o.retire<=o.create)throw Error('Invalid object lifecycle '+o.id);
  const initial={x:0,y:0,width:100,height:100,scale:1,rotation:0,opacity:1,reveal:1,...o.initial};
  const properties=new Set([...Object.keys(initial),...(o.events??[]).flatMap(e=>Object.keys(e.to??{}))]),tracks={};
  for(const key of properties){if(!Number.isFinite(initial[key]))throw Error('Numeric initial state required '+o.id+'.'+key);
   tracks[key]=compileHandoffTrack(initial[key],(o.events??[]).filter(e=>key in e.to).map(e=>{if(e.start<o.create||e.end>(o.retire??duration)||!e.reason?.trim())throw Error('Invalid semantic event '+o.id);return {start:e.start,end:e.end,to:e.to[key]};}));}
  return {...o,tracks};
 });
 for(const o of objects)for(const ref of o.references??[])if(!ids.has(ref))throw Error('Unknown object reference '+ref);
 for(const p of w.phases)if(!p.id||!p.title||!Number.isFinite(p.start)||p.start<0)throw Error('Invalid semantic phase');
 for(const o of objects)for(const e of o.events??[]){if(e.axisMax!==undefined&&!e.explanation)throw Error('Axis scale change needs explanation');}
 return {duration,objects,phases:w.phases};
}
export function evaluatePersistentWorkspace(compiled,time){
 return compiled.objects.filter(o=>time>=o.create&&time<(o.retire??Infinity)).map(o=>({...o,state:Object.fromEntries(Object.entries(o.tracks).map(([key,track])=>[key,sampleHandoffTrack(track,time).value]))}));
}
export function workspaceCheckpoint(plan,start,end){
 compilePersistentWorkspace(plan);
 const objects=plan.workspace.objects.filter(o=>o.create<end&&(o.retire??Infinity)>start).map(o=>({...o,events:(o.events??[]).filter(e=>e.start<end)}));
 const phases=plan.workspace.phases.filter((p,i,all)=>p.start<end&&(all[i+1]?.start??Infinity)>start-.8);
 return {version:1,start,end,background:plan.workspace.background,objects,phases,facts:(plan.facts??[]).filter(f=>objects.some(o=>(o.factRefs??[]).includes(f.id)))};
}
export const BOUNDARY_KINDS = ['sentence','subtitle','logical-scene','technical-clip','visual-event'];
export const smooth = x => {const p=Math.max(0,Math.min(1,x));return p*p*p*(10+p*(-15+6*p));};

function sampleSegment(s,t){
  if(t>=s.end)return {value:s.to,velocity:0};
  const d=s.end-s.start,u=Math.max(0,(t-s.start)/d);
  const a=2*u**3-3*u*u+1,b=u**3-2*u*u+u,c=-2*u**3+3*u*u;
  return {value:a*s.from+b*d*s.velocity+c*s.to,
    velocity:((6*u*u-6*u)*s.from+(3*u*u-4*u+1)*d*s.velocity+(-6*u*u+6*u)*s.to)/d};
}
export function compileHandoffTrack(initial,events=[]){
  if(!Number.isFinite(initial))throw Error('Motion initial value must be finite');
  const result=[];
  for(const e of [...events].sort((a,b)=>a.start-b.start)){
    if(![e.start,e.end,e.to].every(Number.isFinite)||e.start<0||e.end<=e.start)throw Error('Motion event requires finite start < end and target');
    if(result.at(-1)?.start===e.start)throw Error('Ambiguous simultaneous property events');
    const previous=result.at(-1),state=previous?sampleSegment(previous,e.start):{value:initial,velocity:0};
    result.push({...e,from:state.value,velocity:state.velocity});
  }
  return {initial,segments:result};
}
export function sampleHandoffTrack(track,t){
  let s;for(const e of track.segments){if(e.start>t)break;s=e;}
  return s?sampleSegment(s,t):{value:track.initial,velocity:0};
}
export const motionValue=(initial,events,t)=>sampleHandoffTrack(compileHandoffTrack(initial,events),t).value;
export function cueWeight(cue,t,fade=.55){
  if(!cue||t<cue.start||t>cue.end)return 0;
  return Math.min(smooth((t-cue.start)/fade),smooth((cue.end-t)/fade));
}
export function contentHandoff(cues,t,duration=.6){
  let index=-1;for(let i=0;i<cues.length;i++)if(t>=cues[i].start)index=i;
  if(index<0)return {current:null,previous:null,index,progress:0,localTime:0};
  const current=cues[index],localTime=t-current.start;
  return {current,previous:index>0&&localTime<duration?cues[index-1]:null,index,
    progress:smooth(localTime/duration),localTime};
}
export function titleMotion(kind,time,wordIndex=0){
  const delay=kind==='main'?wordIndex*.055:kind==='summary'?wordIndex*.025:wordIndex*.018;
  const p=smooth((time-delay)/.64);
  return {reveal:p,translateY:(1-p)*(kind==='main'?30:kind==='hypothesis'?14:20),
    underline:smooth((time-.18)/.7),badgeScale:.88+.12*smooth(time/.5),
    emphasis:kind==='summary'?1+.025*Math.sin(Math.PI*smooth(time/1.2)):1};
}
// A word interval stays authoritative. Only the *plate/text hold* bridges a short
// pause; no new word timestamps or artificial highlights are synthesized.
export function selectStableSubtitle(segments,t,holdGap=.6){
  for(let i=0;i<segments.length;i++){
    const s=segments[i],next=segments[i+1];
    const end=Math.min(next?.start??s.end,s.end+holdGap);
    if(t>=s.start&&t<end)return s;
  }
  return null;
}
export function classifyBoundaries({words=[],subtitles=[],phases=[],clips=[],events=[]}){
  const map=new Map();
  const add=(time,kind,id)=>{if(!Number.isFinite(time)||time<0)return;const key=time.toFixed(6);
    const b=map.get(key)??{time,kinds:[],references:[]};if(!b.kinds.includes(kind))b.kinds.push(kind);b.references.push(id);map.set(key,b);};
  words.forEach((w,i)=>{if(/[.!?…][”"')]*$/.test(w.word??w.text??''))add(w.end,'sentence',`word-${i}`);});
  subtitles.forEach(s=>add(s.start,'subtitle',s.id));phases.forEach(s=>add(s.start,'logical-scene',s.id));
  clips.forEach(s=>add(s.start,'technical-clip',s.id));events.forEach(s=>{add(s.start,'visual-event',s.id);if(s.end!==undefined)add(s.end,'visual-event',s.id);});
  return [...map.values()].sort((a,b)=>a.time-b.time);
}
// Semantic inputs rather than hypothesis ordinals. Authors may override any
// choice with custom SVG/React; this is a small director, not a preset catalog.
export function directVisualIntent({meaning='',relation='positive',secondaryAddsInformation=true,primaryExplains=false}={}){
  const text=meaning.toLocaleLowerCase('vi');
  const grammar=/rủi ro|risk|lo ngại/.test(text)?'risk-balance':/dễ sử dụng|ease of use|thao tác/.test(text)?'interaction-simplify':/niềm tin|trust/.test(text)?'expectation-bridge':/xã hội|social|cộng đồng/.test(text)?'influence-network':/hữu ích|usefulness|tiết kiệm/.test(text)?'efficiency-flow':'relationship-focus';
  return {grammar,relation,secondary:secondaryAddsInformation&&!primaryExplains?'purposeful-support':'omit',
    priorities:['title','primary-focus','support'],schedule:{title:0,primary:.18,support:.55},persistentIdentity:true};
}
export function motionQualityCapabilities(mode='scene-based'){
  return {supported:true,version:MOTION_QUALITY_VERSION,optIn:true,enabled:mode==='continuous-canvas',
    absoluteTime:true,punctuationResets:false,handoff:'sampled-state-and-velocity',titleGrammar:true,
    adaptiveLayout:true,stableSubtitleRegion:true,boundarySampling:[-3,-2,-1,0,1,2,3],subjectiveReviewRequired:true};
}
