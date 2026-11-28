import fs from 'node:fs';import path from 'node:path';import {configureVideoTemp} from './video-workspace.mjs';
for(const kind of ['synthetic','template-chart']){
 const source='videos/2026-11-21-phase4a-'+kind,raw=JSON.parse(fs.readFileSync(source+'/config/chart-plan.json','utf8'));
 const ws=configureVideoTemp(process.cwd(),'2026-11-21-phase4a-complex-'+kind);if(fs.existsSync(ws.base+'/config/chart-plan.json'))throw Error('Preserve existing complex fixture');
 const group=structuredClone(raw.scenes.find(s=>s.id==='classify').visuals[0]);group.items.push({...group.items[0],id:'d',label:'Bộ nhớ dự phòng'},{...group.items[1],id:'e',label:'Gói điều khiển'});group.groups.push({id:'control',label:'Điều khiển',at:0});
 const comparison=structuredClone(raw.scenes.find(s=>s.id==='focus-compose'));
 const original={...raw.scenes[0].visuals[0],preferredHeight:90,stage:{height:90,nodes:[]}};
 const s={...comparison,id:'complex',start:0,duration:6,title:'Nhiều đối tượng cùng tiến triển',visuals:[original,group,...comparison.visuals],behaviors:[{behavior:'group-classify',version:1,target:group.id,at:.4,duration:1.3,releaseAt:4.1,assignments:{a:'power',b:'signal',c:'control',d:'power',e:'signal'}},...comparison.behaviors]};
 s.director={...s.director,beats:[{at:0,reveal:s.visuals.map(v=>v.id),why:'Establish original SVG and all objects'},{at:1.4,reveal:[group.id,...comparison.visuals.map(v=>v.id)],why:'Independent comparison and classification'},{at:4.1,reveal:[group.id],why:'Restore object distribution'}]};
 const p={...raw,scenes:[s]},put=(f,v)=>{const dest=ws.base+'/'+f;fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,typeof v==='string'?v:JSON.stringify(v,null,2));};
 const {resolvePlan}=await import('../src/templates/creative/'+kind+'/timing.mjs');
 put('config/chart-plan.json',p);put('config/chart-resolved.json',resolvePlan(p,{}));put('config/chart-preparation.json',{demo:true,audioFile:null,scenes:1});put('config/chart-subtitles.json',[]);put('config/capcut.json',{renders:[],scenes:[{start:0,media:'public/rendered/complex.mp4',renderMode:'remotion'}],theory:[]});
 for(const f of ['src/ChartRoot.tsx','src/generatedAssets.ts','src/visuals/index.tsx'])put(f,fs.readFileSync(source+'/'+f,'utf8'));
 put('template.txt','creative/'+kind);put('audio.txt','voice-only');console.log(ws.slug);
}
