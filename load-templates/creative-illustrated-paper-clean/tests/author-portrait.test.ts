import {expect,it} from 'vitest';
// @ts-expect-error packaged Node planner
import {chooseOpening} from '../src/templates/creative/illustrated-paper-clean/hook-choice.mjs';
import {assertGeneratedArtwork} from '../src/templates/creative/illustrated-paper-clean/artwork-policy.mjs';
const input={userChoice:null,suppliedSuitable:false,generationAvailable:true,portraitFocus:{name:'Philip Kotler',role:'main-subject'},generatedArtwork:{subject:'portrait',style:'modern-portrait-sketch',visualConcept:'A recognizable portrait of the named author, crisp contemporary pen lines on a clean bright background',purpose:'Help the audience recognize the author introduced in this video',whySimplerInsufficient:'Text communicates the biography but does not provide the same facial recognition or personal connection'}};
it('retains a central author portrait and main hand reveal even if prose can explain the biography',()=>{
  expect(chooseOpening(input)).toMatchObject({mode:'ai-generated',createImage:true,mainReveal:'sketch',openingPlan:{sketchReason:expect.stringContaining('Philip Kotler')}});
  
  expect(()=>assertGeneratedArtwork(input.generatedArtwork)).not.toThrow();
});
it('keeps supplied author media and respects explicit no-image or no-hand choices',()=>{
  expect(chooseOpening({...input,suppliedSuitable:true,suppliedStyle:'modern-portrait-sketch'})).toMatchObject({mode:'supplied',createImage:false,mainReveal:'sketch'});
  expect(()=>chooseOpening({...input,userChoice:'none',userChoiceRequest:'Use a text-only opening for this particular video'})).toThrow('requires an opening sketch image');
  expect(chooseOpening({...input,userSketchChoice:false})).toMatchObject({mode:'ai-generated',createImage:true,mainReveal:'ordinary'});
});
it('does not force portraits for a passing mention or pretend to generate without a tool',()=>{
  expect(()=>chooseOpening({...input,portraitFocus:{...input.portraitFocus,role:'brief-mention'}})).toThrow('actual central idea');
  expect(chooseOpening({...input,generationAvailable:false})).toMatchObject({mode:'ai-generated',needsInput:true,createImage:false,mainReveal:'ordinary'});
  expect(()=>chooseOpening({...input,portraitFocus:{...input.portraitFocus,role:'unknown'}})).toThrow('portraitFocus');
  expect(()=>assertGeneratedArtwork({...input.generatedArtwork,subject:'concept'})).toThrow('subject=portrait');
});
