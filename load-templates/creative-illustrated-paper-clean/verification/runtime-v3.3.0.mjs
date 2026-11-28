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
  const cases=[['valid',{},null],['bitmap-under-code',{bitmapUnderCode:true},'conflicts with actual image/video/background'],['bitmap-under-none',{plainOpening:true,bitmapUnderCode:true},'conflicts with actual image/video/background'],['plain-opening',{plainOpening:true},null],['unexpected-opening-drawing',{plainOpening:true,unexpectedOpeningSketch:true},'actual sketch conflicts'],['false-omission',{anonymousSecondary:true},'unregistered IdeaReveal'],['all-books',{allBooks:true},'two transition families'],['missing-secondary',{missingSecondary:true},'missing from rendered'],['wrong-secondary',{wrongSecondary:true},'differs from its plan'],['wrong-transition',{wrongTransition:true},'actual transition differs']];
  for(const [name,inputProps,expected] of cases){
    let error;
    try {
      const composition=await selectComposition({serveUrl,id:'ChoreographyProof',inputProps});
      await renderStill({serveUrl,composition,inputProps,frame:145,output:null,logLevel:'error'});
      if(!expected){
        // Inspect mid-stagger, completed list, then an earlier scene: seek-safe.
        for(const frame of [119,120,129,138,160,560,590,140]){
          const result=await renderStill({serveUrl,composition,inputProps,frame,output:null,scale:.35,imageFormat:'png',logLevel:'error'});
          if(process.argv.includes('--images')&&[129,138,160].includes(frame))console.log(JSON.stringify({image:'data:image/png;base64,'+result.buffer.toString('base64'),frame,name}));
        }
      }
    }catch(e){error=e;}
    if(expected){if(!error||!String(error).includes(expected))throw Error(`${name}: expected ${expected}; got ${error??'success'}`);}
    else if(error)throw error;
    console.log(`${name}: PASS`);
  }
  const demoUrl=await bundle({entryPoint:path.join(pkg,'examples/Demo.tsx'),publicDir:path.join(pkg,'public'),outDir:path.join(scratch,'intrinsic-bundle'),enableCaching:false});
  const demo=await selectComposition({serveUrl:demoUrl,id:'Demo'});
  await renderStill({serveUrl:demoUrl,composition:demo,frame:150,output:null,logLevel:'error'});
  console.log('intrinsic-library-model: PASS');
} finally {
  const target=fs.realpathSync(scratch);
  if(target!==path.resolve(scratch)||!target.startsWith(path.resolve(os.tmpdir())+path.sep))throw Error('Unsafe tool scratch cleanup');
  fs.rmSync(target,{recursive:true,force:true});
}
