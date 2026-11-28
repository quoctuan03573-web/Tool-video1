import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
export function layoutRuntimeFiles(project,videoBase){
 const folder='src/templates/creative/template-chart';
 const files=fs.readdirSync(path.join(project,folder)).filter(n=>/\.(tsx?|mjs|mts)$/.test(n)).map(n=>folder+'/'+n);
 files.push('scripts/scene-asset-cache.mjs','scripts/qa-evidence-cache.mjs','src/motion/behaviors.mjs','src/motion/filter-reflow.mjs');
 if(fs.existsSync(path.join(project,'package-lock.json')))files.push('package-lock.json');
 files.push('src/templates/creative/synthetic/assetGenerator.mjs');
 files.push('src/templates/creative/illustrated-paper-clean/tokens.ts');
 for(const relative of ['scripts/template-chart-source-contract.mjs','scripts/template-chart-layout-contract.mjs','scripts/template-chart-verify.mjs','scripts/verify-qa-utils.mjs','scripts/capcut-render.mjs','scripts/capcut-cache-render.mjs','scripts/capcut-clip-validation.mjs','scripts/capcut-cache-validation.py','scripts/capcut-native-motion.py','scripts/capcut-native-prepare.mjs','scripts/capcut-native-capture.tsx','scripts/capcut-draft.py'])if(fs.existsSync(path.join(project,relative)))files.push(relative);
 if(videoBase){
   const collect=(folder,accept,skipRendered=false)=>{
     if(!fs.existsSync(folder))return;
     for(const name of fs.readdirSync(folder)){
       const file=path.join(folder,name),stat=fs.lstatSync(file);
       if(stat.isSymbolicLink())throw Error('QA dependencies must be local files: '+file);
       if(stat.isDirectory()){if(!skipRendered||name!=='rendered')collect(file,accept,skipRendered);}
       else if(accept(file))files.push(path.relative(project,file).replaceAll('\\','/'));
     }
   };
   collect(path.join(videoBase,'src'),file=>/\.(tsx?|mjs|json)$/.test(file));
   // Reserved adapter output, not an input to the Remotion composition.
   const nativePaper=path.join(videoBase,'public/paper-background.png');
   collect(path.join(videoBase,'public'),file=>file!==nativePaper&&/\.(svg|png|jpe?g|webp)$/i.test(file),true);
   for(const relative of ['config/source-facts.json','config/chart-subtitles.json','public/timeline.json','config/chart-preparation.json','script/script.json']){const file=path.join(videoBase,relative);if(fs.existsSync(file))files.push(path.relative(project,file).replaceAll('\\','/'));}
 }
 return Object.fromEntries(files.sort().map(relative=>[relative,crypto.createHash('sha256').update(fs.readFileSync(path.join(project,relative))).digest('hex')]));
}
export function planFingerprint(plan){return crypto.createHash('sha256').update(JSON.stringify(plan)).digest('hex');}
