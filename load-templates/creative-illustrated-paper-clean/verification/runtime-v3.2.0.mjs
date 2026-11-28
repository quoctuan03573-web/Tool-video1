import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {selectComposition,renderStill} from '@remotion/renderer';
const pkg=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'paper-choreography-tool-'));
try {
  const serveUrl=await bundle({entryPoint:path.join(pkg,'examples/ChoreographyProof.tsx'),publicDir:path.join(pkg,'public'),outDir:path.join(scratch,'bundle'),enableCaching:false});
  const cases=[['valid',{},null],['all-books',{allBooks:true},'two transition families'],['missing-secondary',{missingSecondary:true},'missing from rendered'],['wrong-secondary',{wrongSecondary:true},'differs from its plan'],['wrong-transition',{wrongTransition:true},'actual transition differs']];
  for(const [name,inputProps,expected] of cases){
    let error;
    try {
      const composition=await selectComposition({serveUrl,id:'ChoreographyProof',inputProps});
      await renderStill({serveUrl,composition,inputProps,frame:145,output:null,logLevel:'error'});
      if(!expected){
        // Inspect mid-stagger, completed list, then an earlier scene: seek-safe.
        for(const frame of [560,590,140]){
          const result=await renderStill({serveUrl,composition,inputProps,frame,output:null,scale:.35,imageFormat:'png',logLevel:'error'});
          if(process.argv.includes('--images')&&frame!==140)console.log(JSON.stringify({image:'data:image/png;base64,'+result.buffer.toString('base64'),frame}));
        }
      }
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
