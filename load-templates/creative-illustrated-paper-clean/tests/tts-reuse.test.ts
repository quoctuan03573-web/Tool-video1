import {expect,it} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
it('packaged TTS reuses approved existing audio without API calls, metadata fabrication or shared script dependencies',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'template-tts-tool-test-'));
  try{
    fs.mkdirSync(path.join(root,'src/templates'),{recursive:true});
    fs.writeFileSync(path.join(root,'src/templates/registry.ts'),'export const TEMPLATE_REGISTRY=[];');
    const video=path.join(root,'videos','fixture-video');
    fs.mkdirSync(path.join(video,'script'),{recursive:true});fs.mkdirSync(path.join(video,'public'));
    const script=path.join(video,'script/script.json');fs.writeFileSync(script,JSON.stringify({script:[{text:'Giữ nguyên lời đọc.'}]}));
    const voice=path.join(video,'public/voice.mp3');fs.writeFileSync(voice,'unchanged-fixture');
    const tool=fileURLToPath(new URL('../src/templates/creative/illustrated-paper-clean/tts.mjs',import.meta.url));
    const result=spawnSync(process.execPath,[tool,script,'fixture-video'],{cwd:root,encoding:'utf8',env:{...process.env,GEMINI_API_KEY:'',ELEVENLABS_API_KEY:''}});
    expect(result.status,result.stderr).toBe(0);
    expect(fs.readFileSync(voice,'utf8')).toBe('unchanged-fixture');
    expect(fs.existsSync(path.join(video,'public/voice-generation.json'))).toBe(false);
    expect(fs.existsSync(path.join(root,'public/fixture-video'))).toBe(false);
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
