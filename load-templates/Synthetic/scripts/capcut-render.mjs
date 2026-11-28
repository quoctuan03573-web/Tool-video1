import {routeContinuousWorkspace} from './continuous-workspace.mjs';
if(await routeContinuousWorkspace('render',process.argv.slice(2)))process.exit(0);
import {verifyCaptionBand} from './capcut-clip-validation.mjs';
import {cacheOptions} from './scene-asset-cache.mjs';
import {resolveTemplateCapabilities} from './capability-resolver.mjs';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {layoutRuntimeFiles,planFingerprint} from './template-chart-layout-contract.mjs';
import {layoutRuntimeFiles as syntheticLayoutRuntimeFiles,planFingerprint as syntheticPlanFingerprint} from './synthetic-layout-contract.mjs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {configureVideoTemp,copySharedAssets} from './video-workspace.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const [slug]=process.argv.slice(2);
const ws=configureVideoTemp(root,slug);
const local=(relative)=>{
  const file=path.resolve(ws.base,relative);
  if(!file.startsWith(ws.base+path.sep))throw Error('Render paths must stay inside the video');
  let cursor=file;
  while(cursor!==ws.base){
    if(fs.existsSync(cursor)&&fs.lstatSync(cursor).isSymbolicLink())throw Error('Render paths cannot contain links');
    cursor=path.dirname(cursor);
  }
  return file;
};
const plan=JSON.parse(fs.readFileSync(local('config/capcut.json'),'utf8').replace(/^\uFEFF/,''));
const template=fs.readFileSync(local('template.txt'),'utf8').trim();
const resolvedCaps=resolveTemplateCapabilities(template,{projectRoot:root,exportMode:plan.exportStrategy??'LEGACY'});
const isChart=template==='creative/template-chart';
const isSynthetic=['creative/synthetic','Synthetic','synthetic'].includes(template);
const isManagedVisual=isChart||isSynthetic;
const supportsManagedCache=resolvedCaps.capabilities.sceneAssetCache;
const cacheFlag=process.argv.indexOf('--cache');
const cacheOverride=cacheFlag>=0?process.argv[cacheFlag+1]:undefined;
const qaCacheFlag=process.argv.indexOf('--qa-cache');
const qaCacheOverride=qaCacheFlag>=0?process.argv[qaCacheFlag+1]:undefined;
const crossStageFlag=process.argv.indexOf('--cross-stage-qa');
const crossStageQaOverride=crossStageFlag>=0?process.argv[crossStageFlag+1]:undefined;
if(supportsManagedCache&&(cacheFlag>=0||cacheOptions(ws.base).mode!=='off')){
  const {renderCachedVideo}=await import('./capcut-cache-render.mjs');
  await renderCachedVideo(root,slug,cacheOverride,{qaCacheOverride,crossStageQaOverride});process.exit(0);
}
if(isManagedVisual&&((plan.exportStrategy??'LEGACY')!=='LEGACY'||plan.nativeOriginal)){
  const {prepareNativeExport}=await import('./capcut-native-prepare.mjs');
  const prepared=await prepareNativeExport(root,slug);
  if(prepared.changed){
    const verify=spawnSync(process.execPath,[path.join(root,'scripts',isSynthetic?'synthetic-verify.mjs':'template-chart-verify.mjs'),slug],{stdio:'inherit',windowsHide:true});
    if(verify.error||verify.status!==0)throw Error('Native export requires successful full verification');
  }
  Object.assign(plan,JSON.parse(fs.readFileSync(local('config/capcut.json'),'utf8')));
}
if(isChart){
  const chart=JSON.parse(fs.readFileSync(local('config/chart-resolved.json'),'utf8'));
  const checked=JSON.parse(fs.readFileSync(local('config/chart-layout.json'),'utf8'));
  const fingerprint=planFingerprint(chart);
  if(checked.fingerprint!==fingerprint||plan.chartLayoutFingerprint!==fingerprint||JSON.stringify(checked.runtimeFiles)!==JSON.stringify(layoutRuntimeFiles(root,ws.base)))throw Error('Chart layout changed or was not verified. Run template-chart-verify.mjs first.');
}
if(isSynthetic){
  const chart=JSON.parse(fs.readFileSync(local('config/chart-resolved.json'),'utf8'));
  const checked=JSON.parse(fs.readFileSync(local('config/chart-layout.json'),'utf8'));
  const fingerprint=syntheticPlanFingerprint(chart);
  if(checked.fingerprint!==fingerprint||plan.chartLayoutFingerprint!==fingerprint||JSON.stringify(checked.runtimeFiles)!==JSON.stringify(syntheticLayoutRuntimeFiles(root,ws.base)))throw Error('Synthetic layout changed or was not verified. Run synthetic-verify.mjs first.');
}
const browserExecutable=process.env.CHROME_EXECUTABLE??['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(file=>fs.existsSync(file));
const jobs=plan.renders??[];
if(!jobs.length){console.log('No Remotion clips requested');process.exit(0);}
copySharedAssets(root,slug,plan.sharedAssets??[]);
const {bundle}=await import('@remotion/bundler');
const {selectComposition,renderMedia}=await import('@remotion/renderer');
const bundles = new Map();
for(const [index,job] of jobs.entries()){
  if(isManagedVisual&&(job.inputProps?.includeTheory===true||job.inputProps?.plan||job.inputProps?.showSubtitles===true||job.inputProps?.subtitles?.length))throw Error('CapCut chart/synthetic clips use the verified imported plan and editable native theory. Do not override plan/includeTheory.');
  if(!job.entry||!job.compositionId||!job.output)throw Error('Render needs entry, compositionId and output');
  const entry=local(job.entry),output=local(job.output);
  if(!output.startsWith(ws.publicDir+path.sep)||!output.endsWith('.mp4'))throw Error('Render clips must be MP4 files inside public/');
  if(fs.existsSync(output))throw Error('Render output exists. Reuse the clip or choose a new output path.');
  if(!bundles.has(entry))bundles.set(entry,await bundle({entryPoint:entry,outDir:local('.work/hybrid-bundle-'+index),publicDir:ws.publicDir,enableCaching:false}));
  const serveUrl=bundles.get(entry);
  const composition=await selectComposition({serveUrl,id:job.compositionId,inputProps:isManagedVisual?{...job.inputProps,showSubtitles:false,subtitles:[]}:job.inputProps??{},browserExecutable});
  fs.mkdirSync(path.dirname(output),{recursive:true});
  const temporary=local('.work/hybrid-'+index+'.mp4');
  await renderMedia({serveUrl,composition,inputProps:isManagedVisual?{...job.inputProps,showSubtitles:false,subtitles:[]}:job.inputProps??{},outputLocation:temporary,codec:'h264',browserExecutable,muted:true,concurrency:2});
  if(isManagedVisual)verifyCaptionBand(temporary);
  fs.renameSync(temporary,output);
  console.log(output);
}
