import {expect,it} from 'vitest';
import {assertGeneratedArtwork} from '../src/templates/creative/illustrated-paper-clean/artwork-policy.mjs';
// @ts-expect-error packaged Node planner
import {chooseOpening} from '../src/templates/creative/illustrated-paper-clean/hook-choice.mjs';
import {validatePaperPlans} from '../src/templates/creative/illustrated-paper-clean/SketchContract';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
const art={subject:'concept',style:'clean-colored-sketch',visualConcept:'A particular contemporary survey situation on white',purpose:'Show the survey context',whySimplerInsufficient:'The user requires a sketch opening; the context is specific to this script'};
const input={userChoice:null,suppliedSuitable:false,generationAvailable:true,generatedArtwork:art};
it('retains contextual data/future styles in body artwork while requiring the reference-style opening',()=>{
  for(const style of ['modern-data-sketch','future-data-sketch']){
    const modern={...art,style,visualConcept:'Abstract data connections in a relevant contemporary research setting'};
    expect(()=>assertGeneratedArtwork(modern)).not.toThrow();
    expect(()=>chooseOpening({...input,generatedArtwork:modern})).toThrow('Opening requires');
  }
});
it('requires a relevant concept and keeps exact numerical charts separate from art',()=>{
  expect(()=>assertGeneratedArtwork({...art,style:'future-data-sketch',visualConcept:''})).toThrow('specific visualConcept');
  expect(()=>assertGeneratedArtwork({...art,style:'modern-data-sketch',visualConcept:' '})).toThrow('specific visualConcept');
  expect(()=>chooseOpening({...input,generatedArtwork:{...art,subject:'chart'}})).toThrow('Do not generate software');
});
it('blocks generated software UI, statistical outputs and charts without silently replacing the opening with text',()=>{
  for(const subject of ['software-ui','data-output','chart']){
    expect(()=>chooseOpening({...input,userChoice:'ai-generated',generatedArtwork:{...art,subject}})).toThrow('Do not generate software');
    expect(()=>assertGeneratedArtwork({...art,subject})).toThrow('Do not generate software');
  }
});
it('requires the actual image plan and style rather than generic promises',()=>{
  expect(()=>chooseOpening({...input,generatedArtwork:undefined})).toThrow('requires generatedArtwork');
  expect(()=>assertGeneratedArtwork({...art,whySimplerInsufficient:''})).toThrow('whySimplerInsufficient');
  expect(()=>assertGeneratedArtwork({...art,style:'vintage'})).toThrow('No default vintage');
  expect(()=>assertGeneratedArtwork({...art,style:'user-requested'})).toThrow('actual requestedStyle');
  expect(()=>assertGeneratedArtwork({...art,style:'user-requested',requestedStyle:'Explicit historical art request for a body image'})).not.toThrow();
});
it('requires an opening image even when text/native graphics already communicate the facts',()=>{
  expect(chooseOpening(input)).toMatchObject({mode:'ai-generated',createImage:true,generatedArtwork:art});
  expect(chooseOpening({...input,adequateAlternative:'code',codeAddsMeaning:true})).toMatchObject({mode:'ai-generated',createImage:true});
});
it('checks the bitmap artwork plan at render time as well as planner time',()=>{
  const brief:SceneBrief={id:'hook',startFrame:0,durationFrames:180,contentKind:'story',relation:'opening',openingPlan:{mode:'ai-generated',artworkStyle:'clean-colored-sketch',assetPath:'illustrations/opening.png',reason:'Required sketch image'},layoutConcept:'concept',illustrationKey:'context',transition:'fade',transitionReason:'Open',ideaMotion:'reveal',visualPlan:{assetKind:'generated',target:'illustration',treatment:'ordinary',reason:'Main image'},secondaryPlan:[],secondaryOmissionReason:'Isolated main visual fixture'};
  expect(()=>validatePaperPlans([brief],[brief])).toThrow('requires generatedArtwork');
  const withArt={...brief,generatedArtwork:art} as SceneBrief;
  expect(()=>validatePaperPlans([withArt],[withArt])).not.toThrow();
  expect(()=>validatePaperPlans([{...withArt,generatedArtwork:{...art,subject:'data-output'}} as unknown as SceneBrief],[brief])).toThrow('Do not generate software');
});
