import {describe,it,expect} from 'vitest';
import {phase,writingPose,recommendTreatment,validateSceneBriefs,type SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
describe('writing choreography',()=>{
  it('supports normalized subphases without overlapping text during replacement',()=>{
    for (const p of [0,0.25,0.5,0.75,1]) {
      const before=1-phase(p,0,0.5), after=phase(p,0.5,0.5);
      expect(before*after).toBe(0);
    }
    expect(phase(0.75,0.5,0.5)).toBe(0.5);
  });
  it('keeps the second line hidden during pen-up travel, then writes it',()=>{
    // 80 frames writing, 20/60 split by widths, plus an eight-frame line gap.
    const gap = writingPose(24,[100,300],0,88,100,8);
    expect(gap.lifted).toBe(true); expect(gap.lineProgress).toEqual([1,0]);
    expect(gap.y).toBe(50); // pen rewinds through the gap, not through old text
    const next = writingPose(40,[100,300],0,88,100,8);
    expect(next.y).toBe(100); expect(next.x).toBeCloseTo(60); expect(next.lineProgress[1]).toBeCloseTo(0.2);
  });
  it('has no pen before writing and clears it after completion',()=>{
    expect(writingPose(-1,[100],0,40,100).opacity).toBe(0);
    const end=writingPose(52,[100],0,40,100);
    expect(end.opacity).toBe(0);expect(end.lineProgress).toEqual([1]);
  });
  it('is deterministic when seeking backwards and supports short multi-line titles',()=>{
    const first=writingPose(16,[90,200,50],8,48,80);
    writingPose(90,[90,200,50],8,48,80);
    expect(writingPose(16,[90,200,50],8,48,80)).toEqual(first);
    expect(writingPose(2,[90,200,50],0,3,80).lineProgress.every((p)=>p>=0&&p<=1)).toBe(true);
  });
});
const brief = (id:string,start:number):SceneBrief=>({id,startFrame:start,durationFrames:90,contentKind:'story',relation:'continuation',layoutConcept:id,illustrationKey:id,transition:'fade',transitionReason:'Continue the same topic',ideaMotion:'reveal'});
describe('content-driven planning',()=>{
  it('chooses chapter turns and process direction without randomness',()=>{
    expect(recommendTreatment('model','new-chapter').transition).toBe('page-left');
    expect(recommendTreatment('process','next-step').transition).toBe('slide-up');
    expect(recommendTreatment('process','previous-step').transition).toBe('slide-down');
    expect(recommendTreatment('results','continuation').ideaMotion).toBe('spotlight-cell');
  });
  it('requires full narration coverage and an evidence declaration for results',()=>{
    expect(()=>validateSceneBriefs([brief('a',0),brief('b',91)],180)).toThrow('timing');
    expect(()=>validateSceneBriefs([{...brief('a',0),contentKind:'results'}],90)).toThrow('evidence');
  });
  it('detects repeated illustrations but permits intentional model continuation',()=>{
    const a=brief('a',0);const b={...brief('b',90),illustrationKey:'a'};
    expect(validateSceneBriefs([a,b],180)).toHaveLength(1);
    expect(validateSceneBriefs([a,{...b,continuesVisualFrom:'a'}],180)).toHaveLength(0);
    expect(()=>validateSceneBriefs([a,{...b,continuesVisualFrom:'missing'}],180)).toThrow('continuation');
  });
});
