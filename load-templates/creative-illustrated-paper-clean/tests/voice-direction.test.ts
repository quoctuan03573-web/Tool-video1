import {expect,it} from 'vitest';
// @ts-expect-error packaged Node module
import {narrationPrompt,voiceRecord} from '../src/templates/creative/illustrated-paper-clean/voice-direction.mjs';
it('keeps approved narration verbatim after separate stable style instructions',()=>{
  const script="Cronbach's Alpha: -0,12. SPSS và SmartPLS.";
  expect(narrationPrompt(script).split('TRANSCRIPT (read verbatim):\n')[1]).toBe(script);
  expect(narrationPrompt(script)).toContain('Không tự tăng tốc');
  expect(()=>narrationPrompt('')).toThrow();
});
it('records actual provider/model/voice and honest style/pronunciation limits',()=>{
  const record=voiceRecord('Kịch bản','gemini','configured-model','Achird');
  expect(record.styleApplied).toBe(true);expect(record.styleId).toBe('research-advisor-v1');
  expect(record.scriptSha256).toHaveLength(64);expect(record.pronunciationVerified).toBe(false);
  expect(voiceRecord('Kịch bản','elevenlabs','eleven_v3','custom').styleApplied).toBe(false);
});
