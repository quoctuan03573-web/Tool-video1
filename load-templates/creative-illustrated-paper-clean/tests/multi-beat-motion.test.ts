import {it,expect} from 'vitest';
import {readableSecondaryPose,readableItemPose,secondaryItemWindow} from '../src/templates/creative/illustrated-paper-clean/Choreography';
import {secondaryFamily,auditSecondaryDiversity} from '../src/templates/creative/illustrated-paper-clean/secondary-diversity.mjs';
it('separates label and explanation beats with exact completion and seek determinism',()=>{
 const first=secondaryItemWindow('label-first',0,2,50),second=secondaryItemWindow('label-first',1,2,50);
 expect(first.offset+first.duration).toBeLessThan(second.offset+second.duration);
 expect(second.offset).toBeGreaterThan(0);expect(second.offset+second.duration).toBe(50);
 for(const mode of ['label-first','cascade','alternating-in'] as const){
  const count=mode==='label-first'?2:4;
  for(const frame of [0,7,18,35,50,70,35,7,50])for(let i=0;i<count;i++){
   const w=secondaryItemWindow(mode,i,count,50),p=(frame-w.offset)/w.duration;
   expect(readableItemPose(mode,p,i)).toEqual(readableItemPose(mode,p,i));
   if(frame>=50)expect(readableItemPose(mode,p,i)).toEqual({});
   expect(readableItemPose(mode,p,i)).not.toHaveProperty('clipPath');
  }
 }
 expect(()=>secondaryItemWindow('label-first',0,3,50)).toThrow();
});
it('uses opposed whole-item directions without pretending directions add families',()=>{
 expect(readableItemPose('alternating-in',0,0).transform).toBe('translate(-64px,0px)');
 expect(readableItemPose('alternating-in',0,1).transform).toBe('translate(64px,0px)');
 expect(secondaryFamily('alternating-in')).toBe(secondaryFamily('cascade'));
 expect(secondaryFamily('bracket-in')).toBe(secondaryFamily('scale'));
 expect(readableSecondaryPose('rail-in',0).transform).toBe('translate(40px,0px)');
});
it('rejects token diversity in longer videos even when old three-family minimum passes',()=>{
 const make=(modes:string[])=>[{id:'opening',startFrame:0,secondaryPlan:[]},{id:'body',startFrame:300,secondaryPlan:modes.map((mode,i)=>({id:String(i),mode,startFrame:i*60}))}];
 expect(auditSecondaryDiversity(make(['rise','scale','line-reveal','rise','scale','line-reveal','rise','scale'])).ok).toBe(false);
 const varied=['rail-in','label-first','bracket-in','cascade','slide-left','line-reveal','alternating-in','rail-in','label-first','bracket-in','slide-right','line-reveal'];
 expect(auditSecondaryDiversity(make(varied)).ok).toBe(true);
});
