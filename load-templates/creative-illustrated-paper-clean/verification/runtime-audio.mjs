import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {bundle} from '@remotion/bundler';
import {selectComposition,renderMedia,renderStill} from '@remotion/renderer';
const pkg=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=process.argv[2];
if(!source||!path.isAbsolute(source)||!fs.statSync(source).isFile())throw Error('Pass an absolute existing short transition MP3 for the tool fixture; it is not redistributed.');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'paper-audio-tool-'));
try{
  const publicDir=path.join(scratch,'public');fs.mkdirSync(publicDir);fs.copyFileSync(source,path.join(publicDir,'checked.mp3'));
  const serveUrl=await bundle({entryPoint:path.join(pkg,'examples/AudioProof.tsx'),publicDir,outDir:path.join(scratch,'bundle'),enableCaching:false});
  const inputProps={mode:'sfx',legacy:false};
  const composition=await selectComposition({serveUrl,id:'AudioProof',inputProps});
  const outputLocation=path.join(scratch,'audio-proof.mp4');
  await renderMedia({serveUrl,composition,inputProps,codec:'h264',outputLocation,logLevel:'error',concurrency:2});
  const result=spawnSync('ffmpeg',['-v','error','-i',outputLocation,'-vn','-ac','1','-ar','22050','-f','f32le','pipe:1'],{maxBuffer:8*1024*1024,windowsHide:true});
  if(result.status!==0)throw Error(result.stderr?.toString()||'FFmpeg unavailable');
  const data=result.stdout;let peak=0,before=0,after=0,energy=0;
  for(let i=0;i<data.length/4;i++){
    const sample=Math.abs(data.readFloatLE(i*4));peak=Math.max(peak,sample);
    if(i<22050*.9)before=Math.max(before,sample);
    if(i>22050*1.8)after=Math.max(after,sample);
    if(i>=22050&&i<22050*1.6)energy+=sample*sample;
  }
  if(peak<=.0001||peak>.25||before>.0001||after>.0001||energy<=.001)throw Error(`Unexpected cue gain or timing: ${JSON.stringify({peak,before,after,energy})}`);
  console.log(JSON.stringify({case:'native-sfx-render',status:'PASS',durationSeconds:2,renderedPeak:peak,peakBeforeCue:before,peakAfterCue:after,energyInCue:energy,humanListeningPerformed:false}));
  const legacy={mode:'sfx',legacy:true};let rejected=false;
  try{const c=await selectComposition({serveUrl,id:'AudioProof',inputProps:legacy});await renderStill({serveUrl,composition:c,inputProps:legacy,frame:32,output:null,logLevel:'error'});}catch(error){rejected=String(error).includes('180 Hz');}
  if(!rejected)throw Error('Legacy tone cue was not rejected at render time.');
  console.log('legacy-tone-render-rejection: PASS');
}finally{
  const target=fs.realpathSync(scratch);
  if(target!==path.resolve(scratch)||!target.startsWith(path.resolve(os.tmpdir())+path.sep))throw Error('Unsafe audio tool scratch cleanup');
  fs.rmSync(target,{recursive:true,force:true});
}
