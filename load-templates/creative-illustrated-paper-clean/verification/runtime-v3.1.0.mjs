// Template tool QA: frames stay in memory, no existing video files are touched.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {selectComposition,renderStill} from '@remotion/renderer';
const pkg=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'paper-contract-tool-'));
try {
  const serveUrl=await bundle({entryPoint:path.join(pkg,'examples/ContractProof.tsx'),publicDir:path.join(pkg,'public'),outDir:path.join(scratch,'bundle'),enableCaching:false});
  const cases=[['valid',{},null],['missing-main',{omitMain:true},'enabled primary SketchReveal'],['fake-text-only',{fakeTextOnly:true},'text-only'],['wrong-bands',{badBands:true},'bands/strokes'],['wrong-captions',{badCaptions:true},'approvedScript']];
  for(const [name,overrides,expected] of cases){
    const inputProps={omitMain:false,badCaptions:false,unplannedMark:false,fakeTextOnly:false,badBands:false,...overrides};
    let error;
    try {
      const composition=await selectComposition({serveUrl,id:'ContractProof',inputProps});
      await renderStill({serveUrl,composition,inputProps,frame:85,output:null,logLevel:'error'});
    }catch(e){error=e;}
    if(expected){if(!error||!String(error).includes(expected))throw Error(`${name}: expected ${expected}; got ${error??'success'}`);}
    else if(error)throw error;
    console.log(`${name}: PASS`);
  }
} finally {
  const target=fs.realpathSync(scratch);
  if(target!==path.resolve(scratch)||!target.startsWith(path.resolve(os.tmpdir())+path.sep))throw Error('Unsafe tool scratch cleanup');
  fs.rmSync(target,{recursive:true,force:true});
}
