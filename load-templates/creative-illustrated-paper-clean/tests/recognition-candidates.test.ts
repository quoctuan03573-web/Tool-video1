import {it,expect} from 'vitest';
// @ts-expect-error private Node profile
import {recognitionCandidates} from '../src/templates/creative/illustrated-paper-clean/caption-profile.mjs';
it('tries two distinct configured Groq recognizers at most, whichever is first',async()=>{
 for(const first of ['whisper-large-v3','whisper-large-v3-turbo']){
  const calls:string[]=[];const candidates=recognitionCandidates({groqApiKey:'present',groqModel:first,groq:(m:string)=>calls.push(m)});
  expect(candidates).toHaveLength(2);expect(candidates[0].model).toBe(first);
  await candidates[0].run();await candidates[1].run();expect(new Set(calls).size).toBe(2);
 }
 expect(recognitionCandidates({})).toHaveLength(0);
});
