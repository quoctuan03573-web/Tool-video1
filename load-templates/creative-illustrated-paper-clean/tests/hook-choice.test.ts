import fs from 'node:fs';
import {expect,it} from 'vitest';
// @ts-expect-error packaged Node policy tool
import {chooseHook,chooseOpening} from '../src/templates/creative/illustrated-paper-clean/hook-choice.mjs';
const cases=JSON.parse(fs.readFileSync(new URL('../src/templates/creative/illustrated-paper-clean/hook-choice-cases.json',import.meta.url),'utf8'));
for(const c of cases)it(c.name,()=>{
  const actual=chooseHook(c.input);expect(actual.mode).toBe(c.expected);
  expect(actual.createImage).toBe(c.createImage??(c.expected==='ai-generated'));
  expect(actual.needsInput??false).toBe(c.needsInput??false);
  expect(chooseOpening(c.input)).toMatchObject({mode:c.expected,mainReveal:c.expectedMainReveal??'ordinary'});
});
it('does not treat an unavailable generator as successful generation or silently remove the required image',()=>{
  expect(chooseHook({userChoice:'ai-generated',suppliedSuitable:false,generationAvailable:false})).toMatchObject({mode:'ai-generated',needsInput:true,createImage:false});
});
it('rejects string booleans in current source/tool/hand controls',()=>{
  for(const field of ['suppliedSuitable','generationAvailable','sketchAddsMeaning'])expect(()=>chooseHook({userChoice:null,suppliedSuitable:false,generationAvailable:false,[field]:'false'})).toThrow('real boolean');
});
