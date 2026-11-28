import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
import {cacheOptions,SceneAssetCache,sceneDependencies,withCacheLock,digest,checksum,atomicJson,localPath} from './scene-asset-cache.mjs';
import {configureVideoTemp,copySharedAssets} from './video-workspace.mjs';
import {verifyCaptionBand,probeSceneClip} from './capcut-clip-validation.mjs';
import {verifyCrossStageHandoff,computeQaRuleHash,QA_RULE_VERSION} from './qa-evidence-cache.mjs';
import {resolveTemplateCapabilities,resolveVideoPlanPath} from './capability-resolver.mjs';
import {loadTemplateAdapterAsync} from './shared-template-contract.mjs';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
export async function renderCachedVideo(project,slug,override,{qaCacheOverride,crossStageQaOverride}={}){
 const ws=configureVideoTemp(project,slug),base=ws.base,projectKey=digest('project:'+base.toLowerCase());
 return withCacheLock(base,projectKey,async()=>{
  const start=performance.now(),configFile=path.join(base,'config/capcut.json');let config=read(configFile);const options=cacheOptions(base,override);
  const templateTxt=path.join(base,'template.txt');
  const templateRaw=fs.existsSync(templateTxt)?fs.readFileSync(templateTxt,'utf8').replace(/^\uFEFF/,'').trim():'';
  const resolvedCaps=resolveTemplateCapabilities(templateRaw,{projectRoot:project,exportMode:config.exportStrategy??'LEGACY'});
  const planLoc=resolveVideoPlanPath(base,resolvedCaps.planFileCandidates);
  if(!planLoc)throw Error('No visual plan found in '+base+'/config/');
  if(options.mode==='verify'){
   const plan=read(planLoc.abs),jobs=config.sceneAssetCache?.jobs??config.renders??[],cache=new SceneAssetCache(base,options),memo=new Map();
   const results=jobs.map(job=>{const dep=sceneDependencies({project,base,plan,sceneId:job.inputProps.sceneId,job,memo}),r=cache.inspect(dep);return {scene:job.inputProps.sceneId,valid:r.hit,reason:r.reason};});
   atomicJson(localPath(base,'.work/scene-cache/verify.json'),results);console.log(JSON.stringify({mode:'verify',results}));return results;
  }
  config.sceneAssetCache={...options,runtimeActive:true};atomicJson(configFile,config);
  const plan=read(planLoc.abs);
  const templateId=resolvedCaps.templateId||plan.template;
  const isLegacyManaged=resolvedCaps.isLegacyManaged;
  const kind=templateId.includes('synthetic')?'synthetic':templateId.includes('template-chart')?'template-chart':templateId.replace(/^creative\//,'');
  const adapter=await loadTemplateAdapterAsync(templateId,project);
  copySharedAssets(project,slug,config.sharedAssets??[]);
  const prepareStart=performance.now();let nativeExportChanged=false;if(isLegacyManaged&&((config.exportStrategy??'LEGACY')!=='LEGACY'||config.nativeOriginal)){const {prepareNativeExport}=await import('./capcut-native-prepare.mjs');const prepRes=await prepareNativeExport(project,slug);nativeExportChanged=Boolean(prepRes?.changed);config=read(configFile);}
  const prepareSeconds=(performance.now()-prepareStart)/1000;
  // Preserve a complete job inventory. Existing workflows may omit already rendered jobs.
  const jobsByScene=new Map([...(config.sceneAssetCache.jobs??[]),...(config.nativeOriginal?.renders??[]),...(config.renders??[])].map(job=>[job.inputProps?.sceneId,job]));
  const jobs=plan.scenes.map(s=>jobsByScene.get(s.id)).filter(Boolean);
  if(jobs.some(j=>!j.inputProps?.sceneId||j.inputProps.plan||j.inputProps.includeTheory===true||j.inputProps.showSubtitles===true||j.inputProps.subtitles?.length))throw Error('Cached managed clips must preserve the verified imported scene and separate captions');
  config.sceneAssetCache={...options,runtimeActive:true,jobs};atomicJson(configFile,config);
  const fingerprintStart=performance.now();const cache=new SceneAssetCache(base,options),memo=new Map(),dependencies=jobs.map(job=>sceneDependencies({project,base,plan,sceneId:job.inputProps.sceneId,job,memo}));
  const fingerprintSeconds=(performance.now()-fingerprintStart)/1000;
  if(options.mode==='verify'){const results=dependencies.map(dep=>({scene:dep.payload.sceneId,...cache.inspect(dep)})).map(({scene,hit,reason})=>({scene,hit,reason}));atomicJson(localPath(base,'.work/scene-cache/verify.json'),results);console.log(JSON.stringify({mode:'verify',results}));return results;}
  const qaCacheMode=qaCacheOverride??process.env.QA_EVIDENCE_CACHE??config.qaEvidenceCache?.mode;
  const crossStageEnabled=(crossStageQaOverride??process.env.CROSS_STAGE_QA_REUSE??(qaCacheMode==='on'?'on':'off'))==='on'&&qaCacheMode==='on'&&resolvedCaps.capabilities.crossStageHandoff;
  const qaCacheArgs=qaCacheMode?['--qa-cache',qaCacheMode]:[];
  const qaRuleHashForHandoff=isLegacyManaged
    ? computeQaRuleHash(project,kind)
    : digest({qaRuleVersion:QA_RULE_VERSION,profile:'standard',files:['scripts/contract-verify.mjs','scripts/static-preflight.mjs','scripts/qa-evidence-cache.mjs','scripts/capcut-clip-validation.mjs','scripts/dom-layout-verify.mjs','scripts/subtitle-quality-guard.mjs'].filter(f=>fs.existsSync(path.join(project,f))).map(f=>[f,checksum(path.join(project,f))])});
  const checkHandoff=()=>verifyCrossStageHandoff({
    base,
    templateId,
    plan,
    planFingerprint:adapter.getPlanFingerprint(plan),
    runtimeFiles:adapter.getLayoutRuntimeFiles(base),
    sampling:isLegacyManaged?'adaptive':'standard',
    qaRuleHash:qaRuleHashForHandoff,
    qaRuleVersion:QA_RULE_VERSION,
  });
  const verifyScript=resolvedCaps.verifyRunner??`scripts/${kind}-verify.mjs`;
  const verify=label=>{const begin=performance.now(),log=localPath(base,'.work/scene-cache/'+label+'.log');fs.mkdirSync(path.dirname(log),{recursive:true});const fd=fs.openSync(log,'w');let result;const verifyArgs=isLegacyManaged?[path.join(project,verifyScript),slug,'--concurrency','2',...qaCacheArgs,...(label==='before-render-qa'&&options.mode==='off'?['--no-cache']:[])]:[path.join(project,verifyScript),slug,'--profile','standard',...qaCacheArgs];try{result=spawnSync(process.execPath,verifyArgs,{stdio:['ignore',fd,fd],windowsHide:true});}finally{fs.closeSync(fd);}if(result.error||result.status!==0)throw Error('Full QA failed: '+log);return (performance.now()-begin)/1000;};
  const crossStageHandoff={enabled:crossStageEnabled,beforeRender:null,finalProject:null,reusedAuditCount:0,recomputedAuditCount:0};
  let qaSeconds=0;
  if(crossStageEnabled&&!nativeExportChanged){
    const hBefore=checkHandoff();
    if(hBefore.valid){
      crossStageHandoff.beforeRender={reused:true,reason:hBefore.reason,validationSeconds:hBefore.validationSeconds,reusedAudits:hBefore.reusedAudits};
      crossStageHandoff.reusedAuditCount+=Object.values(hBefore.reusedAudits).reduce((a,b)=>a+b,0);
      qaSeconds+=hBefore.validationSeconds;
    }else if(hBefore.reason==='PREVIOUSLY_FAILED_EVIDENCE'){
      throw Error('Cross-stage QA handoff rejected: PREVIOUSLY_FAILED_EVIDENCE (cannot promote failed QA to PASS)');
    }else{
      const sec=verify('before-render-qa');
      qaSeconds+=sec;
      crossStageHandoff.beforeRender={reused:false,reason:hBefore.reason,validationSeconds:hBefore.validationSeconds,recomputeSeconds:sec};
      crossStageHandoff.recomputedAuditCount+=plan.scenes.length;
    }
  }else{
    const sec=verify('before-render-qa');
    qaSeconds+=sec;
    crossStageHandoff.beforeRender={reused:false,reason:nativeExportChanged?'NATIVE_EXPORT_CHANGED':'CROSS_STAGE_REUSE_DISABLED',recomputeSeconds:sec};
    crossStageHandoff.recomputedAuditCount+=plan.scenes.length;
  }
  config=read(configFile);
  const {bundle}=await import('@remotion/bundler'),{selectComposition,renderMedia}=await import('@remotion/renderer');const bundles=new Map();const browserExecutable=process.env.CHROME_EXECUTABLE??['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
  const previousLedgerFile=localPath(base,'.work/scene-cache/project-assets.json'),previousLedger=fs.existsSync(previousLedgerFile)?read(previousLedgerFile):null;
  const ledger=[];let sceneRenderSeconds=0,clipQaSeconds=0,bundlePreparationSeconds=0;const bundleDirectories=[];
  for(let index=0;index<jobs.length;index++){
   const job=jobs[index],dep=dependencies[index],scene=plan.scenes.find(s=>s.id===job.inputProps.sceneId);
   const prior=previousLedger?.assets?.find(a=>a.sceneId===scene.id);if(prior&&prior.key!==dep.key){cache.summary.invalidations++;cache.summary.events.push({scene:scene.id,reason:'PIXEL_DEPENDENCY_CHANGED',previousKey:prior.key});}
   const result=await cache.obtain(dep,async (output,{verifyOnly=false}={})=>{
    const prepareBegin=performance.now();let measuredRender=0;
    if(!verifyOnly){
    const entry=localPath(base,job.entry);if(!bundles.has(entry)){const directory=localPath(base,'.work/scene-cache/bundle-'+index);bundleDirectories.push(directory);bundles.set(entry,await bundle({entryPoint:entry,outDir:directory,publicDir:ws.publicDir,enableCaching:false}));}const serveUrl=bundles.get(entry),inputProps={...job.inputProps,showSubtitles:false,subtitles:[]};
    const composition=await selectComposition({serveUrl,id:job.compositionId,inputProps,browserExecutable});bundlePreparationSeconds+=(performance.now()-prepareBegin)/1000;const renderBegin=performance.now();await renderMedia({serveUrl,composition,inputProps,outputLocation:output,codec:'h264',muted:true,concurrency:2,browserExecutable});measuredRender=(performance.now()-renderBegin)/1000;sceneRenderSeconds+=measuredRender;
    }
    const clipQaBegin=performance.now();const media=probeSceneClip(output,{width:plan.width,height:plan.height,fps:plan.fps,duration:scene.duration}),band=isLegacyManaged?verifyCaptionBand(output):{skippedForNonPaperTheme:true};
    const qa=read(localPath(base,'.work/qa/chart/report.json'));if(qa.verificationScope!=='full'||qa.failed||![...(qa.verifiedScenes??[]),...(qa.reusedCachedScenes??[])].includes(scene.id))throw Error('Clip cache requires current successful full scene QA');
    const validationSeconds=(performance.now()-clipQaBegin)/1000;clipQaSeconds+=validationSeconds;
    return {passed:true,renderSeconds:measuredRender,clipQaSeconds:validationSeconds,pixelKey:dep.key,qaRuleHash:dep.qaRuleHash,sourceQaStatus:'full-pass',sceneId:scene.id,media,band,checkedAt:new Date().toISOString()};
   });
   const media=result.media;config.scenes[plan.scenes.indexOf(scene)].media=media;job.output=media;
   ledger.push({sceneId:scene.id,key:dep.key,media,sha256:result.entry.sha256,verification:result.entry.verification,reused:result.reused});
   console.log(JSON.stringify({scene:scene.id,cache:result.reused?'HIT':'RENDERED',bytes:result.entry.bytes}));
  }
  config.renders=jobs;config.sceneAssetCache={...options,runtimeActive:true,jobs,manifest:'.work/scene-cache/project-assets.json'};
  // A project lock cannot stop an external editor changing source/assets mid-render.
  // Reject that race instead of certifying pixels against a newer full-QA report.
  for(let index=0;index<jobs.length;index++){
   const current=sceneDependencies({project,base,plan:read(planLoc.abs),sceneId:jobs[index].inputProps.sceneId,job:jobs[index]});
   if(current.key!==dependencies[index].key||current.qaRuleHash!==dependencies[index].qaRuleHash)throw Error('Scene dependencies changed during rendering; rerun the current source before publishing');
  }
  let nativeManifestUpdated=false;
  if(config.nativeExport){const file=localPath(base,config.nativeExport.manifest),manifest=read(file);manifest.sceneMedia=Object.fromEntries(plan.scenes.map((s,i)=>[s.id,config.scenes[i].media]));manifest.captureVerification={passed:true,captureFingerprint:manifest.captureFingerprint,sourceQa:'full-pass',checkedAt:new Date().toISOString()};atomicJson(file,manifest);config.nativeExport.sha256=checksum(file);nativeManifestUpdated=true;}
  atomicJson(configFile,config);
  // Publishing media paths can change the native manifest runtime certificate.
  // Reuse verified per-scene QA handoff when native manifest did not change; always recertify when native manifest updated.
  if(crossStageEnabled&&!nativeManifestUpdated){
    const hFinal=checkHandoff();
    if(hFinal.valid){
      crossStageHandoff.finalProject={reused:true,reason:hFinal.reason,validationSeconds:hFinal.validationSeconds,reusedAudits:hFinal.reusedAudits};
      crossStageHandoff.reusedAuditCount+=Object.values(hFinal.reusedAudits).reduce((a,b)=>a+b,0);
      qaSeconds+=hFinal.validationSeconds;
    }else{
      const sec=verify('final-project-qa');
      qaSeconds+=sec;
      crossStageHandoff.finalProject={reused:false,reason:hFinal.reason,validationSeconds:hFinal.validationSeconds,recomputeSeconds:sec};
      crossStageHandoff.recomputedAuditCount+=plan.scenes.length;
    }
  }else{
    const sec=verify('final-project-qa');
    qaSeconds+=sec;
    crossStageHandoff.finalProject={reused:false,reason:nativeManifestUpdated?'NATIVE_MANIFEST_UPDATED':'CROSS_STAGE_REUSE_DISABLED',recomputeSeconds:sec};
    crossStageHandoff.recomputedAuditCount+=plan.scenes.length;
  }
  const checked=read(localPath(base,'config/chart-layout.json'));
  atomicJson(localPath(base,'.work/scene-cache/project-assets.json'),{schemaVersion:1,status:'VERIFIED',sourceFileSha256:checksum(planLoc.abs),qaFingerprint:checked.fingerprint,qaRuntimeFingerprint:digest(checked.runtimeFiles),assets:ledger,createdAt:new Date().toISOString()});
  for(const directory of bundleDirectories)if(fs.existsSync(directory))fs.rmSync(localPath(base,path.relative(base,directory)),{recursive:true});
  const qaReport=read(localPath(base,'.work/qa/chart/report.json'));
  const qaEvPath=localPath(base,'.work/qa/evidence/summary.json');
  const qaEvidenceSummary=fs.existsSync(qaEvPath)?read(qaEvPath):null;
  const cleanup=await cache.cleanup();const summary={...cache.writeSummary(),clipQaReused:cache.summary.qaReused,qaReused:qaReport.reusedCachedScenes?.length??0,qaEvidenceCache:qaEvidenceSummary,crossStageHandoff,capabilityResolutionMs:resolvedCaps.resolutionMs,sceneRenderSeconds,clipQaSeconds,bundlePreparationSeconds,fingerprintSeconds,mode:options.mode,qaCacheMode:qaCacheMode??'off',assetPreparationSeconds:prepareSeconds,qaSeconds,totalSeconds:(performance.now()-start)/1000,disk:cleanup};atomicJson(localPath(base,'.work/scene-cache/summary.json'),summary);console.log(JSON.stringify({sceneCache:summary}));return summary;
 },{timeoutMs:600000});
}
