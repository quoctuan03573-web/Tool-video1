import {cacheOptions,sceneDependencies,atomicJson} from './scene-asset-cache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {configureVideoTemp} from './video-workspace.mjs';

export const sha=x=>createHash('sha256').update(x).digest('hex');
export function planNativeTargets(plan,mode,maxLayers=48){
  if(!['LEGACY','AUTO','HYBRID','NATIVE_PREFERRED'].includes(mode))throw Error('Unknown CapCut export strategy');
  if(!Number.isInteger(maxLayers)||maxLayers<1||maxLayers>128)throw Error('Native layer budget must be 1..128');
  const targets=[],decisions=[];let layers=0;
  for(const scene of plan.scenes)for(const visual of scene.visuals){
    if(!visual.filterReflow){if(scene.motionBehaviors?.some(b=>b.target===visual.id))decisions.push({sceneId:scene.id,visualId:visual.id,mode:'INTERMEDIATE',reason:'BEHAVIOR_USES_EXISTING_RENDERER_CLIP_NO_NATIVE_ADAPTER'});continue;}
    if(plan.width!==1080||plan.height!==1920){decisions.push({sceneId:scene.id,visualId:visual.id,mode:'INTERMEDIATE',reason:'CANVAS_PROFILE_NOT_VERIFIED'});continue;}
    if(mode==='LEGACY'||mode==='AUTO'){decisions.push({sceneId:scene.id,visualId:visual.id,mode:'LEGACY',reason:mode==='AUTO'?'NATIVE_VISUAL_CAPABILITY_NOT_VERIFIED':'EXPLICIT_LEGACY'});continue;}
    for(const track of visual.filterReflow.tracks){
      const row=visual.rows?.find(r=>r.id===track.id);
      let reason=visual.type!=='table'?'GROUP_RENDERING_NOT_ADAPTED':track.removed?'REMOVAL_COLLAPSE_AND_HIGHLIGHT_RETAINED_IN_CLIP':visual.scan?.length?'SCAN_COLOR_ANIMATION_RETAINED_IN_CLIP':visual.camera?.length||visual.focusCamera?.length||visual.classifyMotion||visual.carryFrom||visual.focus?.length?'COMPOSITE_TRANSFORM_RETAINED_IN_CLIP':!row?'ROW_NOT_FOUND':row.cells.some(c=>c.value!==undefined||c.keyframes?.some(k=>k.value!==undefined))?'NUMERIC_ANIMATION_RETAINED_IN_CLIP':null;
      if(!reason&&row?.cells.some(cell=>cell.keyframes?.length))reason='CELL_ANIMATION_RETAINED_IN_CLIP';
      if(![scene.id,visual.id,track.id].every(id=>/^[a-z0-9][a-z0-9-]*$/.test(id)))reason='UNSUPPORTED_NATIVE_ID';
      const cost=mode==='NATIVE_PREFERRED'&&row?2+row.cells.length:1;
      if(layers+cost>maxLayers)reason='NATIVE_LAYER_BUDGET';
      if(reason){decisions.push({sceneId:scene.id,visualId:visual.id,rowId:track.id,mode:'INTERMEDIATE',reason});continue;}
      const handoffFrame=Math.ceil(visual.filterReflow.phases.remove*plan.fps);
      const handoff=handoffFrame/plan.fps;
      const entrance=Math.max(row.at+(row.duration??.3),...row.cells.map(c=>Math.max(c.at,visual.columns?.find(column=>column.id===c.column)?.at??0)+(c.duration??.38)),...(visual.columns??[]).map(column=>column.at+(column.duration??.26)));
      if(handoff<entrance||handoff>=visual.filterReflow.phases.reflow){decisions.push({sceneId:scene.id,visualId:visual.id,rowId:track.id,mode:'INTERMEDIATE',reason:'NO_STABLE_HANDOFF_WINDOW'});continue;}
      layers+=cost;targets.push({sceneId:scene.id,visualId:visual.id,rowId:track.id,handoffFrame,nativeText:mode==='NATIVE_PREFERRED'});
      decisions.push({sceneId:scene.id,visualId:visual.id,rowId:track.id,mode:'NATIVE',verification:'SCHEMA_ONLY_NO_GUI'});
    }
  }
  return {targets,decisions,reservedLayers:layers};
}

export async function prepareNativeExport(root,slug){
  const ws=configureVideoTemp(root,slug),read=p=>JSON.parse(fs.readFileSync(path.join(ws.base,p),'utf8'));
  const config=read('config/capcut.json'),plan=read('config/chart-resolved.json');
  const mode=config.exportStrategy??'LEGACY';
  if(mode==='LEGACY'){
    if(config.nativeOriginal){Object.assign(config,config.nativeOriginal);delete config.nativeOriginal;delete config.nativeExport;fs.writeFileSync(path.join(ws.base,'config/capcut.json'),JSON.stringify(config,null,2));return {changed:true,mode};}
    return {changed:false,mode};
  }
  const selected=planNativeTargets(plan,mode,config.maxNativeLayers??48);
  const signature=sha(JSON.stringify({plan,mode,budget:config.maxNativeLayers??48,code:['scripts/capcut-native-prepare.mjs','scripts/capcut-native-capture.tsx'].map(p=>sha(fs.readFileSync(path.join(root,p))))}));
  const manifestFile=path.join(ws.base,'src/native-export.json');
  if(cacheOptions(ws.base).mode==='off'&&fs.existsSync(manifestFile)&&read('src/native-export.json').signature===signature&&config.nativeExport?.sha256===sha(fs.readFileSync(manifestFile))){
    const previous=read('src/native-export.json');const assetsOkay=previous.targets.every(t=>fs.existsSync(path.join(ws.base,t.media))&&sha(fs.readFileSync(path.join(ws.base,t.media)))===t.mediaSha256&&fs.existsSync(path.join(ws.base,t.fullMedia))&&sha(fs.readFileSync(path.join(ws.base,t.fullMedia)))===t.fullMediaSha256);
    if(assetsOkay)return {changed:false,mode};
  }
  if(config.nativeOriginal)Object.assign(config,config.nativeOriginal);
  else config.nativeOriginal={renders:structuredClone(config.renders??[]),scenes:structuredClone(config.scenes)};
  const caching=cacheOptions(ws.base).mode!=='off';
  const captureScenes=[...new Set(selected.targets.map(t=>t.sceneId))];
  const captureFingerprint=caching?sha(JSON.stringify({mode,scenes:captureScenes.map(sceneId=>sceneDependencies({project:root,base:ws.base,plan,sceneId,job:{entry:'src/ChartRoot.tsx',compositionId:'ChartScene',inputProps:{sceneId,nativeCapture:true}}}).key),targets:selected.targets.map(t=>({sceneId:t.sceneId,visualId:t.visualId,rowId:t.rowId,nativeText:t.nativeText,handoffFrame:t.handoffFrame})),captureCode:['scripts/capcut-native-prepare.mjs','scripts/capcut-native-capture.tsx'].map(p=>sha(fs.readFileSync(path.join(root,p))))})):null;
  if(caching&&fs.existsSync(manifestFile)&&cacheOptions(ws.base).mode!=='refresh'){
    const previous=read('src/native-export.json');
    if(previous.captureFingerprint===captureFingerprint&&previous.captureVerification?.passed===true&&previous.targets.every(t=>fs.existsSync(path.join(ws.base,t.media))&&sha(fs.readFileSync(path.join(ws.base,t.media)))===t.mediaSha256&&fs.existsSync(path.join(ws.base,t.fullMedia))&&sha(fs.readFileSync(path.join(ws.base,t.fullMedia)))===t.fullMediaSha256)&&(!previous.font||fs.existsSync(path.join(ws.base,previous.font))&&sha(fs.readFileSync(path.join(ws.base,previous.font)))===previous.fontSha256)){
      const next={...previous,signature,sourcePlanHash:sha(JSON.stringify(plan)),sourceFileSha256:sha(fs.readFileSync(path.join(ws.base,'config/chart-resolved.json')))};
      for(const target of next.targets){const scene=plan.scenes.find(s=>s.id===target.sceneId),visual=scene.visuals.find(v=>v.id===target.visualId);target.sceneStart=scene.start;target.start=scene.start+target.handoffFrame/plan.fps;target.end=scene.start+(visual.end??scene.duration);}
      config.renders=(config.renders??[]).map(job=>next.targets.some(t=>t.sceneId===job.inputProps?.sceneId)?{...job,entry:'src/CapCutNativeRoot.tsx',compositionId:'NativePlate',output:'public/rendered/native-'+job.inputProps.sceneId+'.mp4',inputProps:{sceneId:job.inputProps.sceneId}}:job);
      config.scenes=config.scenes.map((scene,i)=>next.targets.some(t=>t.sceneId===plan.scenes[i].id)?{...scene,media:'public/rendered/native-'+plan.scenes[i].id+'.mp4'}:scene);
      next.sceneMedia=Object.fromEntries(plan.scenes.map((scene,i)=>[scene.id,config.scenes[i].media]));atomicJson(manifestFile,next);config.nativeExport={manifest:'src/native-export.json',sha256:sha(fs.readFileSync(manifestFile)),mode};atomicJson(path.join(ws.base,'config/capcut.json'),config);
      return {changed:true,mode,nativeRows:next.targets.length,captureReused:true};
    }
  }
  let outputDir=path.join(ws.publicDir,'native',...(caching?[captureFingerprint.slice(0,20)]:[]));if(caching&&fs.existsSync(outputDir))outputDir+='-'+randomBytes(5).toString('hex');fs.mkdirSync(outputDir,{recursive:true});
  const fontSource=path.join(process.env.WINDIR??'C:/Windows','Fonts/seguisb.ttf');
  if(mode==='NATIVE_PREFERRED'&&!fs.existsSync(fontSource))for(const target of selected.targets){target.nativeText=false;const decision=selected.decisions.find(d=>d.sceneId===target.sceneId&&d.visualId===target.visualId&&d.rowId===target.rowId);decision.textFallback='REQUIRED_FONT_NOT_AVAILABLE';}
  const manifest={schemaVersion:1,signature,captureFingerprint,mode,canvas:{width:plan.width,height:plan.height,fps:plan.fps},sourcePlanHash:sha(JSON.stringify(plan)),sourceFileSha256:sha(fs.readFileSync(path.join(ws.base,'config/chart-resolved.json'))),visualValidation:'NOT_VERIFIED_NO_GUI',targets:[],decisions:selected.decisions};
  if(selected.targets.length){
    const kind=plan.template==='creative/synthetic'?'synthetic':'template-chart';
    const entry=path.join(ws.sourceDir,'CapCutNativeRoot.tsx');
    fs.writeFileSync(path.join(ws.sourceDir,'native-targets.json'),JSON.stringify(selected.targets));
    fs.writeFileSync(entry,`import React from 'react';import {Composition,registerRoot} from 'remotion';import {ChartComposition} from '../../../src/templates/creative/${kind}';import {NativeExportFrame} from '../../../scripts/capcut-native-capture';import plan from '../config/chart-resolved.json';import targets from './native-targets.json';import {customVisuals} from './visuals';${kind==='synthetic'?"import {generatedAssets} from './generatedAssets';":''}
const Video=(p:any)=><NativeExportFrame sceneId={p.sceneId} targets={targets} capture={p.nativeCapture} captureEndpoint={p.captureEndpoint}><ChartComposition plan={plan as any} sceneId={p.sceneId} showSubtitles={false} includeTheory={false} customVisuals={customVisuals} ${kind==='synthetic'?'generatedAssets={generatedAssets}':''}/></NativeExportFrame>;
registerRoot(()=><Composition id="NativePlate" component={Video} width={plan.width} height={plan.height} fps={plan.fps} durationInFrames={1} defaultProps={{sceneId:plan.scenes[0].id,nativeCapture:false}} calculateMetadata={({props})=>({durationInFrames:Math.ceil(plan.scenes.find(s=>s.id===props.sceneId)!.duration*plan.fps-1e-7)})}/>);`);
    const {bundle}=await import('@remotion/bundler'),{renderStill,selectComposition}=await import('@remotion/renderer');
    const serveUrl=await bundle({entryPoint:entry,publicDir:ws.publicDir,outDir:path.join(ws.workDir,'native-capture-bundle'),enableCaching:false});
    // Pixel data is local processing data: never send base64 through stdout/model logs.
    let activeCapture=null;const route='/capture/'+randomBytes(24).toString('hex');
    const receiver=createServer((request,response)=>{
      response.setHeader('Access-Control-Allow-Origin','*');response.setHeader('Access-Control-Allow-Headers','Content-Type');
      response.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
      if(request.url!==route){response.writeHead(404).end();return;}
      if(request.method==='OPTIONS'){response.writeHead(204).end();return;}
      if(request.method!=='POST'){response.writeHead(405).end();return;}
      const parts=[];let size=0;
      request.on('data',part=>{size+=part.length;if(size>16*1024*1024){request.destroy();return;}parts.push(part);});
      request.on('end',()=>{try{const value=JSON.parse(Buffer.concat(parts).toString('utf8'));if(activeCapture&&value.sceneId===activeCapture.sceneId&&value.frame===activeCapture.frame)activeCapture.snapshot=value;response.writeHead(200).end('ok');}catch{response.writeHead(400).end();}});
    });
    await new Promise(resolve=>receiver.listen(0,'127.0.0.1',resolve));
    const captureEndpoint=`http://127.0.0.1:${receiver.address().port}${route}`;
    try{
    for(const scene of plan.scenes){
      const targets=selected.targets.filter(t=>t.sceneId===scene.id);if(!targets.length)continue;
      // Capture a scene once per handoff. Different paginated visuals have different clocks.
      for(const frame of [...new Set(targets.map(t=>t.handoffFrame))]){
        let snapshot;activeCapture={sceneId:scene.id,frame,snapshot:null};
        const props={sceneId:scene.id,nativeCapture:true,captureEndpoint};const composition=await selectComposition({serveUrl,id:'NativePlate',inputProps:props});
        try {
          await renderStill({serveUrl,composition,inputProps:props,frame,output:path.join(ws.workDir,`native-capture-${scene.id}-${frame}.png`),logLevel:'error'});
          snapshot=activeCapture.snapshot;
          if(!snapshot)throw Error('Native geometry capture produced no evidence');
        }catch(error){for(const t of targets.filter(t=>t.handoffFrame===frame)){const decision=manifest.decisions.find(d=>d.sceneId===t.sceneId&&d.visualId===t.visualId&&d.rowId===t.rowId);Object.assign(decision,{mode:'INTERMEDIATE',reason:'NATIVE_CAPTURE_FAILED',detail:String(error.message)});}continue;}
        for(const row of snapshot.rows.filter(r=>r.handoffFrame===frame)){
          const id=`${scene.id}-${row.visualId}-${row.rowId}`;if(!/^[a-z0-9-]+$/.test(id))throw Error('Native IDs must be safe filename IDs');
          const png=path.join(outputDir,id+'.png'),full=path.join(outputDir,id+'-full.png');
          fs.writeFileSync(png,Buffer.from(row.png.split(',')[1],'base64'));fs.writeFileSync(full,Buffer.from(row.fullPng.split(',')[1],'base64'));
          const visual=scene.visuals.find(v=>v.id===row.visualId),sourceRow=visual.rows.find(r=>r.id===row.rowId),index=visual.rows.findIndex(r=>r.id===row.rowId);
          // Row pitch comes from measured row rectangles when present; geometric bottom padding is excluded.
          const pitch=(row.box.y-(snapshot.rows.find(r=>r.visualId===row.visualId&&r.rowId===visual.rows[0].id)?.box.y??row.box.y))/(index||1);
          manifest.targets.push({...row,png:undefined,fullPng:undefined,id,media:path.relative(ws.base,png).replaceAll('\\','/'),fullMedia:path.relative(ws.base,full).replaceAll('\\','/'),mediaSha256:sha(fs.readFileSync(png)),fullMediaSha256:sha(fs.readFileSync(full)),sceneStart:scene.start,start:scene.start+frame/plan.fps,end:scene.start+(visual.end??scene.duration),rowAt:sourceRow.at,program:visual.filterReflow,rowPitch:pitch||row.box.height+3});
        }
      }
    }
    }finally{await new Promise(resolve=>receiver.close(resolve));}
    fs.writeFileSync(path.join(ws.sourceDir,'native-targets.json'),JSON.stringify(manifest.targets.map(t=>({sceneId:t.sceneId,visualId:t.visualId,rowId:t.rowId,handoffFrame:t.handoffFrame,nativeText:t.nativeText}))));
    // A native full-canvas row may be replaced by locally copied font text in preferred mode.
    if(mode==='NATIVE_PREFERRED'&&manifest.targets.some(t=>t.editableTextIndices.length)){
      if(!fs.existsSync(fontSource))throw Error('Required Segoe UI Semibold font missing');
      fs.copyFileSync(fontSource,path.join(outputDir,'seguisb.ttf'));manifest.font=path.relative(ws.base,path.join(outputDir,'seguisb.ttf')).replaceAll('\\','/');manifest.fontSha256=sha(fs.readFileSync(path.join(outputDir,'seguisb.ttf')));
    }
    config.renders=(config.renders??[]).map(job=>manifest.targets.some(t=>t.sceneId===job.inputProps?.sceneId)?{...job,entry:'src/CapCutNativeRoot.tsx',compositionId:'NativePlate',output:'public/rendered/native-'+job.inputProps.sceneId+'.mp4',inputProps:{sceneId:job.inputProps.sceneId}}:job);
    config.scenes=config.scenes.map((s,i)=>manifest.targets.some(t=>t.sceneId===plan.scenes[i]?.id)?{...s,media:'public/rendered/native-'+plan.scenes[i].id+'.mp4'}:s);
  }
  manifest.sceneMedia=Object.fromEntries(plan.scenes.map((s,i)=>[s.id,config.scenes[i].media]));
  fs.writeFileSync(manifestFile,JSON.stringify(manifest,null,2));config.nativeExport={manifest:'src/native-export.json',sha256:sha(fs.readFileSync(manifestFile)),mode};
  fs.writeFileSync(path.join(ws.base,'config/capcut.json'),JSON.stringify(config,null,2));
  return {changed:true,mode,nativeRows:manifest.targets.length,decisions:manifest.decisions};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  console.log(JSON.stringify(await prepareNativeExport(root,process.argv[2])));
}
