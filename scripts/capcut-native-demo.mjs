import fs from 'node:fs';
import path from 'node:path';
import {configureVideoTemp} from './video-workspace.mjs';
import {prepareNativeExport} from './capcut-native-prepare.mjs';
const root=process.cwd();
for(const kind of ['synthetic','template-chart'])for(const mode of ['LEGACY','HYBRID','NATIVE_PREFERRED']){
  const slug=`phase3b-${kind}-${mode.toLowerCase().replaceAll('_','-')}`;
  if(process.argv[2]&&process.argv[2]!==slug)continue;
  const ws=configureVideoTemp(root,slug),source=path.join(root,'videos','phase3a-'+kind);
  if(fs.existsSync(path.join(ws.base,'draft_content.json')))throw Error('Demo already exported: '+slug);
  for(const rel of ['src/ChartRoot.tsx','src/visuals/index.tsx','src/generatedAssets.ts','config/chart-preparation.json','config/chart-subtitles.json','audio.txt','template.txt']){
    const p=path.join(ws.base,rel);fs.mkdirSync(path.dirname(p),{recursive:true});if(fs.existsSync(path.join(source,rel)))fs.copyFileSync(path.join(source,rel),p);
  }
  const raw=JSON.parse(fs.readFileSync(path.join(source,'config/chart-plan.json'),'utf8'));
  // All three modes use this same input. Inspection-color choreography stays a tested fallback.
  raw.scenes[0].behaviors[0].inspect=false;
  const {resolvePlan}=await import(`../src/templates/creative/${kind}/timing.mjs`);
  const resolved=resolvePlan(raw,{});
  const put=(rel,v)=>fs.writeFileSync(path.join(ws.base,rel),JSON.stringify(v,null,2));
  put('config/chart-plan.json',raw);put('config/chart-resolved.json',resolved);
  put('config/capcut.json',{exportStrategy:mode,renders:resolved.scenes.map(s=>({entry:'src/ChartRoot.tsx',compositionId:'ChartScene',output:'public/rendered/'+s.id+'.mp4',inputProps:{sceneId:s.id}})),scenes:resolved.scenes.map(s=>({start:s.start,media:'public/rendered/'+s.id+'.mp4',renderMode:'remotion'})),theory:[]});
  const start=performance.now();const result=await prepareNativeExport(root,slug);
  fs.writeFileSync(path.join(ws.workDir,'native-preparation-timing.json'),JSON.stringify({seconds:(performance.now()-start)/1000,...result}));
  console.log(JSON.stringify({slug,nativeRows:result.nativeRows??0,changed:result.changed}));
}
