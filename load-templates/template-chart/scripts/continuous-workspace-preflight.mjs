import {compilePersistentWorkspace} from '../src/motion/continuous-quality.mjs';
export function continuousWorkspacePreflight(plan){
 const start=performance.now(),findings=[];const add=(code,message)=>findings.push({severity:'ERROR',category:'continuous-workspace',code,message});
 try{compilePersistentWorkspace(plan);}catch(e){add('WORKSPACE_CONTRACT',e.message);}
 if(plan.width!==1080||plan.height!==1920||plan.fps!==30)add('WORKSPACE_RENDER_BOUNDS','Current continuous adapters support 1080×1920 at 30 fps');
 let cursor=0;for(const clip of plan.scenes??[]){const start=Math.round(clip.start*plan.fps),frames=Math.round(clip.duration*plan.fps);if(start!==cursor||frames<=0||Math.abs(clip.start*plan.fps-start)>.001)add('CLIP_GAP_OR_DUPLICATE','Technical clips must cover consecutive integer frame intervals');cursor=start+frames;}
 if(cursor!==Math.round(plan.duration*plan.fps))add('CLIP_COVERAGE','Technical clips must cover the full composition');
 const primary=plan.workspace?.objects?.filter(o=>o.role==='primary')??[];
 if(!primary.length)add('PRIMARY_REQUIRED','Continuous canvas requires a primary visual');
 const meaningful=primary.flatMap(o=>(o.events??[]).filter(e=>Object.keys(e.to??{}).some(k=>!['opacity','scale'].includes(k))));
 if(meaningful.length<3)add('ACTIVE_PRIMARY_REQUIRED','At least three narrated constructive/transform/reflow updates are required; opacity/scale alone are insufficient');
 for(const phase of plan.workspace?.phases??[]){if(!phase.title?.trim())add('TITLE_REQUIRED','Each authored content phase needs a title');if(!phase.semanticDirection||phase.semanticDirection.timebase!=='absolute')add('DIRECTION_REQUIRED','Explicit primary/secondary coordination must use the shared director absolute timebase');}
 for(const o of plan.workspace?.objects??[]){if(o.data?.series){for(const item of o.data.series){if(!(plan.facts??[]).some(f=>(o.factRefs??[]).includes(f.id)&&f.value===item.value&&f.provenance))add('FACT_INTEGRITY','Series values must retain declared source facts and provenance');if(item.value>o.data.axisMax||item.value<0)add('AXIS_DATA_RANGE','Unsupported data range for current percentage adapter');}}}
 return {version:'1.0.0',passed:findings.length===0,durationMs:performance.now()-start,counts:{total:findings.length,errors:findings.length,warnings:0,infos:0},findings};
}
