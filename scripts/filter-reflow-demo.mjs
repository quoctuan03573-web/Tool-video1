import fs from 'node:fs';
import path from 'node:path';
import {performance} from 'node:perf_hooks';
import {configureVideoTemp} from './video-workspace.mjs';
import {sceneFor} from './filter-reflow-fixtures.mjs';
import {compileFilterReflow} from '../src/motion/filter-reflow.mjs';
const project=process.cwd(),measurements=[];
for(const kind of ['synthetic','template-chart']) {
  const slug='phase3a-'+kind,ws=configureVideoTemp(project,slug);
  const put=(file,data)=>{const p=path.join(ws.base,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof data==='string'?data:JSON.stringify(data,null,2));};
  const s=sceneFor();s.duration=5.2;s.title='Lọc tín hiệu · Giữ đúng dữ liệu';
  s.behaviors[0]={behavior:'filter-reflow',version:1,target:'sensors',remove:['r2','r5'],at:0.8,duration:3.6,inspect:true};
  s.visuals[0].rows.forEach((row,i)=>{row.label='Cảm biến '+String.fromCharCode(65+i);row.at=i*.08;row.cells[0].at=row.at;row.cells[0].text=[1,4].includes(i)?'Nhiễu':'Ổn định';});
  s.visuals.unshift({id:'signal-lens',type:'custom',renderer:'SignalLens',description:'Original telescope receiver and moving signal, independent of the filtering engine',at:0,items:[],preferredHeight:150,
    stage:{height:150,nodes:[]}});
  s.director.beats.unshift({at:0,reveal:['signal-lens'],why:'Hình minh họa kính thiên văn dẫn vào bảng cảm biến'});
  const legacy=structuredClone(s);delete legacy.behaviors;
  const table=legacy.visuals.find(v=>v.id==='sensors');
  table.scan=table.rows.map((r,i)=>({row:r.id,at:.8+i*.12,duration:.12,status:['r2','r5'].includes(r.id)?'warn':'ok'}));
  for(const row of table.rows.filter(r=>['r2','r5'].includes(r.id)))for(const cell of row.cells)cell.keyframes=[{at:1.52,duration:.72,highlight:1}];
  table.tableSteps=[{at:2.24,duration:2.16,rows:['r1','r3','r4','r6']}];
  const second={...structuredClone(legacy),id:'stable-signals',start:5.2,duration:2.2,title:'Các tín hiệu được giữ lại',visuals:[{...structuredClone(table),id:'remaining',rows:table.rows.filter(r=>!['r2','r5'].includes(r.id)).map((r,i)=>({...r,at:i*.22,cells:r.cells.map(c=>({...c,at:i*.22,keyframes:[]}))})),scan:[],tableSteps:[]}],
    narration:{kind:'authored-demo',text:'Giữ đúng thứ tự các cảm biến còn lại.'},director:{coreMeaning:'Kết quả chỉ giữ những hàng được chỉ định.',visualIntent:'Cho thấy từng hàng hợp lệ, vẫn giữ thứ tự ban đầu.',rationale:'Nối cảnh behavior sang cảnh legacy thông thường.',beats:[{at:0,reveal:['remaining'],why:'Hiện kết quả'},{at:.6,reveal:['remaining'],why:'Hoàn tất thứ tự'}]}};
  if(kind==='synthetic')second.transition={kind:'layered-dissolve',duration:.35,reason:'Keep visual motion above the native subtitle safe area'};
  const raw={schemaVersion:2,template:'creative/'+kind,fps:30,width:1080,height:1920,facts:[],publication:{audience:'demo'},scenes:[s,second]};
  const start=performance.now();const expanded=compileFilterReflow(s);const compileMs=performance.now()-start;
  const {resolvePlan}=await import(`../src/templates/creative/${kind}/timing.mjs`);
  const resolved=resolvePlan(raw,{});
  put('template.txt','creative/'+kind+'\n');put('audio.txt','voice-only\n');put('context.txt','Silent Phase 3A technical POC. Fictional astronomical sensors, no research finding.\n');
  put('config/chart-plan.json',raw);put('config/legacy-plan.json',{...raw,scenes:[legacy,second]});put('config/chart-resolved.json',resolved);
  put('config/chart-subtitles.json',[]);put('config/chart-preparation.json',{demo:true,audioFile:null,scenes:2});
  put('config/capcut.json',{renders:resolved.scenes.map(scene=>({entry:'src/ChartRoot.tsx',compositionId:'ChartScene',output:'public/rendered/'+scene.id+'.mp4',inputProps:{sceneId:scene.id}})),scenes:resolved.scenes.map(scene=>({start:scene.start,media:'public/rendered/'+scene.id+'.mp4',renderMode:'remotion'})),theory:[]});
  put('src/ChartRoot.tsx',fs.readFileSync(`docs/templates/creative/${kind}-examples/Root.tsx`,'utf8'));
  put('src/generatedAssets.ts','export const generatedAssets = {};\n');
  put('src/visuals/index.tsx',`import React from 'react';
export const customVisuals={SignalLens:({time,width,height}:any)=><svg data-object="telescope" data-graphic="signal-receiver" width={width} height={height} viewBox="0 0 936 150">
  <path d="M80 110 L150 40 L220 110" fill="none" stroke="#25352E" strokeWidth="8"/>
  <g transform={\`translate(150 60) rotate(\${-24+Math.sin(time*1.3)*8})\`}><path d="M0 -22 H100 V22 H0 Z" fill="#377F83" stroke="#25352E" strokeWidth="3"/><circle cx="110" cy="0" r="28" fill="#F6EFDF" stroke="#25352E" strokeWidth="6"/></g>
  <path d={\`M300 80 Q400 \${30+Math.sin(time*2)*22} 500 80 T700 80\`} fill="none" stroke="#BC623D" strokeWidth="5"/>
  <circle cx={500+Math.sin(time*1.5)*180} cy="80" r="9" fill="#377F83"/>
</svg>};`);
  const bytes=x=>Buffer.byteLength(JSON.stringify(x));
  const legacyAnimation={scan:table.scan,tableSteps:table.tableSteps,highlights:table.rows.flatMap(r=>r.cells.filter(c=>c.keyframes?.length).map(c=>({row:r.id,column:c.column,keyframes:c.keyframes})))};
  measurements.push({template:kind,testCase:'six astronomical sensors, remove B/E; same data/style/duration',legacyAuthoredPlanBytes:bytes({...raw,scenes:[legacy,second]}),behaviorAuthoredPlanBytes:bytes(raw),legacyAnimationBytes:bytes(legacyAnimation),behaviorIntentBytes:bytes(s.behaviors),compiledPlanBytes:bytes(resolved),legacyKeyframesAuthored:legacyAnimation.highlights.reduce((n,c)=>n+c.keyframes.length,0),legacyScanCuesAuthored:table.scan.length,legacyTableStepsAuthored:1,behaviorKeyframesAuthored:0,compilerGeneratedKeyframes:expanded.motionBehaviors[0].generatedKeyframes,compileMs,qaSeconds:null,capcut:null,actualModelTokens:null,estimatedTokens:null,missingMetrics:['actual model usage','model authoring latency','tokenizer-specific token estimates'],measurementSource:'Executed deterministic compiler + normal template resolvePlan. Legacy fixture uses preexisting scan/cell highlights/tableSteps; behavior adds safer separated removal and reflow.'});
}
fs.mkdirSync('reports/synthetic-performance-phase3a',{recursive:true});
fs.writeFileSync('reports/synthetic-performance-phase3a/04_LEGACY_VS_BEHAVIOR_BENCHMARK.json',JSON.stringify(measurements,null,2));
console.log(JSON.stringify(measurements.map(m=>({template:m.template,legacy:m.legacyAnimationBytes,intent:m.behaviorIntentBytes,compileMs:m.compileMs}))));
