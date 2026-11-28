import type {SceneBrief,PageTransition} from './motion';
import {isPaperOverlay,paperRelations,transitionFamily} from './transitionMotion';
import {secondaryFamily,assertSecondaryDiversity} from './secondary-diversity.mjs';
export const REVEAL_MODES=['instant','fade','rise','slide-up','slide-down','slide-left','slide-right','wipe-left','wipe-right','wipe-up','wipe-down','scale','corner-reveal','line-reveal','stagger','reveal-center','reveal-diagonal','iris-reveal','pop-up','unfold-down','unfold-right','bracket-in','rail-in','cascade','alternating-in','label-first'] as const;
export type RevealMode=typeof REVEAL_MODES[number];
export type SecondaryRole='note'|'label'|'quote'|'list'|'cta'|'explanation';
export interface SecondaryPlan {id:string;role:SecondaryRole;mode:RevealMode;startFrame:number;durationFrames:number;reason:string;itemCount?:number}
export type ActualSecondary=Omit<SecondaryPlan,'reason'>;
const family=secondaryFamily;
export function validateChoreography(briefs:SceneBrief[],scenes:{transition?:PageTransition;transitionFrames?:number}[]){
  const secondary:SecondaryPlan[]=[];
  briefs.forEach((b,i)=>{
    if((scenes[i].transition??'fade')!==b.transition)throw Error(`${b.id}: actual transition differs from its plan.`);
    if(b.transitionFrames!==undefined&&(!Number.isInteger(b.transitionFrames)||b.transitionFrames<1||b.transitionFrames>Math.floor(b.durationFrames/3)||(scenes[i].transitionFrames??18)!==b.transitionFrames))throw Error(`${b.id}: actual transition duration differs from its plan.`);
    if(i&&isPaperOverlay(b.transition)&&!paperRelations(b.transition).includes(b.relation))throw Error(`${b.id}: this paper turn/roll/peel does not match the idea relation; use slide/wipe for ordinary steps.`);
    if(!Array.isArray(b.secondaryPlan))throw Error(`${b.id}: declare secondaryPlan for supporting content; title and main sketch do not replace secondary entrances.`);
    if(!b.secondaryPlan.length&&!b.secondaryOmissionReason?.trim())throw Error(`${b.id}: empty secondaryPlan needs secondaryOmissionReason; do not omit existing notes/list/quotes.`);
    const ids=new Set<string>();
    for(const p of b.secondaryPlan){
      if(!p.id?.trim()||ids.has(p.id)||!['note','label','quote','list','cta','explanation'].includes(p.role)||!REVEAL_MODES.includes(p.mode)||!p.reason?.trim()||!Number.isInteger(p.startFrame)||!Number.isInteger(p.durationFrames)||p.startFrame<0||p.durationFrames<(p.mode==='instant'?1:12)||p.startFrame+p.durationFrames>b.durationFrames)throw Error(`${b.id}: invalid or duplicate secondary reveal plan.`);
      if(['stagger','cascade','alternating-in','label-first'].includes(p.mode)&&(!Number.isInteger(p.itemCount)||p.itemCount!<2||p.mode==='label-first'&&p.itemCount!==2))throw Error(`${b.id}: stagger requires at least two separate items.`);
      if(p.mode==='label-first'&&p.durationFrames<36||['cascade','alternating-in'].includes(p.mode)&&p.durationFrames<36)throw Error(`${b.id}: multi-beat supporting entrances need at least36 frames.`);
      ids.add(p.id);secondary.push(p);
    }
  });
  const boundaries=briefs.slice(1);
  if(boundaries.length>=3){
    if(new Set(boundaries.map(b=>transitionFamily(b.transition))).size<2)throw Error('Use at least two transition families across the actual scene boundaries; changing page-left to page-right alone is not diversity.');
    if(boundaries.filter(b=>isPaperOverlay(b.transition)).length>Math.ceil(boundaries.length/2))throw Error('Page turns dominate the video: page turns, rolls and peels combined may cover at most half the boundaries rounded up.');
  }
  for(let i=2;i<boundaries.length;i++)if(boundaries.slice(i-2,i+1).every(b=>isPaperOverlay(b.transition)))throw Error('Do not use three consecutive paper turns/rolls/peels.');
  if(secondary.length>=3&&new Set(secondary.filter(p=>p.mode!=='instant').map(p=>family(p.mode))).size<2)throw Error('Supporting content needs at least two animated reveal families across the video; fade/wipe aliases and slide directions alone count as one family.');
  assertSecondaryDiversity(briefs);
}
export function assertSecondaryContract(brief:SceneBrief,actual:ActualSecondary[],frame:number){
  const plan=brief.secondaryPlan??[],seen=new Set<string>();
  for(const a of actual){
    if(!a.id?.trim())throw Error(`${brief.id}: unregistered IdeaReveal; add revealId/role and a matching secondaryPlan. An omission reason cannot hide actual supporting entrances.`);
    if(seen.has(a.id))throw Error(`${brief.id}: duplicate actual secondary reveal ${a.id}.`);
    seen.add(a.id);
    const p=plan.find(p=>p.id===a.id);
    if(!p||p.role!==a.role||p.mode!==a.mode||p.startFrame!==a.startFrame||p.durationFrames!==a.durationFrames||(['stagger','cascade','alternating-in','label-first'].includes(p.mode)&&p.itemCount!==a.itemCount))throw Error(`${brief.id}: actual secondary reveal ${a.id} differs from its plan.`);
  }
  for(const p of plan)if(frame>=p.startFrame&&!seen.has(p.id))throw Error(`${brief.id}: planned secondary reveal ${p.id} is missing from rendered content.`);
}
/** Opaque, deterministic entrances; translation settles exactly at the end. */
export function secondaryPose(mode:RevealMode,p:number):{transform?:string;clipPath?:string;transformOrigin?:string}{
  if(!REVEAL_MODES.includes(mode))throw Error('Unknown secondary reveal mode');
  const q=(1-Math.max(0,Math.min(1,p)))**2; // gentle ease-out; no opacity fading
  if(mode==='rise'||mode==='slide-up')return {transform:`translateY(${40*q}px)`,clipPath:`inset(${100*q}% 0 0 0)`};
  if(mode==='slide-down')return {transform:`translateY(${-40*q}px)`,clipPath:`inset(0 0 ${100*q}% 0)`};
  if(mode==='slide-left')return {transform:`translateX(${48*q}px)`,clipPath:`inset(0 0 0 ${100*q}%)`};
  if(mode==='slide-right')return {transform:`translateX(${-48*q}px)`,clipPath:`inset(0 ${100*q}% 0 0)`};
  if(mode==='scale')return {transform:`scale(${1-0.08*q})`,clipPath:`inset(${50*q}% ${50*q}%)`};
  if(mode==='fade'||mode==='wipe-left')return {clipPath:`inset(0 ${100*q}% 0 0)`};
  if(mode==='wipe-right')return {clipPath:`inset(0 0 0 ${100*q}%)`};
  if(mode==='wipe-up'||mode==='line-reveal')return {clipPath:`inset(${100*q}% 0 0 0)`};
  if(mode==='wipe-down')return {clipPath:`inset(0 0 ${100*q}% 0)`};
  if(mode==='corner-reveal')return {clipPath:`inset(0 ${100*q}% ${100*q}% 0)`};
  if(mode==='reveal-center')return {clipPath:`inset(0 ${50*q}% 0 ${50*q}%)`};
  if(mode==='reveal-diagonal')return {clipPath:`polygon(0 0,${200*(1-q)}% 0,0 ${200*(1-q)}%)`};
  if(mode==='iris-reveal')return {clipPath:`circle(${71*(1-q)}% at 50% 50%)`};
  if(mode==='pop-up')return {transform:q?`translateY(${24*q}px) scale(${1-.12*q})`:undefined,transformOrigin:'center bottom',clipPath:`inset(${50*q}% ${50*q}%)`};
  if(mode==='unfold-down')return {transform:q?`perspective(1000px) rotateX(${-55*q}deg)`:undefined,transformOrigin:'center top',clipPath:`inset(0 0 ${100*q}% 0)`};
  if(mode==='unfold-right')return {transform:q?`perspective(1000px) rotateY(${55*q}deg)`:undefined,transformOrigin:'left center',clipPath:`inset(0 ${100*q}% 0 0)`};
  return {};
}

/** Readable entrances: complete text, integer travel, entrance-only opacity.
 * Trace/edge decoration is separate from glyphs; completion is fully opaque. */
export function readableSecondaryPose(mode:RevealMode,p:number):{transform?:string;clipPath?:string;opacity?:number}{
 secondaryPose(mode,p);
 const t=Math.max(0,Math.min(1,p));
 if(t>=1||mode==='instant')return {};
 if(['cascade','alternating-in','label-first'].includes(mode))return {opacity:1};
 const q=(1-t)**2, a=Math.min(1,t/.55),opacity=a*a*(3-2*a);
 let x=0,y=0;
 if(['slide-left','fade','wipe-left'].includes(mode))x=64;
 else if(['slide-right','wipe-right'].includes(mode))x=-64;
 else if(['reveal-diagonal','corner-reveal'].includes(mode)){x=56;y=48;}
 else if(mode==='slide-down'||mode==='wipe-down')y=-72;
 else if(mode==='rail-in')x=40;
 else if(mode==='unfold-right')x=-64;
 else if(mode==='unfold-down')y=64;
 else if(['rise','slide-up','pop-up','wipe-up','stagger'].includes(mode))y=72;
 return {transform:`translate(${Math.round(x*q)}px,${Math.round(y*q)}px)`,opacity};
}

export const GROUP_REVEALS=['stagger','cascade','alternating-in','label-first'] as const;
export function secondaryItemWindow(mode:RevealMode,index:number,count:number,duration:number){
 if(count<2||index<0||index>=count||mode==='label-first'&&count!==2)throw Error('Grouped entrance needs real children; label-first needs exactly label + explanation.');
 const gap=mode==='label-first'?duration*.38:duration/(count+1);
 return {offset:index*gap,duration:mode==='label-first'?(index?duration-gap:duration*.46):2*gap};
}
export function readableItemPose(mode:RevealMode,p:number,index:number){
 return readableSecondaryPose(mode==='cascade'?'slide-right':mode==='alternating-in'?(index%2?'slide-left':'slide-right'):mode==='label-first'?(index?'rise':'reveal-center'):'rise',p);
}
