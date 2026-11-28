import {describe,it,expect} from 'vitest';
import {assertEmphasisContract,type ActualEmphasis} from '../src/templates/creative/illustrated-paper-clean/SketchContract';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
const brief:SceneBrief={id:'a',startFrame:0,durationFrames:200,contentKind:'results',numericEvidence:'provided',relation:'opening',layoutConcept:'table',illustrationKey:'data',transition:'fade',transitionReason:'Opening',ideaMotion:'reveal',emphasisPlan:[]};
const emphasis:ActualEmphasis={enabled:true,text:'−0.24',kind:'circle',reason:'Main reported value',startFrame:20};
describe('actual highlight budget',()=>{
  it('rejects unplanned and excessive highlights',()=>{
    expect(()=>assertEmphasisContract(brief,[emphasis],100)).toThrow('unplanned');
    const planned={...brief,emphasisPlan:[{text:emphasis.text,kind:emphasis.kind,reason:emphasis.reason!,startFrame:20}]};
    expect(()=>assertEmphasisContract(planned,[emphasis],100)).not.toThrow();
    expect(()=>assertEmphasisContract(planned,[emphasis,emphasis],100)).toThrow('excess');
  });
  it('requires the actual phrase/reason/timing and waits for its planned beat',()=>{
    const planned={...brief,emphasisPlan:[{text:emphasis.text,kind:emphasis.kind,reason:emphasis.reason!,startFrame:20}]};
    expect(()=>assertEmphasisContract(planned,[],10)).not.toThrow();
    expect(()=>assertEmphasisContract(planned,[],30)).toThrow('missing');
    expect(()=>assertEmphasisContract(planned,[{...emphasis,text:'Wrong phrase'}],30)).toThrow('differs');
    expect(()=>assertEmphasisContract(planned,[{...emphasis,reason:'Decoration'}],30)).toThrow('differs');
  });
});
