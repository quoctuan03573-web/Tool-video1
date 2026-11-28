import fs from 'node:fs';import path from 'node:path';import {configureVideoTemp} from './video-workspace.mjs';
const kind=process.argv[2];if(!['synthetic','template-chart'].includes(kind))throw Error('template');
const ws=configureVideoTemp(process.cwd(),'2026-11-21-phase4b-native-'+kind),source='videos/phase3a-'+kind;
if(fs.existsSync(ws.base+'/config/chart-plan.json'))throw Error('Preserve existing native smoke');
const put=(f,v)=>{const p=ws.base+'/'+f;fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof v==='string'?v:JSON.stringify(v,null,2));};
for(const f of ['src/ChartRoot.tsx','src/visuals/index.tsx','src/generatedAssets.ts','config/chart-preparation.json','config/chart-subtitles.json','template.txt','audio.txt'])put(f,fs.readFileSync(source+'/'+f,'utf8'));
const raw=JSON.parse(fs.readFileSync(source+'/config/chart-plan.json','utf8'));raw.scenes[0].behaviors[0].inspect=false;
const {resolvePlan}=await import('../src/templates/creative/'+kind+'/timing.mjs');const resolved=resolvePlan(raw,{});
put('config/chart-plan.json',raw);put('config/chart-resolved.json',resolved);put('config/capcut.json',{exportStrategy:'NATIVE_PREFERRED',sceneAssetCache:{mode:'on'},renders:raw.scenes.map(s=>({entry:'src/ChartRoot.tsx',compositionId:'ChartScene',inputProps:{sceneId:s.id},output:'public/rendered/'+s.id+'.mp4'})),scenes:raw.scenes.map(s=>({start:s.start,media:'public/rendered/'+s.id+'.mp4',renderMode:'remotion'})),theory:[]});console.log(ws.base);
