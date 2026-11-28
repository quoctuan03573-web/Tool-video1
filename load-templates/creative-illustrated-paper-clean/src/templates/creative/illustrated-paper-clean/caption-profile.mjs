import {assertPaperTemplate} from './template-scope.mjs';

// Only the selected template opts into this list/policy. No shared defaults or
// other profiles are mutated. Term/numeric equivalences live in its aligner.
export function recognitionCandidates({groqApiKey,groqModel='whisper-large-v3-turbo',sttApiKey,groq,stt}) {
  const candidates=[];
  if(groqApiKey){
    candidates.push({provider:'groq',model:groqModel,run:()=>groq(groqModel)});
    const alternate=groqModel==='whisper-large-v3'?'whisper-large-v3-turbo':'whisper-large-v3';
    candidates.push({provider:'groq',model:alternate,run:()=>groq(alternate)});
  }
  if(sttApiKey)candidates.push({provider:'stt.ai',model:null,run:stt});
  return candidates;
}
export const captionProfile=Object.freeze({
  assertSelection:assertPaperTemplate,
  makeCandidates:recognitionCandidates,
  retryOnAlignment:true,
  recordAttempts:true,
  timeoutMs:120000,
});
