import fs from 'node:fs';
import path from 'node:path';
import {performance} from 'node:perf_hooks';
import {compileFilterReflow} from '../src/motion/filter-reflow.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const report='reports/synthetic-performance-phase3a/04_LEGACY_VS_BEHAVIOR_BENCHMARK.json';
const data=read(report),bytes=x=>Buffer.byteLength(JSON.stringify(x));
const fields=x=>Array.isArray(x)?x.reduce((n,v)=>n+fields(v),0):x&&typeof x==='object'?Object.keys(x).length+Object.values(x).reduce((n,v)=>n+fields(v),0):0;
for(const item of data){
  const kind=item.template,base='videos/phase3a-'+kind;
  const raw=read(base+'/config/chart-plan.json'),legacy=read(base+'/config/legacy-plan.json'),resolved=read(base+'/config/chart-resolved.json');
  const table=legacy.scenes[0].visuals.find(v=>v.id==='sensors');
  const animation={scan:table.scan,tableSteps:table.tableSteps,highlights:table.rows.flatMap(row=>row.cells.filter(c=>c.keyframes?.length).map(c=>({row:row.id,column:c.column,keyframes:c.keyframes})))};
  Object.assign(item,{legacyAuthoredPlanBytes:bytes(legacy),behaviorAuthoredPlanBytes:bytes(raw),legacyAnimationBytes:bytes(animation),behaviorIntentBytes:bytes(raw.scenes[0].behaviors),compiledPlanBytes:bytes(resolved),legacyAuthoredAnimationFieldCount:fields(animation),behaviorAuthoredIntentFieldCount:fields(raw.scenes[0].behaviors)});
  item.animationPayloadReductionPercent=100*(1-item.behaviorIntentBytes/item.legacyAnimationBytes);
  item.fullAuthoredPlanReductionPercent=100*(1-item.behaviorAuthoredPlanBytes/item.legacyAuthoredPlanBytes);
  const timings=[];for(let i=0;i<100;i++){const start=performance.now();compileFilterReflow(raw.scenes[0]);timings.push(performance.now()-start);}timings.sort((a,b)=>a-b);
  item.compileMedianMs100Runs=timings[50];item.compileMaxMs100Runs=timings.at(-1);
  const qa=read(base+'/.work/qa/chart/report.json'),oldqa=read('videos/phase3a-legacy-'+kind+'/.work/qa/chart/report.json');
  Object.assign(item,{qaMetrics:qa.renderMetrics,qaFailedFrames:qa.failed,qaScope:qa.verificationScope,qaSeconds:qa.renderMetrics.totalVerifySec??null,legacyQaMetrics:oldqa.renderMetrics,legacyQaFailedFrames:oldqa.failed});
  const d=read(base+'/draft_content.json'),assets=d.materials.videos.filter(a=>a.path);
  item.capcut={draft:path.resolve(base),durationSeconds:d.duration/1e6,fps:d.fps,tracks:d.tracks.length,activeTracks:d.tracks.filter(t=>t.segments.length).length,videoSegments:d.tracks.filter(t=>t.type==='video').reduce((n,t)=>n+t.segments.length,0),nativeRowKeyframes:0,nativeEditableRowTexts:0,videoAssetCount:assets.length,assetPathsExist:assets.every(a=>fs.existsSync(a.path)),assetsWithinVideo:assets.every(a=>!path.relative(path.resolve(base),path.resolve(a.path)).startsWith('..')),discoveryExists:fs.existsSync('videos/CapCut Drafts/phase3a-'+kind),guiOpened:false,silentDemo:true,fullFinalMP4:false};
  item.compilerGeneratedScanCues=resolved.scenes[0].visuals.find(v=>v.id==='sensors').scan.length;
  item.comparisonNotes='Legacy already supports compact tableSteps. Savings consolidate inspection, highlighting and safer staged removal/reflow. Mid-animation differs deliberately; final pixels match. QA timings are descriptive observations with concurrent machine work, not a controlled speedup claim.';
}
fs.writeFileSync(report,JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify(data.map(x=>({template:x.template,animation:[x.legacyAnimationBytes,x.behaviorIntentBytes],plan:[x.legacyAuthoredPlanBytes,x.behaviorAuthoredPlanBytes],fields:[x.legacyAuthoredAnimationFieldCount,x.behaviorAuthoredIntentFieldCount],compileMedianMs:x.compileMedianMs100Runs,capcut:x.capcut}))));
