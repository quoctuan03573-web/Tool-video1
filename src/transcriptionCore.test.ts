import {describe,it,expect,vi} from 'vitest';
import fs from 'node:fs';
// @ts-expect-error Shared Node module
import {defaultCandidates,transcribeAndAlign,TRANSCRIPTION_API_VERSION} from '../scripts/transcription-core.mjs';
// @ts-expect-error Private profile, not globally registered
import {captionProfile} from './templates/creative/illustrated-paper-clean/caption-profile.mjs';

describe('neutral core with explicit template extensions',()=>{
  it('keeps shared defaults independent of a selected profile and its extra candidates',()=>{
    const options={groqApiKey:'configured',groqModel:'whisper-large-v3-turbo',sttApiKey:'configured',groq:vi.fn(),stt:vi.fn()};
    const before=defaultCandidates(options).map((c:any)=>[c.provider,c.model]);
    expect(captionProfile.makeCandidates(options)).toHaveLength(3);
    expect(defaultCandidates(options).map((c:any)=>[c.provider,c.model])).toEqual(before);
    expect(before).toEqual([['groq','whisper-large-v3-turbo'],['stt.ai',null]]);
    expect(TRANSCRIPTION_API_VERSION).toBe(1);
  });
  it('stops on alignment failure by default even when another provider is configured',async()=>{
    const next=vi.fn(),error=Object.assign(Error('ambiguous'),{details:{missing:1,extra:0,uncertain:0}});
    await expect(transcribeAndAlign({referenceText:'approved',aligner:()=>{throw error;},candidates:[{run:async()=>({words:[]})},{run:next}]})).rejects.toThrow('ambiguous');
    expect(next).not.toHaveBeenCalled();
  });
  it('falls back on API error with default settings',async()=>{
    const raw={words:[]},aligner=vi.fn(()=>({timeline:{words:[]},report:{verbatim:true}}));
    const result=await transcribeAndAlign({referenceText:'approved',aligner,candidates:[{run:async()=>{throw Error('API down');}},{run:async()=>raw}]});
    expect(aligner).toHaveBeenCalledOnce();expect(result.raw).toBe(raw);
    expect(result.attempts.map((a:any)=>a.status)).toEqual(['provider_error','passed']);
  });
  it('does not leak an opted-in alignment retry into the next common invocation',async()=>{
    const aligner=()=>{throw Object.assign(Error('ambiguous'),{details:{missing:1,extra:0,uncertain:0}});};
    const optedNext=vi.fn(async()=>({words:[]})),commonNext=vi.fn();
    await expect(transcribeAndAlign({referenceText:'approved',aligner,retryOnAlignment:true,candidates:[{run:async()=>({})},{run:optedNext}]})).rejects.toThrow();
    await expect(transcribeAndAlign({referenceText:'approved',aligner,candidates:[{run:async()=>({})},{run:commonNext}]})).rejects.toThrow();
    expect(optedNext).toHaveBeenCalledOnce();expect(commonNext).not.toHaveBeenCalled();
  });
  it('requires an injected aligner and keeps shared source free of template terms/imports',async()=>{
    await expect(transcribeAndAlign({referenceText:'approved',candidates:[]})).rejects.toThrow('aligner is required');
    for(const name of ['transcription-core.mjs','transcription-attempts.mjs']){
      const source=fs.readFileSync('scripts/'+name,'utf8');
      expect(source).not.toMatch(/illustrated-paper|Cronbach|SmartPLS|straightlining|standarddeviation/);
    }
  });
});
