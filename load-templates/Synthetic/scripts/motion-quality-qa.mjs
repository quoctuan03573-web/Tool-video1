import {BOUNDARY_KINDS} from '../src/motion/continuous-quality.mjs';
export const MOTION_QA_VERSION='1.0.0';
/** Input must be renderer/DOM observations, not a plan masquerading as pixels. */
export function analyzeMotionBoundary(frames,{boundary={},fps=30,maxStepPx=70,maxOpacityStep=.24,maxAccelerationPx=28,retainedIds=[]}={}){
 const findings=[];const add=(rule,object,frame,detail)=>findings.push({rule,object,frame,detail});
 if(frames.length<7||frames.some(f=>f.evidenceSource!=='ACTUAL_DOM'))return {status:'BLOCKED',findings:[{rule:'REAL_SEVEN_FRAME_EVIDENCE_REQUIRED'}]};
 for(let i=1;i<frames.length;i++)if(frames[i].frame!==frames[i-1].frame+1)add('FRAME_GAP_OR_DUPLICATE','timeline',frames[i].frame,'Expected consecutive frame numbers');
 const maps=frames.map(f=>new Map(f.elements.filter(e=>e.visible!==false).map(e=>[e.id,e])));
 for(let i=1;i<frames.length;i++){
  const old=maps[i-1],now=maps[i];
  for(const id of retainedIds)if(old.has(id)&&!now.has(id))add('PERSISTENT_OBJECT_RESET',id,frames[i].frame,'Object disappeared without a retire event');
  for(const [id,a]of old){const b=now.get(id);if(!b)continue;
   if(a.role==='background'&&b.backgroundPhase<a.backgroundPhase)add('BACKGROUND_PHASE_RESET',id,frames[i].frame,'Absolute paper phase went backwards');
   if(a.role==='background'&&a.color&&b.color&&a.color!==b.color)add('BACKGROUND_FLASH',id,frames[i].frame,'Paper color changed');
   if(Math.abs((a.opacity??1)-(b.opacity??1))>maxOpacityStep)add('OPACITY_DISCONTINUITY',id,frames[i].frame,'One-frame alpha jump');
   if(a.role==='subtitle'&&a.box&&b.box&&['x','y','width','height'].some(k=>Math.abs(a.box[k]-b.box[k])>1))add('SUBTITLE_PLATE_REFLOW',id,frames[i].frame,'Subtitle region changed geometry');
   if(a.box&&b.box){const dx=b.box.x-a.box.x,dy=b.box.y-a.box.y;
    if(Math.hypot(dx,dy)>maxStepPx)add('OBJECT_TELEPORT',id,frames[i].frame,`step=${Math.hypot(dx,dy).toFixed(2)}px`);
    if(i>1&&a.role!=='subtitle'){const p=maps[i-2].get(id);if(p?.box){const acc=Math.hypot(dx-(a.box.x-p.box.x),dy-(a.box.y-p.box.y));if(acc>maxAccelerationPx)add('VELOCITY_DISCONTINUITY',id,frames[i].frame,`acceleration=${acc.toFixed(2)}px/frame²`);}}
   }
   if(a.rotation!==undefined&&Math.abs(a.rotation-b.rotation)>8)add('ROTATION_RESET',id,frames[i].frame,'One-frame rotation discontinuity');
   if(a.scale!==undefined&&Math.abs(a.scale-b.scale)>(b.role==='decoration'&&b.motionIntent==='underline-reveal'?.2:.085))add('SCALE_RESET',id,frames[i].frame,'Scale changed discontinuously');
   if(a.pathPoints&&b.pathPoints){const jump=Math.max(...a.pathPoints.map((p,j)=>Math.hypot(p.x-b.pathPoints[j].x,p.y-b.pathPoints[j].y)));if(jump>maxStepPx)add('CONNECTOR_JUMP',id,frames[i].frame,`path delta=${jump}`);}
   if(a.role==='title'&&a.contentId!==b.contentId&&!b.hasHandoff)add('HARD_TITLE_REPLACEMENT',id,frames[i].frame,'Semantic title changed without an outgoing/context handoff');
  }
 }
 return {version:MOTION_QA_VERSION,status:findings.length?'FAIL':'PASS',boundary:{...boundary,kinds:(boundary.kinds??[]).filter(k=>BOUNDARY_KINDS.includes(k))},fps,frames:frames.map(f=>f.frame),findings};
}

export function auditMotionSampleSet(boundaries){
 const failed=boundaries.filter(b=>b.status!=='PASS');
 return {status:failed.length?'FAIL':'PASS',boundaries:boundaries.length,failed:failed.length,
  limitation:'Technical continuity on sampled boundaries only. Creativity, staging and phone readability require separate visual review.'};
}
