// Render an expanded manual-canonical fixture, not a claim of old pre-4A model output.
import fs from 'node:fs';import path from 'node:path';import {configureVideoTemp} from './video-workspace.mjs';
import {bundle} from '@remotion/bundler';import {selectComposition,renderStill,openBrowser} from '@remotion/renderer';
const kind=process.argv[2];if(!['synthetic','template-chart'].includes(kind))throw Error('template');
const ws=configureVideoTemp(process.cwd(),'2026-11-21-phase4a-'+kind),qa=path.join(ws.workDir,'qa/chart'),out=path.join(ws.workDir,'manual-parity');fs.mkdirSync(out,{recursive:true});
const plan=JSON.parse(fs.readFileSync(path.join(ws.base,'config/chart-resolved.json'),'utf8'));
for(const s of plan.scenes){delete s.motionBehaviors;delete s.motionClaims;}
fs.writeFileSync(path.join(ws.base,'config/manual-canonical.json'),JSON.stringify(plan));
let entry=fs.readFileSync(path.join(ws.sourceDir,'ChartRoot.tsx'),'utf8').replace("'./visuals'","'../src/visuals'").replace("'./generatedAssets'","'../src/generatedAssets'").replace('../config/chart-resolved.json','../config/manual-canonical.json');
const entryPath=path.join(ws.workDir,'ManualRoot.tsx');fs.writeFileSync(entryPath,entry);
const serveUrl=await bundle({entryPoint:entryPath,publicDir:ws.publicDir,outDir:path.join(out,'bundle'),enableCaching:false}),browserExecutable=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const browser=await openBrowser('chrome',{browserExecutable});
const pairs=[];
for(const id of ['compare','classify','connect','handoff','focus-compose']){
 const s=plan.scenes.find(s=>s.id===id),available=fs.readdirSync(qa).filter(n=>n.startsWith(id+'-')&&n.endsWith('.png')).map(n=>Number(n.slice(id.length+1,-4)));
 const frames=[...new Set([.6,s.duration/2,s.duration-.2].map(t=>available.reduce((a,b)=>Math.abs(b-t*plan.fps)<Math.abs(a-t*plan.fps)?b:a)))];
 const composition=await selectComposition({serveUrl,id:'ChartScene',inputProps:{sceneId:id,showSubtitles:false,includeTheory:false},browserExecutable});
 for(const frame of frames){const destination=path.join(out,`${id}-${frame}.png`);await renderStill({serveUrl,composition,inputProps:{sceneId:id,showSubtitles:false,includeTheory:false},frame,output:destination,scale:.5,browserExecutable,puppeteerInstance:browser});pairs.push({scene:id,frame,reference:path.join(qa,`${id}-${frame}.png`),manualCanonical:destination});}
}
await browser.close({silent:true});
fs.writeFileSync(path.join(out,'pairs.json'),JSON.stringify({kind,scope:'Expanded canonical render parity only; not historical Legacy visual quality or CapCut GUI fidelity',pairs},null,2));console.log(JSON.stringify({kind,pairs:pairs.length}));
