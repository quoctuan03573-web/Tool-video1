import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {auditSecondaryDiversity} from './secondary-diversity.mjs';
const project=process.cwd(),privateDir=path.dirname(fileURLToPath(import.meta.url));
const input=process.argv[2];if(!input)throw Error('Usage: node src/templates/creative/illustrated-paper-clean/audit-video.mjs videos/<slug>');
const video=fs.realpathSync(path.resolve(input)),videos=fs.realpathSync(path.join(project,'videos'));
if(!video.startsWith(videos+path.sep))throw Error('Audit only a video folder under project/videos.');
const qa=path.join(video,'.work/qa/template-audit'),temp=path.join(video,'.work/temp');fs.mkdirSync(qa,{recursive:true});fs.mkdirSync(temp,{recursive:true});process.env.TMP=temp;process.env.TEMP=temp;process.env.TMPDIR=temp;
fs.writeFileSync(path.join(qa,'report.json'),JSON.stringify({status:'running',manualVisualReviewRequired:true}));
try{
const integrity=JSON.parse(fs.readFileSync(path.join(privateDir,'runtime-integrity.json'),'utf8'));
const integrityHash=createHash('sha256').update(fs.readFileSync(path.join(privateDir,'runtime-integrity.json'))).digest('hex');
for(const [name,sha] of Object.entries(integrity.files)){const f=path.join(privateDir,name);if(createHash('sha256').update(fs.readFileSync(f)).digest('hex')!==sha)throw Error(`Shared template file changed: ${name}. Restore the installed package; do not patch shared runtime during generation.`);}
if(createHash('sha256').update(fs.readFileSync(path.join(project,'docs/templates/creative/illustrated-paper-clean.md'))).digest('hex')!==integrity.canonicalDocSha256)throw Error('Canonical template instructions changed; restore the current package rather than using inconsistent generation rules.');
const policy=JSON.parse(fs.readFileSync(path.join(privateDir,'template-policy.json'),'utf8'));
if(createHash('sha256').update(fs.readFileSync(path.join(video,'public',policy.hand.asset))).digest('hex')!==policy.hand.sha256.toLowerCase())throw Error('The video hand asset differs from the approved template hand.');
const spec=JSON.parse(fs.readFileSync(path.join(video,'spec.json'),'utf8')),config=JSON.parse(fs.readFileSync(path.join(video,'video.json'),'utf8'));
if((spec.template??spec.templateId)!=='creative/illustrated-paper-clean')throw Error('This audit belongs only to creative/illustrated-paper-clean.');
if(!Array.isArray(spec.scenes)||!spec.scenes.length)throw Error('spec.scenes must be nonempty.');
for(const scene of spec.scenes){const p=scene.frontendPlan;if(!p||!p.layout||!p.hierarchy||!Array.isArray(p.textRoles)||!p.textRoles.length||!Array.isArray(p.groups)||!p.spaceBudget||!p.overflowStrategy)throw Error(`Missing frontendPlan for ${scene.id}: plan hierarchy, text roles, groups, actual space budget and overflow strategy before coding.`);}
const plan=auditSecondaryDiversity(spec.scenes);if(!plan.ok){fs.writeFileSync(path.join(qa,'report.json'),JSON.stringify({status:'failed',plan},null,2));throw Error(plan.violations.map(v=>v.message).join('\n'));}
const totalFrames=spec.durationInFrames??spec.totalDurationInFrames??spec.scenes.reduce((n,s)=>n+s.durationFrames,0);
const candidates=new Map();const add=(frame,reason)=>{if(Number.isFinite(frame)&&frame>=0&&frame<totalFrames)candidates.set(Math.round(frame),[...(candidates.get(Math.round(frame))??[]),reason]);};
for(const s of spec.scenes){const start=s.startFrame,tag=s.id;for(const f of [0,9,18,30,Math.floor(s.durationFrames/2),s.durationFrames-1])add(start+f,`${tag}:boundary/mid/end`);
 const k=s.sketchReveal;if(k?.enabled)for(const f of [k.startFrame-1,k.startFrame,k.startFrame+Math.floor(k.durationFrames/2),k.startFrame+k.durationFrames-1,k.startFrame+k.durationFrames,k.startFrame+k.durationFrames+12])add(start+f,`${tag}:main-sketch`);
 for(const p of s.secondaryPlan??[]){
 if(['stagger','cascade','alternating-in','label-first'].includes(p.mode)&&p.itemCount>=2){
  const gap=p.mode==='label-first'?p.durationFrames*.38:p.durationFrames/(p.itemCount+1);
  for(let i=0;i<p.itemCount;i++){const from=p.startFrame+i*gap,duration=p.mode==='label-first'?(i?p.durationFrames-gap:p.durationFrames*.46):2*gap;for(const f of [from-1,from+1,from+duration*.25,from+duration*.5,from+duration])add(start+f,`${tag}:${p.id}:item-${i}`);}
 }
 for(const f of [p.startFrame-1,p.startFrame,p.startFrame+1,p.startFrame+2,p.startFrame+Math.floor(p.durationFrames/4),p.startFrame+Math.floor(p.durationFrames/2),p.startFrame+p.durationFrames,p.startFrame+p.durationFrames+1])add(start+f,`${tag}:${p.id}`);
 }
}
const {bundle}=await import('@remotion/bundler');const {selectComposition,renderStill}=await import('@remotion/renderer');
const serveUrl=await bundle({entryPoint:path.join(video,'src/Root.tsx'),outDir:path.join(qa,'bundle'),publicDir:path.join(video,'public'),enableCaching:false});
const inputProps=config.inputProps??{},composition=await selectComposition({serveUrl,id:config.compositionId??'Video',inputProps});
if(composition.durationInFrames!==totalFrames||spec.fps&&composition.fps!==spec.fps)throw Error('Composition timing differs from the audio-derived spec.');
const results=[];for(const [frame,reasons] of [...candidates].sort((a,b)=>a[0]-b[0])){try{await renderStill({serveUrl,composition,inputProps,frame,output:path.join(qa,`frame-${frame}.png`),imageFormat:'png',scale:.5});results.push({frame,reasons,status:'rendered'});}catch(error){results.push({frame,reasons,status:'failed',error:error.message.split('\n')[0]});}if(results.length%20===0)console.log(`Audited ${results.length}/${candidates.size} frames`);}
const failed=results.filter(r=>r.status==='failed');
for(const [name,sha] of Object.entries(integrity.files))if(createHash('sha256').update(fs.readFileSync(path.join(privateDir,name))).digest('hex')!==sha)throw Error('Shared runtime changed during the audit; results are invalid.');
if(createHash('sha256').update(fs.readFileSync(path.join(privateDir,'runtime-integrity.json'))).digest('hex')!==integrityHash)throw Error('Runtime integrity manifest changed during the audit.');
fs.writeFileSync(path.join(qa,'report.json'),JSON.stringify({version:integrity.version,runtimeIntegritySha256:integrityHash,status:failed.length?'failed':'render-checks-passed',scenes:spec.scenes.length,frames:results.length,failed:failed.length,manualVisualReviewRequired:true,pronunciationVerified:false,results},null,2));
console.log(JSON.stringify({scenes:spec.scenes.length,frames:results.length,failed:failed.length,manualVisualReviewRequired:true}));if(failed.length)process.exitCode=1;
}catch(error){fs.writeFileSync(path.join(qa,'report.json'),JSON.stringify({status:'failed',error:error.message,manualVisualReviewRequired:true},null,2));throw error;}
