import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {bundle} from '@remotion/bundler';
import {selectComposition,renderStill} from '@remotion/renderer';
import {normalizeCompactPlan} from './ai-context.mjs';
import {configureVideoTemp} from './video-workspace.mjs';

const project=process.cwd(),results=[];
for(const kind of ['synthetic','chart']) {
  const ws=configureVideoTemp(project,'phase2b-render-'+kind);
  const canonical=JSON.parse(fs.readFileSync(path.join(ws.base,'config/chart-resolved.json')));
  const {width,height,fps,...rest}=canonical;
  const compact={...rest,compactVersion:1,defaults:{plan:{width,height,fps}}};
  const restored=normalizeCompactPlan(compact);
  assert.deepEqual(restored,canonical);
  const serveUrl=await bundle({entryPoint:path.join(ws.base,'src/ChartRoot.tsx'),publicDir:ws.publicDir,outDir:path.join(ws.workDir,'context-render-bundle'),enableCaching:false});
  const shots=path.join(ws.workDir,'context-render-comparison');fs.mkdirSync(shots,{recursive:true});
  // First scene build and a second scene boundary; before/after use identical narration/subtitle data.
  for(const scene of canonical.scenes.slice(0,2))for(const seconds of [0.1,0.7,Math.min(1.6,scene.duration-0.1)]) {
    const hashes=[];
    for(const [label,plan]of [['before',canonical],['after',restored]]) {
      const inputProps={plan,sceneId:scene.id,includeTheory:false};
      const composition=await selectComposition({serveUrl,id:'ChartScene',inputProps});
      const output=path.join(shots,`${scene.id}-${seconds}-${label}.png`);
      await renderStill({serveUrl,composition,inputProps,frame:Math.floor(seconds*fps),output,imageFormat:'png',logLevel:'error'});
      hashes.push(createHash('sha256').update(fs.readFileSync(output)).digest('hex'));
    }
    results.push({template:kind,scene:scene.id,seconds,pixelIdentical:hashes[0]===hashes[1],sha256:hashes});
  }
}
fs.writeFileSync('reports/synthetic-performance-phase2b/render-comparison.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({frames:results.length*2,comparisons:results.length,identical:results.filter(x=>x.pixelIdentical).length}));
if(results.some(x=>!x.pixelIdentical))process.exitCode=1;
