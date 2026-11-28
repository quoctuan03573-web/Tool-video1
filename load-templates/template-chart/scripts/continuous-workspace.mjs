import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
import {compilePersistentWorkspace,workspaceCheckpoint} from '../src/motion/continuous-quality.mjs';
import {resolveTemplateCapabilities} from './capability-resolver.mjs';
import {configureVideoTemp} from './video-workspace.mjs';
import {SceneAssetCache,sceneDependencies,digest,checksum,atomicJson} from './scene-asset-cache.mjs';
import {verifyCaptionBand,probeSceneClip} from './capcut-clip-validation.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
export async function routeContinuousWorkspace(operation,args){
 const slug=args.find(a=>!a.startsWith('--'));if(!slug||!/^[a-z0-9-]+$/.test(slug))return false;
 const base=path.join(root,'videos',slug),planFile=path.join(base,'config/chart-plan.json');if(!fs.existsSync(planFile))return false;
 const plan=read(planFile);if(plan.orchestrationMode!=='continuous-canvas')return false;
 configureVideoTemp(root,slug);const caps=resolveTemplateCapabilities(plan.template,{projectRoot:root,orchestrationMode:'continuous-canvas'});
 if(!caps.managed||!caps.manifest.continuousWorkspace?.enabled)throw Error('Continuous workspace unavailable: '+caps.unsupportedReasons.join(';'));
 compilePersistentWorkspace(plan);
 if(operation==='prepare'){
  const {prepareContinuousCaptions}=await import('./continuous-caption-prepare.mjs');await prepareContinuousCaptions(root,base,caps.manifest.continuousWorkspace.captionStyle);
  const timeline=read(path.join(base,'public/timeline.json')),report=read(path.join(base,'public/timeline.caption-check.json'));
  if(report.status!=='passed'||Math.abs(timeline.duration-plan.duration)>.05)throw Error('Verified current narration timeline required');
  const proofFiles=['public/voice.mp3','public/timeline.json','public/timeline.caption-check.json','script/script.json'];
  if(fs.statSync(path.join(base,'public/timeline.caption-check.json')).mtimeMs<fs.statSync(path.join(base,'public/voice.mp3')).mtimeMs)throw Error('Caption proof predates current voice');
  atomicJson(path.join(base,'.work/continuous-audio-proof.json'),Object.fromEntries(proofFiles.map(p=>[p,checksum(path.join(base,p))])));
  atomicJson(path.join(base,'config/chart-resolved.json'),plan);
  const module=caps.manifest.continuousWorkspace.compositionModule;
  if(!module||!fs.existsSync(path.join(root,module)))throw Error('Missing continuous composition implementation');
  const rootSource=`import React from 'react';\nimport {Composition,registerRoot} from 'remotion';\nimport {ChartComposition} from '../../../${module.replace(/\.tsx$/,'')}';\nimport plan from '../config/chart-resolved.json';\nimport subtitles from '../config/chart-subtitles.json';\nconst Root=()=> <><Composition id="ContinuousVideo" component={ChartComposition as any} durationInFrames={Math.round(plan.duration*plan.fps)} fps={plan.fps} width={plan.width} height={plan.height} defaultProps={{plan,subtitles,showSubtitles:true}}/>{plan.scenes.map(s=><Composition key={s.id} id={s.id} component={ChartComposition as any} durationInFrames={Math.round(s.duration*plan.fps)} fps={plan.fps} width={plan.width} height={plan.height} defaultProps={{plan,sceneId:s.id,subtitles:[],showSubtitles:false}}/>)}</>;registerRoot(Root);\n`;
  fs.writeFileSync(path.join(base,'src/ContinuousRoot.tsx'),rootSource);
  // Canonical per-template dispatcher proves that cache slicing cannot expose unrelated scenes.
  const canonical=path.join(root,'docs/templates/creative',plan.template.split('/').pop()+'-examples/ContinuousRoot.tsx');fs.mkdirSync(path.dirname(canonical),{recursive:true});fs.writeFileSync(canonical,rootSource);
  atomicJson(path.join(base,'video.json'),{storageVersion:2,compositionId:'ContinuousVideo',sharedAssets:[]});
  const renders=plan.scenes.map(s=>({entry:'src/ContinuousRoot.tsx',compositionId:s.id,inputProps:{sceneId:s.id},output:`public/rendered/${s.id}.mp4`}));
  atomicJson(path.join(base,'config/capcut.json'),{continuousWorkspace:true,scenes:plan.scenes.map((s,i)=>({start:s.start,media:renders[i].output,renderMode:'remotion'})),renders,audio:[],nativeCaptionTrack:'config/native-caption-track.json',captionTheme:caps.manifest.continuousWorkspace.captionStyle,sceneAssetCache:{mode:'on',jobs:renders}});
  console.log('Continuous workspace prepared: '+slug);return true;
 }
 if(operation==='verify'){
  const {verifyContinuousWorkspace}=await import('./continuous-workspace-qa.mjs');await verifyContinuousWorkspace(root,base);return true;
 }
 if(operation==='render'){
  const {verifyContinuousWorkspace}=await import('./continuous-workspace-qa.mjs');await verifyContinuousWorkspace(root,base);
  const resolved=read(path.join(base,'config/chart-resolved.json')),config=read(path.join(base,'config/capcut.json'));
  const cacheIndex=args.indexOf('--cache'),mode=cacheIndex>=0?args[cacheIndex+1]:config.sceneAssetCache.mode;
  const cache=new SceneAssetCache(base,{mode}),{bundle}=await import('@remotion/bundler'),{selectComposition,renderMedia}=await import('@remotion/renderer');
  let serveUrl;const started=performance.now(),initialQa=read(path.join(base,'.work/continuous-qa.json'));
  const clipReports=[];
  for(const job of config.renders){const dep=sceneDependencies({project:root,base,plan:resolved,sceneId:job.inputProps.sceneId,job});
   const result=await cache.obtain(dep,async(output,options)=>{
    if(!options?.verifyOnly){serveUrl??=await bundle({entryPoint:path.join(base,job.entry),outDir:path.join(base,'.work/continuous-bundle'),publicDir:path.join(base,'public'),enableCaching:false});
     const composition=await selectComposition({serveUrl,id:job.compositionId,inputProps:job.inputProps});await renderMedia({serveUrl,composition,inputProps:job.inputProps,outputLocation:output,codec:'h264',muted:true,concurrency:2});}
    verifyCaptionBand(output);const probe=probeSceneClip(output,{width:resolved.width,height:resolved.height,fps:resolved.fps,duration:resolved.scenes.find(s=>s.id===job.inputProps.sceneId).duration});if(!probe)throw Error('Clip probe failed');clipReports.push({scene:job.inputProps.sceneId,probe});
    if(read(path.join(base,'.work/continuous-qa.json')).fingerprint!==initialQa.fingerprint)throw Error('QA changed during rendering');
    return {passed:true,pixelKey:dep.key,qaRuleHash:dep.qaRuleHash,sourceQa:initialQa.fingerprint,probe};
   });
   const scene=config.scenes.find(s=>Math.abs(s.start-resolved.scenes.find(p=>p.id===job.inputProps.sceneId).start)<1e-5);scene.media=result.media;
  }
  config.sceneAssetCache.runtimeActive=true;atomicJson(path.join(base,'config/capcut.json'),config);
  const summary={...cache.summary,totalSeconds:(performance.now()-started)/1000,clips:clipReports,mode,qaFingerprint:initialQa.fingerprint};atomicJson(path.join(base,'.work/continuous-render.json'),summary);console.log(JSON.stringify({hits:summary.hits,misses:summary.misses,rendered:summary.renderedScenes,totalSeconds:summary.totalSeconds}));return true;
 }
 return false;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const [operation,...args]=process.argv.slice(2);if(!await routeContinuousWorkspace(operation,args))throw Error('Select an explicit supported continuous workspace');}
