import {expect,it} from 'vitest';
import {auditSecondaryDiversity,assertSecondaryDiversity} from '../src/templates/creative/illustrated-paper-clean/secondary-diversity.mjs';
import {validateChoreography} from '../src/templates/creative/illustrated-paper-clean/Choreography';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
const make=(modes:string[][])=>modes.map((list,i)=>({id:`s${i}`,startFrame:i*300,secondaryPlan:list.map((mode,j)=>({id:`n${j}`,mode,startFrame:50+j*40}))}));
it('rejects the UTAUT failure: opening masks hide eight identical body entrances',()=>{
 const scenes=make([['fade','fade'],['rise','rise'],['rise','rise'],['rise','rise'],['rise','rise']]);
 const report=auditSecondaryDiversity(scenes);expect(report.ok).toBe(false);expect(report.body.familyCounts).toEqual({slide:8});
 expect(report.violations.map(v=>v.code)).toEqual(expect.arrayContaining(['family-count','dominant-family','family-run']));
 expect(()=>assertSecondaryDiversity(scenes)).toThrow('body-only');
 const briefs=scenes.map((s,i)=>({...s,durationFrames:300,contentKind:'story',relation:i?'next-step':'opening',layoutConcept:`l${i}`,illustrationKey:`v${i}`,transition:i%2?'slide-up':'wipe-left',transitionReason:'Continuation',ideaMotion:'reveal',secondaryPlan:s.secondaryPlan.map(p=>({...p,role:'note',durationFrames:30,reason:'Explain after main visual'}))})) as SceneBrief[];
 expect(()=>validateChoreography(briefs,briefs)).toThrow('Supporting content');
});
it('requires three families for six animated blocks, in both full video and body',()=>{
 expect(auditSecondaryDiversity(make([[],['rise','wipe-left'],['rise','wipe-left'],['rise','wipe-left']])).ok).toBe(false);
 expect(auditSecondaryDiversity(make([['iris-reveal'],['rise','wipe-left'],['rise','wipe-left'],['rise','wipe-left']])).body.requiredFamilies).toBe(3);
});
it('blocks a token third effect hiding a dominant family and counts aliases together',()=>{
 const report=auditSecondaryDiversity(make([[],['rise','slide-up'],['slide-left','slide-down'],['wipe-left','pop-up']]));
 expect(report.body.familyCounts.slide).toBe(6);expect(report.violations.some(v=>v.code==='dominant-family')).toBe(true);
});
it('checks temporal runs after sorting by scene/local time, not array order',()=>{
 const scenes=make([[],['rise','rise','rise','rise','wipe-left','scale','unfold-down']]);
 scenes[1].secondaryPlan.reverse();
 expect(auditSecondaryDiversity(scenes).violations.some(v=>v.code==='family-run')).toBe(true);
});
it('allows balanced meaningful modes and keeps short videos lightweight',()=>{
 expect(auditSecondaryDiversity(make([['wipe-down'],['unfold-down','reveal-center'],['slide-left','iris-reveal'],['unfold-right','stagger'],['rail-in','wipe-up']])).ok).toBe(true);
 expect(auditSecondaryDiversity(make([[],['rise','rise']])).ok).toBe(true);
 expect(auditSecondaryDiversity(make([[],['rise','reveal-center','rise']])).ok).toBe(true);
 expect(auditSecondaryDiversity(make([[],['rise','rise','reveal-center','rise','unfold-right']])).ok).toBe(true);
});
it('instant blocks never dilute animated-family limits and no input plan is mutated',()=>{
 const scenes=make([[],['rise','rise','rise','rise','wipe-left','scale','instant','instant','instant']]),before=JSON.stringify(scenes);
 const report=auditSecondaryDiversity(scenes);expect(report.body.animatedBlocks).toBe(6);expect(report.body.familyCounts.static).toBeUndefined();expect(report.ok).toBe(false);expect(JSON.stringify(scenes)).toBe(before);
});

it('does not count center/scale/iris or fade/wipe/pop aliases as different rendered recipes',()=>{
 expect(auditSecondaryDiversity(make([[],['scale','iris-reveal','reveal-center']])).ok).toBe(false);
 expect(auditSecondaryDiversity(make([[],['fade','wipe-left','pop-up']])).ok).toBe(false);
});
