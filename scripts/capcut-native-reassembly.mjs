import fs from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {renderStill,selectComposition} from '@remotion/renderer';
import {configureVideoTemp} from './video-workspace.mjs';
for(const kind of ['synthetic','template-chart']){
  const ws=configureVideoTemp(process.cwd(),'phase3b-'+kind+'-hybrid');
  const plan=JSON.parse(fs.readFileSync(path.join(ws.base,'config/chart-resolved.json'),'utf8'));
  const scene=plan.scenes[0],p=scene.visuals.find(v=>v.filterReflow).filterReflow.phases;
  const frames=[.1,p.inspect+.1,p.highlight+.1,p.remove,(p.remove+p.reflow)/2,(p.reflow+p.complete)/2,Math.min(scene.duration-1/plan.fps,p.complete+.15)].map(t=>Math.floor(t*plan.fps));
  const dir=path.join(ws.workDir,'native-reassembly');fs.mkdirSync(dir,{recursive:true});
  for(const [label,entry,id]of [['reference','src/ChartRoot.tsx','ChartScene'],['plate','src/CapCutNativeRoot.tsx','NativePlate']]){
    const serveUrl=await bundle({entryPoint:path.join(ws.base,entry),publicDir:ws.publicDir,outDir:path.join(ws.workDir,'reassembly-bundle-'+label),enableCaching:false});
    const props={sceneId:scene.id,includeTheory:false,showSubtitles:false,nativeCapture:false};
    const composition=await selectComposition({serveUrl,id,inputProps:props});
    for(const frame of frames)await renderStill({serveUrl,composition,inputProps:props,frame,output:path.join(dir,`${label}-${frame}.png`),logLevel:'error'});
  }
  fs.writeFileSync(path.join(dir,'frames.json'),JSON.stringify({frames,fps:plan.fps,sceneId:scene.id}));
  console.log(JSON.stringify({template:kind,renderedFrames:frames.length*2}));
}
