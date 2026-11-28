import fs from 'node:fs';import path from 'node:path';
import {QaEvidenceCache,buildSceneEvidenceDescriptor,writeCrossStageHandoff,verifyCrossStageHandoff,computeQaRuleHash,computeAuditImplementationVersion} from './qa-evidence-cache.mjs';
import {sceneDependencies,digest,checksum,atomicJson} from './scene-asset-cache.mjs';
/** Adapter into the existing QA Evidence Cache and cross-stage protocol, not a second cache. */
export async function registerContinuousEvidence(project,base,plan,qa){
 if(qa.status!=='PASS'||qa.summary.status!=='PASS'||!qa.evidenceFiles?.length)throw Error('Measured positive workspace evidence required');
 const config=JSON.parse(fs.readFileSync(path.join(base,'config/capcut.json'))),timeline=JSON.parse(fs.readFileSync(path.join(base,'public/timeline.json'))),subtitles=JSON.parse(fs.readFileSync(path.join(base,'config/chart-subtitles.json'))),kind=plan.template.split('/').pop();
 const runtimeFiles={'src/ContinuousRoot.tsx':checksum(path.join(base,'src/ContinuousRoot.tsx')),'scripts/continuous-workspace-qa.mjs':checksum(path.join(project,'scripts/continuous-workspace-qa.mjs')),'scripts/continuous-workspace-evidence.mjs':checksum(path.join(project,'scripts/continuous-workspace-evidence.mjs')),'workspace-runtime-and-input-closure':qa.fingerprint};
 const rules=digest({existing:computeQaRuleHash(project,kind),workspace:runtimeFiles}),implementation=digest({existing:computeAuditImplementationVersion(project,kind),workspace:runtimeFiles});
 const qaDir=path.join(base,'.work/qa/continuous/frames');fs.mkdirSync(qaDir,{recursive:true});
 for(const evidence of qa.evidenceFiles){if(!fs.existsSync(evidence.path)||checksum(evidence.path)!==evidence.sha256)throw Error('Actual QA frame changed');const target=path.join(qaDir,path.basename(evidence.path));if(!fs.existsSync(target)||checksum(target)!==evidence.sha256)fs.copyFileSync(evidence.path,target);}
 const dependencies=config.renders.map(job=>sceneDependencies({project,base,plan,sceneId:job.inputProps.sceneId,job})),keys={globalHash:digest(runtimeFiles),sceneHashes:Object.fromEntries(dependencies.map(d=>[d.payload.sceneId,d.key]))};
 const descriptors=new Map(),evidenceByScene=new Map(),cache=new QaEvidenceCache(base,{mode:'on'});let reused=0,written=0;
 for(let index=0;index<plan.scenes.length;index++){
  const scene=plan.scenes[index],start=Math.round(scene.start*plan.fps),end=Math.round((scene.start+scene.duration)*plan.fps);
  const pictures=qa.evidenceFiles.filter(f=>f.frame>=start&&f.frame<end).map(f=>({file:path.basename(f.path),time:f.frame/plan.fps-scene.start}));
  if(!pictures.length)throw Error('No actual frame for technical clip '+scene.id);
  const states=qa.snapshots.filter(s=>s.composition==='ContinuousVideo'&&s.frame>=start&&s.frame<end).map(s=>({time:s.frame/plan.fps-scene.start,objectStates:s.elements}));
  const descriptor=buildSceneEvidenceDescriptor({project,base,qaDir,templateKind:kind,plan,scene,sceneIndex:index,subtitles,words:timeline.words,sampling:'continuous-boundary-and-phase',cacheKeys:keys,sceneResults:[...pictures,...states],qaRuleHash:rules,auditImplVersion:implementation});
  const inspected=cache.inspect(descriptor);let entry;
  if(inspected.state==='VERIFIED_PASS'){entry=inspected.entry;reused++;}else{entry=await cache.writeEntry(descriptor,{pixelEvidence:{status:'VERIFIED_PASS',scope:'actual Chromium title/font/region and retained visual review frames; encoded footage has independent clip verification',frameCount:pictures.length},motionEvidence:{status:'VERIFIED_PASS',scope:'actual seven-frame boundaries, SVG identities, random seeking and technical restoration',sampleCount:states.length},layoutFindingsSummary:{failedFrames:qa.layoutFindings.length,titleErrors:qa.titleFindings.filter(f=>f.severity==='ERROR').length},detailedFindingsRef:'.work/continuous-qa.json'});written++;}
  descriptors.set(scene.id,descriptor);evidenceByScene.set(scene.id,entry);
 }
 const planFingerprint=digest(plan),sampling='continuous-boundary-and-phase';
 atomicJson(path.join(base,'config/chart-layout.json'),{mode:'continuous-canvas',fingerprint:planFingerprint,runtimeFiles,evidence:'.work/continuous-qa.json',verificationScope:'full'});
 atomicJson(path.join(base,'.work/qa/chart/report.json'),{mode:'continuous-canvas',verificationScope:'full',failed:false,evidence:'.work/continuous-qa.json',scope:'whole-project sampled DOM/continuity QA; not exhaustive every-frame or aesthetic certification'});
 writeCrossStageHandoff({base,templateId:plan.template,plan,planFingerprint,runtimeFiles,sampling,qaRuleHash:rules,descriptorsByScene:descriptors,evidenceByScene,overallPassed:true});
 const result=verifyCrossStageHandoff({base,templateId:plan.template,plan,planFingerprint,runtimeFiles,sampling,qaRuleHash:rules});if(!result.valid)throw Error('Continuous handoff rejected: '+result.reason);
 const summary={status:'PASS',entriesWritten:written,entriesReused:reused,protocol:result.reason,reusedAudits:result.reusedAudits,validationSeconds:result.validationSeconds};atomicJson(path.join(base,'.work/continuous-evidence-handoff.json'),summary);return summary;
}
