import {describe,it,expect,vi} from 'vitest';
import fs from 'node:fs';
// @ts-expect-error Node pipeline module
import {alignCaptions as installed} from './templates/creative/illustrated-paper-clean/caption-align.mjs';
// @ts-expect-error Portable template module
import {alignCaptions as portable} from '../load-templates/creative-illustrated-paper-clean/src/templates/creative/illustrated-paper-clean/caption-align.mjs';
// @ts-expect-error Node pipeline module
import {transcribeAndAlign,recognitionCandidates} from './templates/creative/illustrated-paper-clean/transcription-recovery.mjs';
const timeline=(text:string)=>({duration:20,segments:[{start:0,end:20,text}],words:text.split(' ').map((word,i)=>({word,start:i*.4,end:(i+1)*.4}))});
for(const [name,align] of [['installed private',installed],['portable',portable]] as const)describe(name+' conservative caption recovery',()=>{
  it.each([
    ['Độ lệch chuẩn (Std. Deviation).','Độ lệch chuẩn standard deviation'],
    ['Độ lệch chuẩn Standard Deviation.','Độ lệch chuẩn Std.Deviation'],
    ['SPSS và SmartPLS.','SPSS và Smart PLS'],
    ['Straight-lining','straight lining'],
    ['Hệ số 0,12','Hệ số không phẩy một hai'],
    ['Hệ số -0,12','Hệ số âm không phẩy một hai'],
    ['Hệ số -0,12','Hệ số âm 0.12'],
    ['Tỷ lệ 10%','Tỷ lệ 10 phần trăm'],
    ['Tỷ lệ 5 %','Tỷ lệ năm phần trăm'],
    ['Giá trị 0','Giá trị 0.0'],
    ['Ở mức 4.8 hay 4.9','Ở mức 4.8hay 4.9'],
  ])('accepts only equivalent forms: %s',(script,recognized)=>{
    const input=timeline(recognized),before=JSON.stringify(input),result=align(input,script);
    expect(result.timeline.words.map((w:any)=>w.word).join(' ')).toBe(script);
    expect(result.report).toMatchObject({verbatim:true,pronunciationVerified:false,missing:0,extra:0,uncertain:0});
    expect(JSON.stringify(input)).toBe(before);
    const words=result.timeline.words;
    expect(words[0].start).toBe(input.words[0].start);expect(words.at(-1).end).toBe(input.words[input.words.length-1]?.end);
    words.forEach((w:any,i:number)=>{expect(w.end).toBeGreaterThanOrEqual(w.start);if(i)expect(w.start).toBeGreaterThanOrEqual(words[i-1].start);});
  });
  it.each([
    ['bằng 0 không?','bằng 0,0.'],
    ['trên Bio nhé.','trên máy ồ nhé.'],
    ['không có ý nghĩa','có ý nghĩa'],
    ['hệ số âm','hệ số dương'],
    ['tăng','giảm'],['giữa','dưới'],['trái','chạy'],
    ['Hệ số -0.12','Hệ số +0.12'],
    ['Hệ số 0.12','Hệ số - 0.12'],
    ['Hệ số 0.12','Hệ số - không phẩy một hai'],
    ['Hệ số -0.12','Hệ số không phẩy một hai'],
    ['KMO < 0.5','KMO > 0.5'],
    ['Tỷ lệ 10%','Tỷ lệ 10'],['Hệ số 1.5','Hệ số 15'],
    ['Hệ số 0.12','Hệ số 0.13'],['kiểm định','kiểm định thêm'],
  ])('still blocks changed or ambiguous speech: %s',(script,recognized)=>{
    let error:any;try{align(timeline(recognized),script);}catch(e){error=e;}
    expect(error?.details?.issues.length).toBeGreaterThan(0);
    expect(error.details.pronunciationVerified).toBe(false);
  });
});
describe('independent bounded transcription retries',()=>{
  it('retries ASR after alignment failure and uses one complete passing transcript',async()=>{
    const first=timeline('trên máy ồ nhé.'),second=timeline('trên Bio nhé.');
    const seen:any[]=[];const a=vi.fn(async()=>first),b=vi.fn(async()=>second),c=vi.fn();
    const result=await transcribeAndAlign({referenceText:'trên Bio nhé.',candidates:[{provider:'groq',model:'turbo',run:a},{provider:'groq',model:'v3',run:b},{provider:'stt',run:c}],onAttempt:(event:any)=>seen.push(event)});
    expect(a).toHaveBeenCalledOnce();expect(b).toHaveBeenCalledOnce();expect(c).not.toHaveBeenCalled();
    expect(result.raw).toBe(second);expect(result.attempts.map((x:any)=>x.status)).toEqual(['review_required','passed']);
    expect(seen).toHaveLength(2);expect(first.words[1].word).toBe('máy');
  });
  it('never retries an already equivalent transcript',async()=>{
    const next=vi.fn();await transcribeAndAlign({referenceText:'Std. Deviation',candidates:[{run:async()=>timeline('standard deviation')},{run:next}]});
    expect(next).not.toHaveBeenCalled();
  });
  it('retains the best failing raw transcript with matching diagnostics, never fabricates pass',async()=>{
    const raw=timeline('bằng 0,0.');let error:any;
    try{await transcribeAndAlign({referenceText:'bằng 0 không?',candidates:[{run:async()=>raw},{run:async()=>{throw Error('Provider down');}}]});}catch(e){error=e;}
    expect(error.raw).toBe(raw);expect(error.details.missing).toBe(1);
    expect(error.attempts.map((x:any)=>x.status)).toEqual(['review_required','provider_error']);
  });
  it('does not trigger extra calls when evidence cannot be saved',async()=>{
    const next=vi.fn();await expect(transcribeAndAlign({referenceText:'A',candidates:[{run:async()=>timeline('A')},{run:next}],onAttempt:()=>{throw Error('Disk full');}})).rejects.toThrow('Disk full');
    expect(next).not.toHaveBeenCalled();
  });
  it('uses only configured accounts and a finite model list',()=>{
    const base={groq:vi.fn(),stt:vi.fn()};
    expect(recognitionCandidates({...base})).toHaveLength(0);
    expect(recognitionCandidates({...base,groqApiKey:'configured'}).map((x:any)=>x.model)).toEqual(['whisper-large-v3-turbo','whisper-large-v3']);
    expect(recognitionCandidates({...base,groqApiKey:'configured',groqModel:'whisper-large-v3'}).map((x:any)=>x.model)).toEqual(['whisper-large-v3','whisper-large-v3-turbo']);
    expect(recognitionCandidates({...base,sttApiKey:'configured'}).map((x:any)=>x.provider)).toEqual(['stt.ai']);
  });
  it('ships identical PRIVATE normalizers and aligners in installed runtime and package',()=>{
    for(const name of ['caption-align.mjs','caption-normalize.mjs','transcription-recovery.mjs'])expect(fs.readFileSync('src/templates/creative/illustrated-paper-clean/'+name,'utf8')).toBe(fs.readFileSync('load-templates/creative-illustrated-paper-clean/src/templates/creative/illustrated-paper-clean/'+name,'utf8'));
  });
});
