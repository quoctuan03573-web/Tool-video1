import {expect,it} from 'vitest';
import {validatePaperPlans,assertSketchContract} from '../src/templates/creative/illustrated-paper-clean/SketchContract';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
function make(count:number,selected=count):SceneBrief[]{
  const directions=['rows','columns','curve','arc','zigzag','bars-up'] as const;
  return Array.from({length:count},(_,i)=>({id:'scene-'+i,startFrame:i*200,durationFrames:200,contentKind:i?'process':'story',relation:i?'next-step':'opening',...(i===0?{openingPlan:{mode:'supplied' as const,artworkStyle:'clean-colored-sketch' as const,assetPath:'illustrations/opening.png',reason:'Required reference-style image',...(i<selected?{sketchReason:'Reveal the separate opening image'}:{})}}:{}),layoutConcept:'layout-'+i,illustrationKey:'visual-'+i,transition:i===0?'fade':i%2?'slide-up':'wipe-left',transitionReason:'Same-page explanation',ideaMotion:'reveal',secondaryPlan:[],secondaryOmissionReason:'Main-only fixture',visualPlan:{target:i?'diagram':'illustration',assetKind:'generated',treatment:i<selected?'sketch':'ordinary',reason:'Main explanation'},...(i<selected?{sketchReveal:{enabled:true,importance:'primary',target:i?'diagram':'illustration',direction:directions[i%directions.length],startFrame:50,durationFrames:80,reason:'Explain primary block'}}:{})}));
}
const validate=(briefs:SceneBrief[])=>validatePaperPlans(briefs,briefs);
it('rejects renaming all body explanations to text-only exemptions',()=>{
  const briefs=make(6,0).map((b,i)=>i?{...b,contentKind:'story' as const,visualPlan:{target:'text' as const,treatment:'ordinary' as const,assetKind:'text-only' as const,reason:'Incorrect blanket exemption'}}:b);
  expect(()=>validate(briefs)).toThrow('Too many text-only');
  briefs[1]={...briefs[1],contentKind:'process',visualPlan:{...briefs[1].visualPlan!,target:'diagram'}};
  expect(()=>validate(briefs)).toThrow('text-only');
});
it('requires 60% body coverage while allowing selective ordinary visuals',()=>{
  expect(()=>validate(make(6,3))).toThrow('need 3');
  expect(()=>validate(make(6,4))).not.toThrow();
});
it('allows real screen tutorials and a text CTA after the required image opening',()=>{
  const briefs=make(4,0).map((b,i)=>i===0?b:i===3?{...b,contentKind:'service' as const,visualPlan:{target:'text' as const,treatment:'ordinary' as const,assetKind:'text-only' as const,reason:'Plain CTA'}}:{...b,contentKind:'tutorial' as const,visualPlan:{...b.visualPlan!,assetKind:'real-capture' as const}});
  expect(()=>validate(briefs)).not.toThrow();
});
it('requires justified continuation rather than repeating a layout',()=>{
  const briefs=make(2);briefs[1].layoutConcept=briefs[0].layoutConcept;
  expect(()=>validate(briefs)).toThrow('repeated illustration/layout');
  briefs[1].continuesVisualFrom=briefs[0].id;
  expect(()=>validate(briefs)).toThrow('continuationReason');
  briefs[1].continuationReason='Develop the same model with the next relationship';
  expect(()=>validate(briefs)).not.toThrow();
});
it('requires a content reason for repeated paths and checks actual geometry',()=>{
  const briefs=make(2);briefs[1].sketchReveal!.direction='rows';
  expect(()=>validate(briefs)).toThrow('repeated sketch choreography');
  briefs[1].sketchReveal!.repetitionReason='Continue inspecting the same figure';
  expect(()=>validate(briefs)).not.toThrow();
  expect(()=>assertSketchContract(briefs[0],[{enabled:true,importance:'primary',direction:'rows',startFrame:50,durationFrames:80,bands:7}])).toThrow('bands/strokes');
});
