import fs from 'node:fs';
import path from 'node:path';
import {configureVideoTemp} from './video-workspace.mjs';
import {prepareNativeExport} from './capcut-native-prepare.mjs';
import {resolvePlan} from '../src/templates/creative/template-chart/timing.mjs';
const root=process.cwd(),slug='phase3b-stress-chart',ws=configureVideoTemp(root,slug);
const source=path.join(root,'videos/phase3a-stress-chart');
if(fs.existsSync(path.join(ws.base,'draft_content.json')))throw Error('Stress draft already exists');
for(const rel of ['src/ChartRoot.tsx','src/visuals/index.tsx','src/generatedAssets.ts','config/chart-preparation.json','config/chart-subtitles.json','audio.txt','template.txt']){
  const file=path.join(ws.base,rel);fs.mkdirSync(path.dirname(file),{recursive:true});if(fs.existsSync(path.join(source,rel)))fs.copyFileSync(path.join(source,rel),file);
}
const raw=JSON.parse(fs.readFileSync(path.join(source,'config/chart-plan.json'),'utf8'));
for(const scene of raw.scenes)for(const behavior of scene.behaviors??[])behavior.inspect=false;
const resolved=resolvePlan(raw,{});
fs.writeFileSync(path.join(ws.base,'config/chart-plan.json'),JSON.stringify(raw,null,2));
fs.writeFileSync(path.join(ws.base,'config/chart-resolved.json'),JSON.stringify(resolved,null,2));
fs.writeFileSync(path.join(ws.base,'config/capcut.json'),JSON.stringify({exportStrategy:'NATIVE_PREFERRED',maxNativeLayers:96,renders:resolved.scenes.map(s=>({entry:'src/ChartRoot.tsx',compositionId:'ChartScene',output:'public/rendered/'+s.id+'.mp4',inputProps:{sceneId:s.id}})),scenes:resolved.scenes.map(s=>({start:s.start,media:'public/rendered/'+s.id+'.mp4',renderMode:'remotion'})),theory:[]},null,2));
console.log(JSON.stringify(await prepareNativeExport(root,slug)));
