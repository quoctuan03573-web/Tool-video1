/** Browser-safe policy shared by runtime and the Node preflight. No random mode substitution. */
export function secondaryFamily(mode){
  // Count the visible readable recipe, not obsolete mask/scale names.
  return mode==='instant'?'static':['stagger','cascade','alternating-in'].includes(mode)?'stagger':
    mode==='label-first'?'hierarchy':mode==='rail-in'?'rail':
    ['scale','reveal-center','iris-reveal','bracket-in'].includes(mode)?'outline':
    ['unfold-down','unfold-right','line-reveal'].includes(mode)?'edge':'slide';
}
export function auditSecondaryDiversity(briefs){
  const ordered=briefs.flatMap((scene,index)=>(scene.secondaryPlan??[]).map(p=>({...p,sceneId:scene.id,sceneIndex:index,at:scene.startFrame+p.startFrame,family:secondaryFamily(p.mode)}))).sort((a,b)=>a.at-b.at||a.sceneIndex-b.sceneIndex||a.id.localeCompare(b.id));
  const violations=[];
  const summarize=(blocks,scope)=>{
    const animated=blocks.filter(p=>p.mode!=='instant'),counts={};
    for(const p of animated)counts[p.family]=(counts[p.family]??0)+1;
    const required=animated.length>=12?5:animated.length>=8?4:animated.length>=6?3:animated.length>=3?2:0;
    if(Object.keys(counts).length<required)violations.push({scope,code:'family-count',message:`${scope}: ${animated.length} animated supporting blocks require ${required} families; found ${Object.keys(counts).join(', ')||'none'}. Opening effects cannot substitute for body variety.`});
    const limit=animated.length>=8?.4:.6;
    if(animated.length>=5)for(const [family,count] of Object.entries(counts))if(count/animated.length>limit)violations.push({scope,code:'dominant-family',message:`${scope}: ${family} covers ${count}/${animated.length} supporting blocks; maximum ${Math.round(limit*100)}%. Change the actual plan and JSX by role, not just one token effect.`});
    let previous='',run=[];const longest={};
    for(const p of animated){run=p.family===previous?[...run,p]:[p];previous=p.family;longest[p.family]=Math.max(longest[p.family]??0,run.length);if(run.length===(animated.length>=8?3:4))violations.push({scope,code:'family-run',message:`${scope}: ${run.length} consecutive ${p.family} entrances (${run.map(x=>x.sceneId+'/'+x.id).join(', ')}). Use a different suitable family; direction aliases are still the same family.`});}
    return {blocks:blocks.length,animatedBlocks:animated.length,requiredFamilies:required,familyCounts:counts,longestRuns:longest};
  };
  const full=summarize(ordered,'whole-video'),body=summarize(ordered.filter(p=>p.sceneIndex>0),'body-only');
  return {ok:violations.length===0,full,body,ordered,violations};
}
export function assertSecondaryDiversity(briefs){
  const report=auditSecondaryDiversity(briefs);
  if(!report.ok)throw Error('Supporting content diversity failed: '+report.violations.map(v=>v.message).join(' '));
  return report;
}
