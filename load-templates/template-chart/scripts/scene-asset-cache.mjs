import {workspaceCheckpoint} from '../src/motion/continuous-quality.mjs';
// Per-video verified clip cache. Pixel dependencies and QA/draft dependencies are separate.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
import ts from 'typescript';
export const CACHE_SCHEMA=1;
export const stable=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export const digest=value=>crypto.createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:stable(value)).digest('hex');
export const checksum=file=>digest(fs.readFileSync(file));
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
export function localPath(base,relative){
 const target=path.resolve(base,relative);if(target===base||!target.startsWith(path.resolve(base)+path.sep))throw Error('Cache path outside video');
 for(let p=target;p!==base;p=path.dirname(p))if(fs.existsSync(p)&&fs.lstatSync(p).isSymbolicLink())throw Error('Cache paths cannot contain links');
 return target;
}
export function atomicJson(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});const temporary=file+'.'+crypto.randomUUID()+'.tmp';fs.writeFileSync(temporary,JSON.stringify(value,null,2));fs.renameSync(temporary,file);}
export function cacheOptions(base,override){const config=fs.existsSync(path.join(base,'config/capcut.json'))?read(path.join(base,'config/capcut.json')).sceneAssetCache??{}:{};const mode=override??process.env.SCENE_ASSET_CACHE??config.mode??'off';if(!['on','off','refresh','verify'].includes(mode))throw Error('Cache mode must be on/off/refresh/verify');return {...config,mode,maxBytes:config.maxBytes??256*1024*1024,ttlDays:config.ttlDays??30};}
const walk=(value,fn)=>{if(Array.isArray(value))value.forEach(v=>walk(v,fn));else if(value&&typeof value==='object'){fn(value);Object.values(value).forEach(v=>walk(v,fn));}};
function fileDependency(root,file,memo){if(!fs.existsSync(file)||!fs.statSync(file).isFile())throw Error('Missing dependency '+file);if(!memo.has(file))memo.set(file,{path:path.relative(root,file).replaceAll('\\','/'),sha256:checksum(file)});return memo.get(file);}
function sourceGraph(root,base,entry,context,memo){
 const files=[],json=[],assets=new Set(),seen=new Set(),external=new Set();let dynamicAssets=false;
 function visit(file,opaque=false){file=path.resolve(file);const relative=path.relative(base,file).replaceAll('\\','/');const customContext=Boolean(context.continuousCheckpoint)||[context.scene,...context.previous.map(d=>d.scene)].some(s=>s.visuals.some(v=>v.type==='custom'));
  if(relative.startsWith('src/visuals/')&&!customContext)return;
  opaque=opaque||relative.startsWith('src/visuals/');const identity=file+'|'+opaque;if(seen.has(identity))return;seen.add(identity);if(!file.startsWith(root+path.sep)||!fs.realpathSync(file).startsWith(fs.realpathSync(root)+path.sep))throw Error('Renderer import escapes project');
  const rel=path.relative(base,file).replaceAll('\\','/'),text=fs.readFileSync(file,'utf8');
  if(file.endsWith('.json')){
   if(opaque||context.opaquePlan){files.push(fileDependency(root,file,memo));return;}
   if(/config\/(?:chart-(?:resolved|plan)|plan-resolved|pilot-plan)\.json$/.test(rel)){json.push({path:rel,selectedPlan:context});return;}
   if(/config\/chart-subtitles\.json$/.test(rel)){if(context.bakedSubtitles)json.push({path:rel,subtitles:context.subtitles});return;}
   if(/config\/chart-preparation\.json$/.test(rel)){const v=read(file);json.push({path:rel,audioFile:context.audioReactive?v.audioFile:null});return;}
   if(/native-targets\.json$/.test(rel)){json.push({path:rel,targets:read(file).filter(t=>t.sceneId===context.scene.id).map(t=>({sceneId:t.sceneId,visualId:t.visualId,rowId:t.rowId,handoffFrame:t.handoffFrame,nativeText:context.nativeCapture?t.nativeText:undefined}))});return;}
   files.push(fileDependency(root,file,memo));return;
  }
  files.push(fileDependency(root,file,memo));
  for(const m of text.matchAll(/staticFile\(\s*['"]([^'"]+)['"]\s*\)/g))assets.add(m[1]);
  // Generated Synthetic registries often carry src strings rather than literal
  // staticFile calls. Hash their referenced local image bytes as well as the registry.
  for(const m of text.matchAll(/["'`]([^"'`\r\n]+\.(?:svg|png|jpe?g|webp|gif|woff2?|ttf|otf))["'`]/gi)){
   const p=path.resolve(base,'public',m[1]);if(p.startsWith(path.join(base,'public')+path.sep)&&fs.existsSync(p)&&fs.statSync(p).isFile())assets.add(m[1]);
  }
  // Shared template image access is declared in scene.src/node.src. Opaque custom
  // code gets conservative public-image dependencies rather than an unsafe miss.
  if(rel.startsWith('src/visuals/')&&/staticFile\(\s*(?!['"])/.test(text))dynamicAssets=true;
  const parsed=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);
  const specifiers=[];function node(n){if((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier&&ts.isStringLiteral(n.moduleSpecifier))specifiers.push(n.moduleSpecifier.text);if(ts.isCallExpression(n)&&(n.expression.kind===ts.SyntaxKind.ImportKeyword||n.expression.getText(parsed)==='require')&&n.arguments.length&&ts.isStringLiteral(n.arguments[0]))specifiers.push(n.arguments[0].text);ts.forEachChild(n,node);}node(parsed);
  for(const spec of specifiers){if(!spec.startsWith('.')){if(!spec.startsWith('node:'))external.add(spec.startsWith('@')?spec.split('/').slice(0,2).join('/'):spec.split('/')[0]);continue;}const stem=path.resolve(path.dirname(file),spec);const resolved=[stem,...['.tsx','.ts','.mjs','.mts','.js','.json'].map(ext=>stem+ext),...['index.tsx','index.ts','index.mjs','index.js'].map(n=>path.join(stem,n))].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile());if(!resolved)throw Error('Cannot resolve renderer dependency '+spec+' from '+file);visit(resolved,opaque);}
 }
 visit(entry);return {files:files.sort((a,b)=>a.path.localeCompare(b.path)),json,assets,dynamicAssets,external};
}
function resolvePlanFile(base){
 for(const rel of ['config/chart-resolved.json','config/plan-resolved.json','config/pilot-plan.json']){
  const abs=path.join(base,rel);if(fs.existsSync(abs))return {rel,abs};
 }
 return {rel:'config/chart-resolved.json',abs:path.join(base,'config/chart-resolved.json')};
}
function resolveTemplateVersion(project,templateId,kind){
 const legacyPkg=path.join(project,'load-templates',kind==='synthetic'?'Synthetic':kind,'template-package.json');
 if(fs.existsSync(legacyPkg))return read(legacyPkg).version;
 const slug=String(templateId??kind).replace(/^creative\//,'');
 const capFile=path.join(project,'config/template-capabilities',slug+'.json');
 if(fs.existsSync(capFile))return read(capFile).templateVersion??'1.0.0';
 return '1.0.0';
}
export function sceneDependencies({project,base,plan,sceneId,job={},bakedSubtitles=false,subtitles=[],memo=new Map()}){
 project=path.resolve(project);base=path.resolve(base);const index=plan.scenes.findIndex(s=>s.id===sceneId);if(index<0)throw Error('Unknown cache scene');const selected=plan.scenes[index];
 const tplRaw=String(plan.template??'');
 const kind=tplRaw.includes('synthetic')?'synthetic':tplRaw.includes('template-chart')?'template-chart':tplRaw.replace(/^creative\//,'');
 const isLegacyKind=kind==='synthetic'||kind==='template-chart';
 const dependencies=[];
 // Synthetic always resolves an incoming two-layer transition when there is a previous scene.
 // Chart consults a previous scene for carry, and for its opening title alignment.
 const needsPrevious=plan.orchestrationMode!=='continuous-canvas'&&index>0&&(kind==='synthetic'||Boolean(selected.transition)||selected.visuals.some(v=>v.carryFrom));
 if(needsPrevious)dependencies.push({kind:'previous-rendered-scene',scene:plan.scenes[index-1]});
 const ids=new Set();walk(selected,o=>{if(o.carryFrom)ids.add(o.carryFrom);if(o.semanticId)ids.add(o.semanticId);for(const id of o.sharedIds??[])ids.add(id);});
 for(const s of plan.scenes){if(s.id===selected.id)continue;let shares=false;walk(s,o=>{if(ids.has(o.id)||ids.has(o.semanticId)||(o.sharedIds??[]).some(id=>ids.has(id)))shares=true;});if(shares&&!dependencies.some(d=>d.scene.id===s.id))dependencies.push({kind:'shared-object',scene:s});}
 const clean=s=>{const c=structuredClone(s);if(c.visuals.some(v=>v.type==='custom'))return c;delete c.start;delete c.narration;delete c.director;delete c.evidence;delete c.source;delete c.motionClaims;delete c.motionBehaviors;return c;};
 const scenes=[selected,...dependencies.map(d=>d.scene)],refs=new Set(),assetPaths=new Set();
 scenes.forEach(s=>walk(s,o=>{if(o.factRef)refs.add(o.factRef);if(typeof o.src==='string'&&!/^(?:[a-z]+:|\/)/i.test(o.src))assetPaths.add(o.src);}));
 const opaqueCustom=scenes.some(s=>s.visuals.some(v=>v.type==='custom'));
 const facts=opaqueCustom?plan.facts??[]:(plan.facts??[]).filter(f=>refs.has(f.id)).map(({id,value,unit,decimals,label})=>({id,value,unit,decimals,label}));
 const config=cacheOptions(base);const explicit=config.dependencies?.[sceneId]??{};
 const context={continuousCheckpoint:plan.orchestrationMode==='continuous-canvas'?workspaceCheckpoint(plan,selected.start,selected.start+selected.duration):undefined,scene:clean(selected),previous:dependencies.map(d=>({kind:d.kind,scene:clean(d.scene)})),hasPrevious:index>0,syntheticSceneIndex:kind==='synthetic'?index:undefined,facts,fps:plan.fps,width:plan.width,height:plan.height,theme:plan.theme??null,bakedSubtitles,subtitles:bakedSubtitles?subtitles.filter(g=>g.start<selected.start+selected.duration&&g.end>selected.start):undefined,audioReactive:explicit.audioReactive===true,nativeCapture:job.inputProps?.nativeCapture===true};
 const entry=localPath(base,job.entry??'src/ChartRoot.tsx');
 // Scoped plan JSON is safe only for the known template root. Arbitrary custom
 // roots (including a native wrapper) may inspect any other scene; bind full JSON.
 const canonical=path.join(project,`docs/templates/creative/${kind}-examples/${plan.orchestrationMode==='continuous-canvas'?'ContinuousRoot.tsx':'Root.tsx'}`);
 const print=file=>ts.createPrinter({removeComments:true}).printFile(ts.createSourceFile(file,fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX));
 const entryRaw=fs.readFileSync(entry,'utf8');
 // Static AST-verified check for pure per-scene contract Root.tsx dispatchers:
 // binds ONLY the selected scene by sceneId into its scene component, never leaking other scenes.
 const isPureContractSceneRoot=!isLegacyKind
  && /plan\.scenes\.findIndex\(\s*s\s*=>\s*s\.id\s*===\s*sceneId\s*\)/.test(entryRaw)
  && /plan\.scenes\.map\(/.test(entryRaw)
  && !/plan\.scenes\s*\[\s*(?:\d+|idx\s*[+-])/.test(entryRaw)
  && !/Object\.values\(\s*plan/.test(entryRaw);
 context.opaquePlan=!(fs.existsSync(canonical)&&print(entry)===print(canonical))&&!isPureContractSceneRoot;
 if(context.opaquePlan)context.opaquePlanHash=digest(plan);
 const graph=sourceGraph(project,base,entry,context,memo);
 for(const p of graph.assets)assetPaths.add(p);
 if(graph.dynamicAssets){const publicDir=path.join(base,'public');const scan=dir=>{if(!fs.existsSync(dir))return;for(const name of fs.readdirSync(dir)){const p=path.join(dir,name),s=fs.lstatSync(p);if(s.isSymbolicLink())throw Error('Linked asset in cache dependency');if(s.isDirectory()){if(!['rendered','native','fonts'].includes(name))scan(p);}else if(/\.(svg|png|jpe?g|webp|gif|woff2?|ttf|otf)$/i.test(name))assetPaths.add(path.relative(publicDir,p));}};scan(publicDir);}
 for(const p of explicit.assets??[])assetPaths.add(p);
 const assets=[...assetPaths].sort().map(p=>fileDependency(project,localPath(base,path.join('public',p)),memo));
 const fontFolder=path.join(process.env.WINDIR??'C:/Windows','Fonts');
 const fontNames=opaqueCustom?fs.readdirSync(fontFolder).filter(n=>/\.(ttf|otf|ttc)$/i.test(n)):['segoeui.ttf','segoeuib.ttf','seguisb.ttf','times.ttf','timesbd.ttf','timesi.ttf','arial.ttf','arialbd.ttf'];
 const fontFiles=[...fontNames.map(n=>path.join(fontFolder,n)).filter(fs.existsSync),...(explicit.fonts??[])];
 // Local copied fonts can be used by arbitrary SVG/custom CSS and must participate.
 for(const dir of [path.join(base,'public/fonts'),path.join(project,'public/fonts')])if(fs.existsSync(dir))for(const n of fs.readdirSync(dir).sort())if(/\.(ttf|otf|woff2?)$/i.test(n))fontFiles.push(path.join(dir,n));
 const fonts=[...new Set(fontFiles)].map(p=>{const file=path.isAbsolute(p)?p:localPath(base,p);if(!/\.(ttf|ttc|otf|woff2?)$/i.test(file)||![path.join(base,'public'),path.join(project,'public/fonts'),fontFolder].some(dir=>path.resolve(file).startsWith(path.resolve(dir)+path.sep)))throw Error('Font dependency outside approved font locations');return {path:path.isAbsolute(p)?file:path.relative(base,file),sha256:fileDependency(project,file,memo).sha256};}).filter((font,index,all)=>!font.path.startsWith(path.join(base,'public/fonts')+path.sep)||!all.some(other=>other.path.startsWith(fontFolder+path.sep)&&other.sha256===font.sha256));
 const build={},packageNames=new Set(['remotion','@remotion/renderer','@remotion/bundler','react','react-dom',...graph.external]);for(const name of packageNames){const p=path.join(project,'node_modules',name,'package.json');if(fs.existsSync(p))build[name]=checksum(p);}
 const lockFile=path.join(project,'package-lock.json');if(fs.existsSync(lockFile)){
  if(!memo.has('package-lock-data'))memo.set('package-lock-data',read(lockFile));const packages=memo.get('package-lock-data').packages??{},selected={};
  const visitPackage=(name,parent='')=>{let candidate=parent?parent+'/node_modules/'+name:'node_modules/'+name;while(!packages[candidate]&&candidate.includes('/node_modules/')){const at=candidate.lastIndexOf('/node_modules/');candidate=candidate.slice(0,at);const next=candidate.lastIndexOf('/node_modules/');candidate=(next<0?'':candidate.slice(0,next)+'/')+'node_modules/'+name;}if(!packages[candidate])candidate='node_modules/'+name;if(selected[candidate]||!packages[candidate])return;selected[candidate]=packages[candidate];for(const dependency of Object.keys({...packages[candidate].dependencies,...packages[candidate].optionalDependencies}))visitPackage(dependency,candidate);};
  for(const name of packageNames)visitPackage(name);build.resolvedPackageClosure=digest(selected);
 }
 const browser=process.env.CHROME_EXECUTABLE??['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);if(browser)build.browserBinary=fileDependency(project,browser,memo).sha256;
 const renderTools=[...(plan.orchestrationMode==='continuous-canvas'?['scripts/continuous-workspace.mjs']:[]),'scripts/capcut-render.mjs','scripts/capcut-cache-render.mjs','scripts/capcut-clip-validation.mjs'].map(f=>fileDependency(project,path.join(project,f),memo));
 const payload={schemaVersion:CACHE_SCHEMA,template:plan.template,templateVersion:resolveTemplateVersion(project,plan.template,kind),sceneId,context,renderer:graph.files,renderTools,importedState:graph.json,assets,fonts,build,render:{compositionId:job.compositionId??'ChartScene',inputProps:{...job.inputProps,sceneId,showSubtitles:false,subtitles:[]},codec:'h264',muted:true},audio:explicit.audioReactive?fileDependency(project,localPath(base,'public/voice.mp3'),memo):null};
 const qaRules=['scripts/scene-asset-cache.mjs','scripts/qa-evidence-cache.mjs','scripts/capcut-clip-validation.mjs',isLegacyKind?`scripts/${kind}-verify.mjs`:'scripts/contract-verify.mjs','scripts/static-preflight.mjs','scripts/dom-layout-verify.mjs','src/typography/title-quality.mjs','scripts/continuous-workspace-evidence.mjs','scripts/continuous-workspace-qa.mjs','scripts/motion-quality-qa.mjs','scripts/subtitle-quality-guard.mjs','scripts/verify-qa-utils.mjs','scripts/template-chart-source-contract.mjs','scripts/synthetic-frame-audit.py','scripts/template-chart-frame-motion.py',...['validation.tsx','director.mjs','rhythm.mjs'].map(f=>`src/templates/creative/${kind}/${f}`)].filter(f=>fs.existsSync(path.join(project,f))).map(f=>fileDependency(project,path.join(project,f),memo));
 return {key:digest(payload),payload,sceneDependencies:dependencies.map(d=>({kind:d.kind,sceneId:d.scene.id})),qaRuleHash:digest(qaRules),qaRules,project,job:structuredClone(job)};
}
export function scopedQaKeys(input){
 const {project,base,plan,subtitles,sampling,scale}=input,memo=new Map(),sceneHashes={};
 const globalHash=digest({schema:'scoped-qa-4b-v1',sampling,scale});
 for(const s of plan.scenes){const dep=sceneDependencies({project,base,plan,sceneId:s.id,bakedSubtitles:true,subtitles,memo});sceneHashes[s.id]=digest({pixel:dep.key,qaRules:dep.qaRuleHash,scene:s,subtitles:subtitles.filter(g=>g.start<s.start+s.duration&&g.end>s.start)});}
 return {globalHash,sceneHashes};
}

export async function withCacheLock(base,key,task,{timeoutMs=180000,pollMs=100}={}){
 if(!/^[a-f0-9]{64}$/.test(key))throw Error('Invalid cache lock key');
 const dir=localPath(base,'.work/scene-cache/locks/'+key),owner=path.join(dir,'owner.json'),token=crypto.randomUUID(),start=Date.now();fs.mkdirSync(path.dirname(dir),{recursive:true});
 while(true){try{fs.mkdirSync(dir);atomicJson(owner,{pid:process.pid,token,createdAt:new Date().toISOString()});break;}catch(e){if(e.code!=='EEXIST')throw e;
   try{const previous=read(owner);let alive=true;try{process.kill(previous.pid,0);}catch(e){if(e.code==='ESRCH')alive=false;}
    if(!alive){fs.renameSync(dir,dir+'.abandoned-'+crypto.randomUUID());continue;}
   }catch(e){if(!fs.existsSync(dir))continue;if(Date.now()-fs.statSync(dir).mtimeMs>30000&&!fs.existsSync(owner)){fs.renameSync(dir,dir+'.abandoned-'+crypto.randomUUID());continue;}}
   if(Date.now()-start>timeoutMs)throw Error('Cache single-flight timeout; live owner was not stolen');await new Promise(r=>setTimeout(r,pollMs));
  }}
 try{return await task();}finally{if(fs.existsSync(owner)&&read(owner).token===token){fs.unlinkSync(owner);fs.rmdirSync(dir);}}
}
export class SceneAssetCache{
 constructor(base,options={}){this.base=path.resolve(base);this.options={maxBytes:256*1024*1024,ttlDays:30,...options};if(!Number.isFinite(this.options.maxBytes)||this.options.maxBytes<0||!Number.isFinite(this.options.ttlDays)||this.options.ttlDays<0)throw Error('Invalid cache resource limits');this.root=localPath(this.base,'.work/scene-cache');this.summary={hits:0,misses:0,invalidations:0,integrityFailures:0,renderedScenes:0,reusedScenes:0,bytesReused:0,lookupSeconds:0,renderSeconds:0,estimatedRenderSecondsAvoided:0,qaReused:0,events:[]};fs.mkdirSync(path.join(this.root,'entries'),{recursive:true});}
 locate(key){if(!/^[a-f0-9]{64}$/.test(key))throw Error('Invalid content fingerprint');return localPath(this.base,'.work/scene-cache/entries/'+key);}
 inspect(dependency){const start=performance.now();let reason='NOT_FOUND',entry=null;const folder=this.locate(dependency.key);
  try{const record=path.join(folder,'entry.json');if(fs.existsSync(record)){entry=read(record);const output=path.join(folder,'artifact.mp4');reason=entry.schemaVersion!==CACHE_SCHEMA?'SCHEMA_VERSION':entry.status!=='VERIFIED'||entry.verification?.passed!==true?'NOT_VERIFIED':entry.key!==dependency.key||digest(entry.dependencies)!==digest(dependency.payload)?'DEPENDENCY_MISMATCH':!fs.existsSync(output)?'MISSING_ARTIFACT':entry.sha256!==checksum(output)||entry.bytes!==fs.statSync(output).size?'CHECKSUM_MISMATCH':entry.verification?.qaRuleHash!==dependency.qaRuleHash?'QA_RULE_CHANGED':entry.verification?.pixelKey!==dependency.key?'QA_EVIDENCE_MISMATCH':null;if(!reason)return {hit:true,entry,output};}}
  catch{reason='INVALID_METADATA_OR_PATH';}
  finally{this.summary.lookupSeconds+=(performance.now()-start)/1000;}
  return {hit:false,reason,entry};
 }
 async obtain(dependency,renderAndVerify){return withCacheLock(this.base,dependency.key,async()=>{
   const found=this.inspect(dependency);
   if(this.options.mode==='on'&&found.reason==='QA_RULE_CHANGED'){
    const output=path.join(this.locate(dependency.key),'artifact.mp4'),verification=await renderAndVerify(output,{verifyOnly:true});
    if(verification?.passed!==true||verification.pixelKey!==dependency.key||verification.qaRuleHash!==dependency.qaRuleHash)throw Error('Reverification failed; old QA was not promoted');
    found.entry.verification=verification;found.hit=true;found.output=output;this.summary.invalidations++;this.summary.qaRevalidated=(this.summary.qaRevalidated??0)+1;this.summary.events.push({scene:dependency.payload.sceneId,reason:'QA_RULE_REVALIDATED_NO_RENDER'});
   }
   if(this.options.mode==='on'&&found.hit){this.summary.hits++;this.summary.reusedScenes++;this.summary.bytesReused+=found.entry.bytes;this.summary.estimatedRenderSecondsAvoided+=found.entry.renderSeconds??0;this.summary.qaReused++;found.entry.lastUsedAt=new Date().toISOString();atomicJson(path.join(this.locate(dependency.key),'entry.json'),found.entry);return {...found,reused:true,media:this.materialize(found,dependency.payload.sceneId)};}
   if(this.options.mode==='verify')return found;
   this.summary.misses++;if(found.reason!=='NOT_FOUND'){this.summary.invalidations++;if(['CHECKSUM_MISMATCH','MISSING_ARTIFACT','INVALID_METADATA_OR_PATH'].includes(found.reason))this.summary.integrityFailures++;}this.summary.events.push({scene:dependency.payload.sceneId,reason:this.options.mode==='refresh'?'EXPLICIT_REFRESH':this.options.mode==='off'?'CACHE_OFF':found.reason});
   const stage=localPath(this.base,'.work/scene-cache/staging/'+crypto.randomUUID());fs.mkdirSync(stage,{recursive:true});atomicJson(path.join(stage,'owner.json'),{pid:process.pid,createdAt:new Date().toISOString()});const artifact=path.join(stage,'artifact.mp4'),start=performance.now();
   // Callback must render, decode/probe, validate clip pixels and bind current full QA.
   let verification;try{verification=await renderAndVerify(artifact);if(verification?.passed!==true||verification.pixelKey!==dependency.key||verification.qaRuleHash!==dependency.qaRuleHash)throw Error('Cannot promote unverified scene asset');
    // A failed whole-project race check must not leave a falsely VERIFIED entry.
    // Re-read current inputs BEFORE promotion, not only before draft publication.
    if(dependency.project&&dependency.job){const planFile=resolvePlanFile(this.base);const current=sceneDependencies({project:dependency.project,base:this.base,plan:read(planFile.abs),sceneId:dependency.payload.sceneId,job:dependency.job});if(current.key!==dependency.key)throw Error('Scene inputs changed during rendering; asset was not promoted');}
   }catch(e){atomicJson(path.join(stage,'owner.json'),{pid:process.pid,aborted:true,createdAt:new Date().toISOString()});throw e;}
   const seconds=(performance.now()-start)/1000;this.summary.renderSeconds+=seconds;this.summary.renderedScenes++;
   const entry={schemaVersion:CACHE_SCHEMA,status:'VERIFIED',key:dependency.key,template:dependency.payload.template,templateVersion:dependency.payload.templateVersion,sceneId:dependency.payload.sceneId,dependencies:dependency.payload,transitionDependencies:dependency.sceneDependencies,verification,sha256:checksum(artifact),bytes:fs.statSync(artifact).size,renderSeconds:seconds,createdAt:new Date().toISOString(),lastUsedAt:new Date().toISOString(),output:'artifact.mp4'};
   if(this.options.mode==='off'){const result={hit:false,reused:false,entry,output:artifact},media=this.materialize(result,dependency.payload.sceneId);fs.rmSync(localPath(this.base,path.relative(this.base,stage)),{recursive:true});return {...result,media};}
   fs.unlinkSync(path.join(stage,'owner.json'));
   atomicJson(path.join(stage,'entry.json'),entry);const destination=this.locate(dependency.key);
   if(fs.existsSync(destination)){if(this.referenced(destination))throw Error('Draft references private cache; refusing to replace it');const quarantine=localPath(this.base,'.work/scene-cache/quarantine/'+dependency.key+'-'+crypto.randomUUID());fs.mkdirSync(path.dirname(quarantine),{recursive:true});fs.renameSync(destination,quarantine);}
   fs.renameSync(stage,destination);const result={hit:false,reused:false,entry,output:path.join(destination,'artifact.mp4')};return {...result,media:this.materialize(result,dependency.payload.sceneId)};
  });}
 materialize(result,sceneId){if(!/^[a-z0-9][a-z0-9-]*$/.test(sceneId))throw Error('Unsafe cache scene ID');let rel=`public/rendered/verified/${sceneId}-${result.entry.key}-${result.entry.sha256.slice(0,12)}.mp4`,dest=localPath(this.base,rel);
  if(fs.existsSync(dest)&&checksum(dest)===result.entry.sha256)return rel;
  // Never replace a published media file, even if it has been corrupted externally.
  if(fs.existsSync(dest)){rel=rel.replace('.mp4','-repair-'+crypto.randomUUID()+'.mp4');dest=localPath(this.base,rel);}
  fs.mkdirSync(path.dirname(dest),{recursive:true});const temporary=dest+'.'+crypto.randomUUID()+'.tmp';fs.copyFileSync(result.output,temporary);if(checksum(temporary)!==result.entry.sha256)throw Error('Cache copy checksum failed');fs.renameSync(temporary,dest);return rel;
 }
 writeSummary(file='.work/scene-cache/summary.json'){atomicJson(localPath(this.base,file),{...this.summary,estimatedRenderSecondsAvoidedNote:'Sum of prior observed render costs, an estimate only; controlled wall-time comparisons are reported separately.'});return this.summary;}
 referenced(folder){const files=[path.join(this.base,'draft_content.json')],history=path.join(this.base,'.work/capcut-history');if(fs.existsSync(history))for(const dir of fs.readdirSync(history)){const p=localPath(this.base,'.work/capcut-history/'+dir+'/draft_content.json');if(fs.existsSync(p))files.push(p);}let pinned=false;for(const f of files)if(fs.existsSync(f))walk(read(f),o=>{if(typeof o.path==='string'){const p=path.resolve(o.path);if(p===folder||p.startsWith(folder+path.sep))pinned=true;}});return pinned;}
 cleanupOrphans(){let removed=0;for(const category of ['staging','quarantine']){const directory=localPath(this.base,'.work/scene-cache/'+category);if(!fs.existsSync(directory))continue;for(const n of fs.readdirSync(directory)){const dir=localPath(this.base,'.work/scene-cache/'+category+'/'+n);if(!fs.statSync(dir).isDirectory()||this.referenced(dir))continue;let active=false;const owner=path.join(dir,'owner.json');if(fs.existsSync(owner)){const o=read(owner);if(!o.aborted)try{process.kill(o.pid,0);active=true;}catch(e){if(e.code!=='ESRCH')active=true;}}if(!active){fs.rmSync(dir,{recursive:true});removed++;}}}return removed;}
 diskUsage(){let bytes=0,entries=0;for(const name of fs.readdirSync(path.join(this.root,'entries'))){if(!/^[a-f0-9]{64}$/.test(name))continue;const folder=this.locate(name);for(const f of fs.readdirSync(folder)){const p=path.join(folder,f);if(fs.lstatSync(p).isSymbolicLink())throw Error('Linked cache artifact');if(fs.statSync(p).isFile())bytes+=fs.statSync(p).size;}entries++;}return {bytes,entries,maxBytes:this.options.maxBytes,ttlDays:this.options.ttlDays};}
 async cleanup({clear=false}={}){
  const orphansRemoved=this.cleanupOrphans();
  const candidates=fs.readdirSync(path.join(this.root,'entries')).filter(n=>/^[a-f0-9]{64}$/.test(n)).map(key=>{const dir=this.locate(key);try{return {key,dir,entry:read(path.join(dir,'entry.json'))};}catch{return {key,dir,entry:{lastUsedAt:'1970-01-01'}};}}).sort((a,b)=>Date.parse(a.entry.lastUsedAt)-Date.parse(b.entry.lastUsedAt));
  let usage=this.diskUsage(),removed=0,skippedPinned=0;
  for(const c of candidates){if(!clear&&usage.bytes<=this.options.maxBytes&&Date.now()-Date.parse(c.entry.lastUsedAt)<this.options.ttlDays*86400000)continue;
   if(this.referenced(c.dir)){skippedPinned++;continue;}
   const lock=localPath(this.base,'.work/scene-cache/locks/'+c.key);if(fs.existsSync(lock))continue;
   await withCacheLock(this.base,c.key,async()=>{const verified=this.locate(c.key);if(fs.existsSync(verified)){fs.rmSync(verified,{recursive:true});removed++;}});usage=this.diskUsage();
  }
  return {...usage,removed,skippedPinned,orphansRemoved};
 }
}
