import {describe,it,expect} from 'vitest';
import {assertSketchContract,validatePaperPlans,type ActualSketch} from '../src/templates/creative/illustrated-paper-clean/SketchContract';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
const brief:SceneBrief={id:'a',startFrame:0,durationFrames:200,contentKind:'story',relation:'opening',openingPlan:{mode:'supplied',artworkStyle:'clean-colored-sketch',assetPath:'illustrations/hook.png',reason:'Required matching sketch',sketchReason:'Reveal the main situation separately from the title'},layoutConcept:'research-context',illustrationKey:'context',transition:'fade',transitionReason:'Opening',ideaMotion:'reveal',secondaryPlan:[],secondaryOmissionReason:'Isolated main-visual fixture',visualPlan:{target:'illustration',treatment:'sketch',assetKind:'generated',reason:'Main figure'},sketchReveal:{enabled:true,importance:'primary',target:'illustration',direction:'rows',startFrame:50,durationFrames:80,reason:'Reveal situation'}};
const actual:ActualSketch={enabled:true,importance:'primary',direction:'rows',startFrame:50,durationFrames:80};
const ordinary={...brief,openingPlan:{...brief.openingPlan!,sketchReason:undefined},visualPlan:{...brief.visualPlan!,treatment:'ordinary' as const},sketchReveal:undefined};
describe('real main-visual sketch contract',()=>{
  it('blocks a title-only scene even when its spec claims sketching',()=>{
    expect(()=>assertSketchContract(brief,[],[{startFrame:0,durationFrames:20}])).toThrow('rendered scene');
    expect(()=>assertSketchContract(brief,[{...actual,enabled:false}])).toThrow('enabled primary');
    expect(()=>assertSketchContract(brief,[{...actual,importance:'secondary'}])).toThrow('enabled primary');
  });
  it('requires the real direction/timing and separates title and main hands',()=>{
    expect(()=>assertSketchContract(brief,[actual],[{startFrame:0,durationFrames:20}])).not.toThrow();
    expect(()=>assertSketchContract(brief,[{...actual,startFrame:60}])).toThrow('differs');
    expect(()=>assertSketchContract(brief,[actual],[{startFrame:10,durationFrames:45}])).toThrow('overlap');
    expect(()=>assertSketchContract(brief,[actual,actual])).toThrow('exactly one');
  });
  it('requires visual plans while allowing an ordinary reveal of the required sketch image',()=>{
    expect(()=>validatePaperPlans([brief],[brief])).not.toThrow();
    expect(()=>validatePaperPlans([{...brief,visualPlan:undefined}],[brief])).toThrow('visualPlan');
    expect(()=>validatePaperPlans([ordinary],[ordinary])).not.toThrow();
  });
  it('keeps real capture body scenes free of mandatory sketching, with a valid image opening',()=>{
    const capture:SceneBrief={...ordinary,id:'capture',startFrame:200,relation:'next-step',openingPlan:undefined,layoutConcept:'actual-screen',illustrationKey:'capture',transition:'slide-up',visualPlan:{target:'diagram',treatment:'ordinary',reason:'Real screen',assetKind:'real-capture'}};
    expect(()=>validatePaperPlans([ordinary,capture],[ordinary,capture])).not.toThrow();
    expect(()=>assertSketchContract(capture,[])).not.toThrow();
    expect(()=>assertSketchContract(capture,[actual])).toThrow('conflicts');
  });
  it('also applies to a story illustration rather than only research diagrams',()=>{
    expect(()=>validatePaperPlans([ordinary],[ordinary])).not.toThrow();
  });
});
