import fs from 'node:fs';
import {createHash} from 'node:crypto';
export const voiceProfile=JSON.parse(fs.readFileSync(new URL('./voice-profile.json',import.meta.url),'utf8'));
export function narrationPrompt(text){
  if(typeof text!=='string'||!text.trim())throw Error('Missing approved narration');
  return `VOICE DIRECTION (instructions only, do not speak):\n${voiceProfile.direction}\n\nTRANSCRIPT (read verbatim):\n${text}`;
}
export function voiceRecord(text,provider,model,voice){
  return {provider,model,voice,styleId:provider==='gemini'?voiceProfile.styleId:null,styleApplied:provider==='gemini',scriptSha256:createHash('sha256').update(text).digest('hex'),profileSha256:createHash('sha256').update(JSON.stringify(voiceProfile)).digest('hex'),createdAt:new Date().toISOString(),pronunciationVerified:false,bitIdenticalAcrossRequestsGuaranteed:false};
}
