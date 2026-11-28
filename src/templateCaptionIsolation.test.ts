import {afterEach,describe,it,expect} from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {TEMPLATE_REGISTRY} from './templates/registry';
const project=process.cwd(),privateDir=path.resolve('src/templates/creative/illustrated-paper-clean');
const roots:string[]=[];
const testHome=path.join(project,'.test-work','caption-isolation');fs.mkdirSync(testHome,{recursive:true});
const sampleAudio=path.join(testHome,'fixture-silence.mp3');if(!fs.existsSync(sampleAudio)){const made=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','anullsrc=r=24000:cl=mono','-t','15','-c:a','libmp3lame',sampleAudio]);if(made.status!==0)throw Error('Cannot create transport-test audio fixture');}
afterEach(()=>{for(const root of roots){if(path.dirname(root)!==fs.realpathSync(testHome)||!path.basename(root).startsWith('caption-scope-'))throw Error('Invalid test cleanup target');fs.rmSync(root,{recursive:true,force:true});}roots.length=0;});
function fixture(template:string|null,script='Độ lệch chuẩn (Std. Deviation).'){
  const root=fs.mkdtempSync(path.join(fs.realpathSync(testHome),'caption-scope-'));roots.push(root);
  for(const dir of ['scripts','src/templates','videos/fixture/script','videos/fixture/public'])fs.mkdirSync(path.join(root,dir),{recursive:true});
  fs.writeFileSync(path.join(root,'package.json'),'{"type":"module"}');fs.writeFileSync(path.join(root,'src/templates/registry.ts'),'export const templates=[];');
  for(const name of ['transcribe.mjs','caption-align.mjs','video-workspace.mjs','transcription-core.mjs','transcription-attempts.mjs','audio-timeline.mjs'])fs.copyFileSync(path.join(project,'scripts',name),path.join(root,'scripts',name));
  if(template!==null)fs.writeFileSync(path.join(root,'videos/fixture/template.txt'),template);
  fs.writeFileSync(path.join(root,'videos/fixture/script/script.json'),JSON.stringify({script:[{text:script}]}));
  fs.copyFileSync(sampleAudio,path.join(root,'videos/fixture/public/voice.mp3'));
  const requests=path.join(root,'requests.jsonl');fs.writeFileSync(requests,'');
  const mock=path.join(root,'fetch.mjs');fs.writeFileSync(mock,`import fs from 'node:fs';globalThis.fetch=async(url,options)=>{
    const model=options.body.get('model');fs.appendFileSync(process.env.QA_REQUESTS,JSON.stringify({url,model})+'\\n');
    if(process.env.QA_API_FAILURE==='1'&&url.includes('groq'))return new Response('Fixture unavailable',{status:503});
    const count=fs.readFileSync(process.env.QA_REQUESTS,'utf8').trim().split('\\n').length;
    const text=process.env.QA_RETRY==='1'&&count===1?'Liên hệ trên máy ồ nhé.':process.env.QA_RECOGNIZED,words=text.split(' ').map((word,i)=>({word,start:i*.5,end:(i+1)*.5}));
    return new Response(JSON.stringify({duration:15,words,segments:[{start:0,end:15,text,words}]}),{status:200});
  };`);
  const run=(executable:string,args:string[],recognized='Độ lệch chuẩn standard deviation.',extra:Record<string,string>={})=>spawnSync(process.execPath,['--import',pathToFileURL(mock).href,executable,...args],{cwd:root,encoding:'utf8',env:{...process.env,GROQ_API_KEY:'fixture-only',GROQ_STT_MODEL:'whisper-large-v3-turbo',STT_API_KEY:'',QA_REQUESTS:requests,QA_RECOGNIZED:recognized,...extra}});
  return {root,run,requests,output:path.join(root,'videos/fixture/public/timeline.json'),report:path.join(root,'videos/fixture/public/timeline.caption-check.json')};
}
describe('paper caption repairs stay private to their selected template',()=>{
  const ids=[...TEMPLATE_REGISTRY.filter(t=>t.id!=='creative/illustrated-paper-clean').map(t=>t.id),'future/custom-template'];
  it.each(ids)('keeps the prior shared behavior and rejects private tools for %s',(id)=>{
    const f=fixture(id),script=path.join(f.root,'videos/fixture/script/script.json');
    const t=f.run(path.join(privateDir,'transcribe.mjs'),['fixture']);
    expect(t.status).toBe(1);expect(t.stderr).toContain('requires template.txt = creative/illustrated-paper-clean');
    const a=f.run(path.join(privateDir,'caption-align.mjs'),[f.output,script]);
    expect(a.status).toBe(1);expect(a.stderr).toContain('requires template.txt = creative/illustrated-paper-clean');
    expect(fs.readFileSync(f.requests,'utf8')).toBe('');expect(fs.existsSync(f.report)).toBe(false);
    const shared=f.run(path.join(f.root,'scripts/transcribe.mjs'),['fixture']);
    expect(shared.status).toBe(1); // Same unexpanded abbreviation needs review in the PREVIOUS common engine.
    expect(fs.readFileSync(f.requests,'utf8').trim().split('\n')).toHaveLength(1);
    expect(shared.stderr).toContain('Script/audio alignment');
    expect(fs.existsSync(f.output)).toBe(false);
  });
  it('rejects a missing selection before API or output',()=>{
    const f=fixture(null);const result=f.run(path.join(privateDir,'transcribe.mjs'),['fixture']);
    expect(result.status).toBe(1);expect(fs.readFileSync(f.requests,'utf8')).toBe('');expect(fs.existsSync(f.report)).toBe(false);
  });
  it('keeps equivalent technical terms working only in the selected paper CLI',()=>{
    const f=fixture('creative/illustrated-paper-clean');
    const result=f.run(path.join(privateDir,'transcribe.mjs'),['fixture']);
    expect(result.status).toBe(0);expect(JSON.parse(fs.readFileSync(f.report,'utf8'))).toMatchObject({status:'passed',pronunciationVerified:false});
    expect(JSON.parse(fs.readFileSync(f.output,'utf8')).words.map((w:any)=>w.word).join(' ')).toBe('Độ lệch chuẩn (Std. Deviation).');
    expect(fs.readFileSync(f.requests,'utf8').trim().split('\n')).toHaveLength(1);
  });
  it('retains bounded independent recognition retry in the selected paper CLI',()=>{
    const text='Liên hệ trên Bio nhé.',f=fixture('creative/illustrated-paper-clean',text);
    const result=f.run(path.join(privateDir,'transcribe.mjs'),['fixture'],text,{QA_RETRY:'1'});
    expect(result.status).toBe(0);
    const report=JSON.parse(fs.readFileSync(f.report,'utf8'));
    expect(report.attempts.map((a:any)=>a.status)).toEqual(['review_required','passed']);
    expect(report.attempts.map((a:any)=>a.model)).toEqual(['whisper-large-v3-turbo','whisper-large-v3']);
  });
  it('still blocks unresolved speech in the selected paper CLI',()=>{
    const f=fixture('creative/illustrated-paper-clean','Liên hệ trên Bio nhé.');
    const result=f.run(path.join(privateDir,'transcribe.mjs'),['fixture'],'Liên hệ trên máy ồ nhé.');
    expect(result.status).toBe(1);expect(JSON.parse(fs.readFileSync(f.report,'utf8')).status).toBe('review_required');
    expect(fs.readFileSync(f.requests,'utf8').trim().split('\n')).toHaveLength(2);expect(fs.existsSync(f.output)).toBe(false);
  });
  it('reports a missing host core clearly without restoring a private provider copy',()=>{
    const f=fixture('creative/illustrated-paper-clean');
    fs.unlinkSync(path.join(f.root,'scripts/transcription-core.mjs'));
    const result=f.run(path.join(privateDir,'transcribe.mjs'),['fixture']);
    expect(result.status).toBe(1);expect(result.stderr).toContain('Update the common workflow first');
    expect(fs.readFileSync(f.requests,'utf8')).toBe('');expect(fs.existsSync(f.report)).toBe(false);
  });
  it('rejects an incompatible host API before requesting or writing',()=>{
    const f=fixture('creative/illustrated-paper-clean');
    fs.writeFileSync(path.join(f.root,'scripts/transcription-core.mjs'),'export const TRANSCRIPTION_API_VERSION=99; export const runTranscription=()=>{}; export const transcribeAndAlign=()=>{};');
    const result=f.run(path.join(privateDir,'transcribe.mjs'),['fixture']);
    expect(result.status).toBe(1);expect(result.stderr).toContain('Incompatible common transcription core');
    expect(fs.readFileSync(f.requests,'utf8')).toBe('');expect(fs.existsSync(f.report)).toBe(false);
  });
  it('still creates ordinary shared captions in one configured-model call',()=>{
    const text='Đây là thông tin bình thường.',f=fixture('future/custom-template',text);
    const result=f.run(path.join(f.root,'scripts/transcribe.mjs'),['fixture'],text);
    expect(result.status).toBe(0);expect(JSON.parse(fs.readFileSync(f.output,'utf8')).words.map((w:any)=>w.word).join(' ')).toBe(text);
    const calls=fs.readFileSync(f.requests,'utf8').trim().split('\n').map(line=>JSON.parse(line));
    expect(calls.map(c=>c.model)).toEqual(['whisper-large-v3-turbo']);
  });
  it('retains the old shared API-failure fallback without adding a second Groq model',()=>{
    const text='Đây là thông tin bình thường.',f=fixture('creative/free-style',text);
    const result=f.run(path.join(f.root,'scripts/transcribe.mjs'),['fixture'],text,{STT_API_KEY:'fixture-only',QA_API_FAILURE:'1'});
    expect(result.status).toBe(0);
    const calls=fs.readFileSync(f.requests,'utf8').trim().split('\n').map(line=>JSON.parse(line));
    expect(calls).toHaveLength(2);expect(calls[0].url).toContain('groq');expect(calls[1].url).toContain('stt.ai');
    expect(calls.some(c=>c.model==='whisper-large-v3')).toBe(false);
  });
  it('has no remaining shared imports of the private caption changes',()=>{
    for(const name of fs.readdirSync('scripts').filter(name=>name.endsWith('.mjs'))){const source=fs.readFileSync(path.join('scripts',name),'utf8');if(name==='sync-templates.mjs')continue;expect(source).not.toMatch(/from\s+['"][^'"]*(?:illustrated-paper-clean|caption-normalize|transcription-recovery)[^'"]*['"]/);}
    for(const name of ['caption-normalize.mjs','transcription-recovery.mjs'])expect(fs.existsSync(path.join('scripts',name))).toBe(false);
  });
});
