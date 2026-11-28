// Shared, deterministic rank-space motion. Pixels/fonts/colors belong to template adapters.
const clone=x=>structuredClone(x);
const fail=message=>{throw Error('FILTER_REFLOW: '+message);};
const finite=(n,name)=>{if(!Number.isFinite(n))fail(name+' must be finite');return n;};
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const allowed=new Set(['behavior','version','target','remove','at','duration','inspectAt','highlightAt','removeAt','reflowAt','completeAt','inspect','highlight','maxRows']);

export function compileFilterReflow(scene) {
  if(scene.behaviors===undefined)return scene;
  if(!Array.isArray(scene.behaviors))fail('behaviors must be an array');
  if(!scene.behaviors.length)return scene;
  if(!Array.isArray(scene.visuals))fail('scene needs visuals');
  const out=clone(scene),seen=new Set(),metadata=[];
  for(const intent of out.behaviors) {
    if(!intent||typeof intent!=='object')fail('behavior must be an object');
    if(intent.behavior!=='filter-reflow'||intent.version!==1)fail('unsupported behavior/version');
    for(const key of Object.keys(intent))if(!allowed.has(key))fail('unknown parameter '+key);
    if(seen.has(intent.target))fail('one behavior per target; compose separate visuals for repeated filtering');seen.add(intent.target);
    const index=out.visuals.findIndex(v=>v.id===intent.target);if(index<0)fail('unknown target '+intent.target);
    const visual=out.visuals[index];if(!['table','grouping'].includes(visual.type))fail('target must be table or grouping');
    const objects=visual.type==='table'?visual.rows:visual.items;
    if(!Array.isArray(objects)||!objects.length)fail('target needs rows/items');
    const ids=objects.map(r=>r.id);if(ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length)fail('duplicate/empty object ID');
    if(!Array.isArray(intent.remove)||new Set(intent.remove).size!==intent.remove.length||intent.remove.some(id=>!ids.includes(id)))fail('remove must contain unique existing IDs');
    if((visual.tableSteps?.length)||visual.filterReflow)fail('target already has a filter/sort program');
    if(visual.type==='grouping'&&objects.some(item=>!item.group||item.x!==undefined||item.y!==undefined||item.keyframes?.some(k=>['group','x','y'].some(p=>k[p]!==undefined))))fail('group filtering needs stable group membership and layout-owned positions');
    for(const key of ['inspect','highlight'])if(intent[key]!==undefined&&typeof intent[key]!=='boolean')fail(key+' must be boolean');
    const at=finite(intent.at??visual.at??0,'at'),duration=finite(intent.duration??2.4,'duration');
    if(duration<0.4||at<(visual.at??0))fail('duration >= .4s and at >= visual.at required');
    const complete=finite(intent.completeAt??at+duration,'completeAt');
    const phases={inspect:finite(intent.inspectAt??at,'inspectAt'),highlight:finite(intent.highlightAt??at+duration*.20,'highlightAt'),remove:finite(intent.removeAt??at+duration*.40,'removeAt'),reflow:finite(intent.reflowAt??at+duration*.70,'reflowAt'),complete};
    if(!(at<=phases.inspect&&phases.inspect<=phases.highlight&&phases.highlight<=phases.remove&&phases.remove<phases.reflow&&phases.reflow<complete&&complete<=(visual.end??scene.duration)))fail('phases must be ordered within target/scene lifetime');
    const maxRows=intent.maxRows??6;if(!Number.isInteger(maxRows)||maxRows<1||maxRows>8)fail('maxRows must be 1..8');
    const pages=Math.ceil(objects.length/maxRows),window=complete-at;
    // Explicit narration anchors describe one page. Do not silently retime speech for pagination.
    if(pages>1&&['inspectAt','highlightAt','removeAt','reflowAt','completeAt'].some(k=>intent[k]!==undefined))fail('explicit phase anchors require <=maxRows objects; author separately timed pages');
    if(window/pages<.4)fail('not enough time for readable paginated filtering');
    const result=[];
    for(let page=0;page<pages;page++) {
      const batch=objects.slice(page*maxRows,(page+1)*maxRows),batchIds=batch.map(r=>r.id),remove=intent.remove.filter(id=>batchIds.includes(id)),keep=batchIds.filter(id=>!remove.includes(id));
      const start=at+page*window/pages;
      const p=Object.fromEntries(Object.entries(phases).map(([key,time])=>[key,start+(time-at)/pages]));
      const v=clone(visual);v.id=page?`${visual.id}-page-${page+1}`:visual.id;
      if(pages>1){v.at=page?start:visual.at;v.end=page<pages-1?at+(page+1)*window/pages:visual.end;
        if(visual.type==='table')v.rows=batch;else v.items=batch;
        for(const header of [...(v.columns??[]),...(v.groups??[])])header.at=Math.max(header.at??0,v.at);
        for(const obj of batch){obj.at=Math.max(obj.at??0,v.at);for(const cell of obj.cells??[])cell.at=Math.max(cell.at??0,v.at);}
      }
      const ranks=list=>Object.fromEntries(list.map((r,i)=>[r.id,visual.type==='grouping'?list.slice(0,i).filter(x=>x.group===r.group).length:i]));
      const before=ranks(batch),after=ranks(batch.filter(r=>!remove.includes(r.id)));
      const tracks=batch.map(row=>({id:row.id,removed:remove.includes(row.id),keyframes:remove.includes(row.id)?[
        {at:p.remove,rank:before[row.id],opacity:1},{at:p.reflow,rank:before[row.id],opacity:0}
      ]:[{at:p.reflow,rank:before[row.id],opacity:1},{at:p.complete,rank:after[row.id],opacity:1}]}));
      v.filterReflow={version:1,phases:p,tracks,finalIds:keep,page:page+1,pages};
      // Retain existing canonical timing hooks, so Phase 2A samples intermediate arcs.
      v.actions=[...(v.actions??[]),...['highlight','remove','reflow'].map((stage,i,a)=>({at:p[stage],duration:p[a[i+1]??'complete']-p[stage],purpose:`filter-reflow ${stage}`}))];
      if(visual.type==='table'){
        v.tableSteps=[{at:p.remove,duration:p.complete-p.remove,rows:keep}];
        if(intent.inspect===true)v.scan=[...(v.scan??[]),...batch.map((r,i)=>({row:r.id,at:p.inspect+(p.highlight-p.inspect)*i/batch.length,duration:(p.highlight-p.inspect)/batch.length,status:remove.includes(r.id)?'warn':'ok'}))];
        if(intent.highlight!==false)for(const row of v.rows.filter(r=>remove.includes(r.id)))for(const cell of row.cells){
          cell.keyframes=[...(cell.keyframes??[]),{at:p.highlight,duration:Math.max(0,p.remove-p.highlight),highlight:1}].sort((a,b)=>a.at-b.at);
        }
      }else if(intent.highlight!==false)for(const item of v.items.filter(r=>remove.includes(r.id)))item.keyframes=[...(item.keyframes??[]),{at:p.highlight,duration:Math.max(0,p.remove-p.highlight),highlight:1}].sort((a,b)=>a.at-b.at);
      result.push(v);
      if(page&&out.director?.beats)out.director.beats.push({at:start,reveal:[v.id],why:'Continue readable page of the declared filter-reflow operation'});
    }
    out.visuals.splice(index,1,...result);
    if(pages>1&&out.regions?.length) {
      const region=out.regions.find(r=>r.visual===visual.id);if(region)out.regions.push(...result.slice(1).map(v=>({...region,visual:v.id})));
    }
    const generatedTracks=result.reduce((n,v)=>n+v.filterReflow.tracks.reduce((s,t)=>s+t.keyframes.length,0),0);
    const generatedHighlights=intent.highlight===false?0:objects.filter(o=>intent.remove.includes(o.id)).reduce((n,o)=>n+(visual.type==='table'?o.cells.length:1),0);
    metadata.push({target:intent.target,behavior:'filter-reflow',version:1,originalIds:ids,removedIds:[...intent.remove],finalIds:ids.filter(id=>!intent.remove.includes(id)),pages,generatedKeyframes:generatedTracks+generatedHighlights});
  }
  delete out.behaviors;out.motionBehaviors=metadata;
  if(out.director?.beats)out.director.beats.sort((a,b)=>a.at-b.at);
  return out;
}

export function filterRowState(visual,time,id) {
  const track=visual.filterReflow?.tracks.find(t=>t.id===id);if(!track)return null;
  const [a,b]=track.keyframes;const p=ease((time-a.at)/(b.at-a.at));
  return {rank:a.rank+(b.rank-a.rank)*p,opacity:a.opacity+(b.opacity-a.opacity)*p,lateral:0,removed:track.removed&&time>=a.at};
}
export function filterTableRows(visual,time) {
  return (visual.rows??[]).map(row=>({row,...filterRowState(visual,time,row.id)}));
}
