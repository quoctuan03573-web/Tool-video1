import {expect,it} from 'vitest';
import {PAGE_TRANSITIONS,paperOverlayStyle,peelPolygon,transitionFamily} from '../src/templates/creative/illustrated-paper-clean/transitionMotion';
import {secondaryPose,validateChoreography,type RevealMode} from '../src/templates/creative/illustrated-paper-clean/Choreography';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
const added=['reveal-center','reveal-diagonal','iris-reveal','pop-up','unfold-down','unfold-right'] as const;
it('opens all added supporting effects progressively, remains opaque and settles after backwards seeking',()=>{
  for(const mode of added){
    expect(secondaryPose(mode,0).clipPath).not.toBe(secondaryPose(mode,1).clipPath);
    const mid=secondaryPose(mode,.45);secondaryPose(mode,1);expect(secondaryPose(mode,.45)).toEqual(mid);
    expect(JSON.stringify(mid)).not.toMatch(/opacity|blur|NaN/);
    expect(secondaryPose(mode,1).transform).toBeUndefined();
  }
});
it('supports vertical turns, rolls, corner peels and wipes while preserving the original horizontal turn direction',()=>{
  for(const name of ['page-up','page-down','roll-up','roll-down','peel-top-right','peel-bottom-left','wipe-up','wipe-down'])expect(PAGE_TRANSITIONS).toContain(name);
  expect(paperOverlayStyle('page-left',0).transform).toBe('rotateY(0deg)');
  expect(paperOverlayStyle('page-left',1).transform).toBe('rotateY(-105deg)');
  expect(paperOverlayStyle('page-up',1).transform).toBe('rotateX(105deg)');
  expect(paperOverlayStyle('page-down',1).transform).toBe('rotateX(-105deg)');
  for(const kind of ['roll-up','roll-down','peel-top-right','peel-bottom-left'] as const){
    const mid=paperOverlayStyle(kind,.5);expect(mid.clipPath).not.toBe(paperOverlayStyle(kind,0).clipPath);
    expect(paperOverlayStyle(kind,1).clipPath).not.toBe(mid.clipPath);
    expect(JSON.stringify(mid)).not.toMatch(/opacity|blur|NaN/);
  }
  expect(peelPolygon('peel-top-right',.3)).not.toBe(peelPolygon('peel-bottom-left',.3));
});
function scene(i:number,transition:SceneBrief['transition'],relation:SceneBrief['relation']):SceneBrief{
 return {id:'m'+i,startFrame:i*180,durationFrames:180,contentKind:'story',relation,layoutConcept:'l'+i,illustrationKey:'v'+i,transition,transitionReason:'Specific relation',ideaMotion:'reveal',secondaryPlan:[{id:'note',role:'note',mode:(['reveal-center','pop-up','unfold-down'] as RevealMode[])[i%3],startFrame:100,durationFrames:30,reason:'Supporting explanation after main visual'}]};
}
it('counts all paper families together so adding a roll or peel cannot bypass the paper budget',()=>{
 const valid=[scene(0,'fade','opening'),scene(1,'page-up','new-chapter'),scene(2,'slide-up','next-step'),scene(3,'roll-up','contrast')];
 expect(()=>validateChoreography(valid,valid)).not.toThrow();
 const excessive=[...valid,scene(4,'peel-top-right','new-chapter')];
 expect(()=>validateChoreography(excessive,excessive)).toThrow('Page turns dominate');
 expect(transitionFamily('page-up')).toBe(transitionFamily('page-down'));
 const wrong=[scene(0,'fade','opening'),scene(1,'roll-up','next-step')];
 expect(()=>validateChoreography(wrong,wrong)).toThrow('ordinary steps');
});
