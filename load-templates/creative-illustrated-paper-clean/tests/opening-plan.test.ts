import {expect,it} from 'vitest';
import {validatePaperPlans,assertSketchContract,assertOpeningMedia} from '../src/templates/creative/illustrated-paper-clean/SketchContract';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
// @ts-expect-error packaged Node helper
import {chooseOpening} from '../src/templates/creative/illustrated-paper-clean/hook-choice.mjs';
const art={subject:'concept',style:'clean-colored-sketch',visualConcept:'A particular research situation with natural-colored subjects on white',purpose:'Introduce the actual situation in the script',whySimplerInsufficient:'The user requires a reference-style opening image; prose does not replace it'};
const input={userChoice:null,suppliedSuitable:false,generationAvailable:true,generatedArtwork:art};
function scene(i:number,sketch=false):SceneBrief{
  const opening=i===0,target=opening?'illustration':'diagram';
  return {id:'s'+i,startFrame:i*200,durationFrames:200,contentKind:'story',relation:opening?'opening':'next-step',layoutConcept:'layout'+i,illustrationKey:'visual'+i,transition:opening?'fade':'slide-up',transitionReason:'Continue the explanation',ideaMotion:'reveal',...(opening?{openingPlan:{mode:'ai-generated' as const,artworkStyle:'clean-colored-sketch' as const,assetPath:'illustrations/opening.png',reason:'Required opening image',...(sketch?{sketchReason:'Reveal the situation in narrated order'}:{})},generatedArtwork:art as SceneBrief['generatedArtwork']}:{}),visualPlan:{assetKind:'generated',target,treatment:sketch?'sketch':'ordinary',reason:'Explain the situation'},secondaryPlan:[],secondaryOmissionReason:'Isolated main visual fixture',...(sketch?{sketchReveal:{enabled:true,importance:'primary' as const,target,direction:opening?'rows' as const:'columns' as const,startFrame:50,durationFrames:80,reason:'Explain the main relationship'}}:{})};
}
const validate=(briefs:SceneBrief[])=>validatePaperPlans(briefs,briefs);
it('always requires the opening image; retired optional fields from an old input cannot change the decision',()=>{
  for(const patch of [{},{adequateAlternative:'text',aiAddsMeaning:false},{adequateAlternative:'code',codeAddsMeaning:true},{aiAddsMeaning:'false',codeAddsMeaning:'false',imageValue:'decoration'}])expect(chooseOpening({...input,...patch})).toMatchObject({mode:'ai-generated',createImage:true,mainReveal:'ordinary'});
});
it('blocks none/code and fabricated exception metadata, including the CAPM slash-command claim',()=>{
  for(const userChoice of ['none','code'])expect(()=>chooseOpening({...input,userChoice,userChoiceRequest:'/gen-video --template creative-illustrated-paper-clean --gemini Achird --audio=sfx'})).toThrow('requires an opening sketch image');
  const valid=scene(0);
  const fake={...valid,generatedArtwork:undefined,openingPlan:{mode:'none',reason:'Text is sufficient',userOverride:'User prompt explicitly specifies text opening for hook: /gen-video --template creative-illustrated-paper-clean --gemini Achird --audio=sfx'},visualPlan:{target:'text',assetKind:'text-only',treatment:'ordinary',reason:'Question'}} as unknown as SceneBrief;
  expect(()=>validate([fake])).toThrow('none/code are not supported');
  expect(()=>validate([{...valid,openingPlan:{...valid.openingPlan!,userOverride:'Some agent-written claim'}} as SceneBrief])).toThrow('override fields are not supported');
});
it('stops for unavailable generation rather than pretending a text fallback meets the image requirement',()=>{
  expect(chooseOpening({...input,generationAvailable:false})).toMatchObject({mode:'ai-generated',needsInput:true,createImage:false});
  expect(chooseOpening({...input,generationAvailable:false,suppliedSuitable:true,suppliedStyle:'clean-colored-sketch'})).toMatchObject({mode:'supplied',createImage:false});
});
it('accepts supplied matching sketches while a photo does not replace the required style',()=>{
  expect(chooseOpening({...input,suppliedSuitable:true,suppliedStyle:'clean-colored-sketch'})).toMatchObject({mode:'supplied',createImage:false});
  expect(chooseOpening({...input,suppliedSuitable:true,suppliedStyle:'photo'})).toMatchObject({mode:'ai-generated',createImage:true});
  expect(()=>chooseOpening({...input,generatedArtwork:{...art,style:'naturalistic'}})).toThrow('Opening requires');
});
it('keeps required sketch-image appearance independent of optional drawing-hand movement',()=>{
  const choice={...input,sketchAddsMeaning:true,sketchReason:'Reveal participants in spoken order'};
  expect(chooseOpening(choice)).toMatchObject({mainReveal:'sketch'});
  expect(chooseOpening({...choice,userSketchChoice:false})).toMatchObject({mode:'ai-generated',mainReveal:'ordinary'});
  expect(()=>chooseOpening({...choice,sketchReason:''})).toThrow('separate sketchReason');
});
it('checks required style, actual video-local asset path and first-scene metadata',()=>{
  const b=scene(0);expect(()=>validate([b])).not.toThrow();
  expect(()=>validate([{...b,openingPlan:undefined}])).toThrow('requires openingPlan');
  expect(()=>validate([{...b,openingPlan:{...b.openingPlan!,artworkStyle:undefined}}])).toThrow('artworkStyle');
  for(const assetPath of ['', '../elsewhere.png','https://remote/image.png','C:/outside.png','/outside.png','illustrations/fake.svg','assets/illustrated-paper-clean/style-references/house-car-reference.png'])expect(()=>validate([{...b,openingPlan:{...b.openingPlan!,assetPath}}])).toThrow();
  expect(()=>validate([{...b,generatedArtwork:{...b.generatedArtwork!,style:'modern-data-sketch'}}])).toThrow('differs');
});
it('requires the declared image in actual media by midpoint; missing, wrong, hand-only or reference metadata does not suffice',()=>{
  const b=scene(0);
  expect(()=>assertOpeningMedia(b,[],99)).not.toThrow();
  for(const sources of [[],['other.png'],['assets/illustrated-paper-clean/writing-hand-reference.png']])expect(()=>assertOpeningMedia(b,sources,100)).toThrow('absent');
  for(const source of ['illustrations/opening.png','/static/illustrations/opening.png','http://local/illustrations/opening.png','url("illustrations/opening.png")'])expect(()=>assertOpeningMedia(b,[source],100)).not.toThrow();
  expect(()=>assertOpeningMedia(scene(1),[],150)).not.toThrow();
});
it('rejects forged override fields in actual media checks even if an image is present',()=>{
  const b={...scene(0),openingPlan:{...scene(0).openingPlan!,userOverride:'Skip image because slash command does not say image'}} as SceneBrief;
  expect(()=>assertOpeningMedia(b,['illustrations/opening.png'],150)).toThrow('not supported');
});
it('opening artwork and title writing never substitute for main body sketch coverage',()=>{
  expect(()=>validate([scene(0),scene(1,true)])).not.toThrow();
  expect(()=>validate([scene(0),scene(1)])).toThrow('need 1 of 1 generated body');
  expect(()=>validate([scene(0,true),scene(1)])).toThrow('need 1 of 1 generated body');
  expect(()=>assertSketchContract(scene(0,true),[],[{startFrame:0,durationFrames:20}])).toThrow('exactly one');
});
it('requires a separate hand justification and reserves opening for the first scene',()=>{
  const b=scene(0,true);
  expect(()=>validate([{...b,openingPlan:{...b.openingPlan!,sketchReason:undefined}}])).toThrow('separate openingPlan.sketchReason');
  expect(()=>validate([scene(0),{...scene(1,true),relation:'opening'}])).toThrow('only the first');
});
