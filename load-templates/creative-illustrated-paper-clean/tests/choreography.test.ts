import {expect,it} from 'vitest';
import {validateChoreography,assertSecondaryContract,secondaryPose} from '../src/templates/creative/illustrated-paper-clean/Choreography';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
function sequence():SceneBrief[]{
  return Array.from({length:6},(_,i)=>({id:`s${i}`,startFrame:i*240,durationFrames:240,contentKind:'process',relation:(['opening','new-chapter','next-step','contrast','new-chapter','previous-step'] as const)[i],layoutConcept:`l${i}`,illustrationKey:`v${i}`,transition:(['fade','page-left','slide-up','wipe-left','page-right','slide-down'] as const)[i],transitionReason:'Content relationship',ideaMotion:'reveal',secondaryPlan:[{id:'note',role:'note',mode:(['slide-left','unfold-down','scale'] as const)[i%3],startFrame:140,durationFrames:25,reason:'Explain the main graphic after it is shown'}]}));
}
it('accepts context-driven transitions and distinct secondary entrances',()=>{
  const b=sequence();expect(()=>validateChoreography(b,b)).not.toThrow();
});
it('rejects all-book scenes, excessive book turns and invented transition metadata',()=>{
  const b=sequence();const books=b.map((s,i)=>({...s,relation:i?'new-chapter' as const:'opening' as const,transition:i?'page-left' as const:'fade' as const}));
  expect(()=>validateChoreography(books,books)).toThrow('two transition families');
  books[5].transition='slide-down';expect(()=>validateChoreography(books,books)).toThrow('Page turns dominate');
  expect(()=>validateChoreography(b,b.map(s=>({...s,transition:'page-left'})))).toThrow('actual transition');
});
it('keeps ordinary steps out of page-turn defaults and checks exact duration',()=>{
  const b=sequence();b[2].transition='page-right';expect(()=>validateChoreography(b,b)).toThrow('ordinary steps');
  const a=sequence();a[1].transitionFrames=20;expect(()=>validateChoreography(a,a.map(s=>({...s,transitionFrames:30})))).toThrow('duration');
});
it('rejects missing secondary plans and one-mode aliases dressed as variety',()=>{
  const b=sequence();expect(()=>validateChoreography(b.map(s=>({...s,secondaryPlan:undefined})),b)).toThrow('secondaryPlan');
  const same=b.map(s=>({...s,secondaryPlan:s.secondaryPlan!.map(p=>({...p,mode:s.id==='s0'?'fade' as const:'wipe-left' as const}))}));
  expect(()=>validateChoreography(same,same)).toThrow('two animated reveal families');
});
it('checks actual secondary identity, role, timing, mode, and stagger count',()=>{
  const b=sequence()[0],p=b.secondaryPlan![0];
  expect(()=>assertSecondaryContract(b,[p],160)).not.toThrow();
  expect(()=>assertSecondaryContract(b,[],160)).toThrow('missing');
  expect(()=>assertSecondaryContract(b,[{...p,mode:'scale'}],160)).toThrow('differs');
  expect(()=>assertSecondaryContract(b,[p,p],160)).toThrow('duplicate');
  b.secondaryPlan=[{...p,mode:'stagger',itemCount:3}];
  expect(()=>assertSecondaryContract(b,[{...p,mode:'stagger',itemCount:2}],160)).toThrow('differs');
});
it('remains opaque, deterministic under backward seek, and settles to stable geometry',()=>{
  const modes=['slide-left','slide-right','slide-down','wipe-right','wipe-down','corner-reveal','line-reveal','scale'] as const;
  for(const mode of modes){const first=secondaryPose(mode,.4);secondaryPose(mode,1);expect(secondaryPose(mode,.4)).toEqual(first);expect(JSON.stringify(secondaryPose(mode,1))).not.toContain('opacity');}
  expect(secondaryPose('slide-left',1).transform).toBe('translateX(0px)');
  expect(secondaryPose('corner-reveal',1).clipPath).toBe('inset(0 0% 0% 0)');
});

it('rejects anonymous entrances even when the scene claims no supporting content',()=>{
 const b=sequence()[0];b.secondaryPlan=[];b.secondaryOmissionReason='Focus on the main diagram';
 expect(()=>assertSecondaryContract(b,[{id:'',role:'note',mode:'rise',startFrame:100,durationFrames:25}],150)).toThrow('unregistered');
});
it('opens slide/scale content progressively rather than showing the whole card on its first frame',()=>{
 for(const mode of ['rise','slide-down','slide-left','slide-right','scale'] as const){
   expect(secondaryPose(mode,0).clipPath).toContain('%');
   expect(secondaryPose(mode,.1).clipPath).not.toBe(secondaryPose(mode,1).clipPath);
   expect(JSON.stringify(secondaryPose(mode,.1))).not.toContain('opacity');
 }
 const b=sequence();b[0].secondaryPlan![0].durationFrames=1;
 expect(()=>validateChoreography(b,b)).toThrow('invalid');
});
