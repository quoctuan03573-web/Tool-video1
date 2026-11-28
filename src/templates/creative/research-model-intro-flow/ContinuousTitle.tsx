import React from 'react';
import {contentHandoff,titleMotion,smooth} from '../../../motion/continuous-quality.mjs';
import {titleRuns} from '../../../typography/title-quality.mjs';
import {useTitleLayout} from '../../../typography/useTitleLayout';
import {RMIF_PALETTE as P,RMIF_FONTS as F} from './theme';
import type {WorkspacePhaseCue} from './continuousCanvas';

const TitleLayer:React.FC<{phase:WorkspacePhaseCue;local:number;carry?:boolean;progress:number}>=({phase,local,carry=false,progress})=>{
 const kind=phase.titleKind??'section';
 const layout=useTitleLayout(phase.title,F.heading,kind==='main'?48:44,936,phase.titleEmphasis,phase.titleProtectedGroups);
 if(!layout)return null;
 return <div data-title-layer-id={`title-text-${phase.id}`} data-title-carry={carry?'true':undefined} data-title-quality="semantic-v1" data-title-text={layout.text} data-title-layout={JSON.stringify(layout)} data-title-font='Times New Roman' style={{position:carry?'absolute':'relative',left:0,top:carry?26:undefined,width:936,height:124,paddingTop:8,fontSize:layout.fontSize,lineHeight:1.16,fontWeight:700,color:P.ink,opacity:carry?1-smooth(local/.6):1,transform:carry?`translateY(${-26*progress}px) scale(${1-(1-16/layout.fontSize)*progress})`:undefined,transformOrigin:'left top',pointerEvents:carry?'none':undefined}}>
  {layout.lines.map((line,li)=><div data-title-line={li} data-title-line-start={line.start} data-title-line-end={line.end} key={li} style={{height:layout.fontSize*1.16,whiteSpace:'pre',overflow:'visible'}}>{titleRuns(line,layout.emphasis).map((run,i)=>{
   const {start,end,emphasis}=run;
   const m=titleMotion(kind,local,li*3+i*.25);
   return <span key={i} data-title-run-start={start} data-title-run-end={end} data-emphasis-reason={emphasis?.reason} style={{display:'inline-block',color:emphasis?.color??(emphasis?P.teal:P.ink),opacity:carry?1:m.reveal,transform:carry?undefined:`translateY(${m.translateY}px)`,clipPath:carry?undefined:`inset(${(1-m.reveal)*100}% 0 0 0)`}}>{run.text}</span>;
  })}</div>)}
  <div data-qa-id={carry?undefined:`title-accent-${phase.id}`} data-qa-role="decoration" data-motion-intent="underline-reveal" style={{position:'absolute',left:0,top:layout.lines.length*layout.fontSize*1.16+12,height:4,width:kind==='summary'?480:kind==='hypothesis'?190:310,background:kind==='summary'?P.honey:P.teal,transform:`scaleX(${carry?1:titleMotion(kind,local).underline})`,transformOrigin:'left'}}/>
  {carry&&phase.subtitle&&<div style={{position:'absolute',left:0,top:133,width:936,fontFamily:F.body,fontSize:23,lineHeight:1.25,fontWeight:500,color:P.muted}}>{phase.subtitle}</div>}
 </div>;
};

/** Frozen semantic lines precede all reveal animation; no position-based color. */
export const ContinuousTitle:React.FC<{phases:WorkspacePhaseCue[];time:number}>=({phases,time})=>{
 const state=contentHandoff(phases,time,.72),phase=state.current;
 if(!phase)return null;
 return <div data-qa-id="workspace-headline" data-qa-role="title" data-title-kind={phase.titleKind??'section'} data-title-phase={phase.id} style={{position:'absolute',left:72,top:132,width:936,height:218,zIndex:10,fontFamily:F.heading,color:P.ink}}>
  <div data-qa-id="title-context" data-qa-role="label" data-qa-container="workspace-headline" style={{height:26,fontFamily:F.body,fontSize:16,color:P.muted,letterSpacing:.5,overflow:'hidden'}}>{state.index>0&&<div style={{opacity:state.previous?smooth((state.localTime-.28)/.42):1}}>Trước đó: {phases[state.index-1].tag}</div>}</div>
  {state.previous&&<TitleLayer key={'carry-'+state.previous.id} phase={state.previous} local={state.localTime} carry progress={state.progress}/>}
  <TitleLayer key={phase.id} phase={phase} local={state.localTime-(state.previous?.18:0)} progress={state.progress}/>
  {phase.subtitle&&<div style={{marginTop:9,fontFamily:F.body,fontSize:23,lineHeight:1.25,color:P.muted,opacity:Math.min(1,Math.max(0,(state.localTime-.24)/.4))}}>{phase.subtitle}</div>}
 </div>;
};

export const ContinuousSummary:React.FC<{cues:Array<{id:string;start:number;end?:number;text:string}>;time:number}>=({cues,time})=>{
 const {current,previous,progress,localTime}=contentHandoff(cues,time,.48);
 if(!current)return null;
 const initial=Math.min(1,Math.max(0,(time-cues[0].start)/.65));
 const retirement=current.end!==undefined?1-Math.min(1,Math.max(0,(time-current.end)/.4)):1;
 const arrival=previous?.end!==undefined&&previous.end<current.start-.4?progress:initial;
 return <div data-qa-id="workspace-ticker" data-qa-role="label" data-content-id={current.id} style={{position:'absolute',left:72,top:1384,width:936,height:56,borderRadius:14,border:`1.5px solid ${P.honey}`,background:P.surfaceElevated,overflow:'hidden',zIndex:25,opacity:retirement*arrival,clipPath:`inset(0 ${(1-initial)*100}% 0 0 round 14px)`}}>
  <div style={{position:'absolute',left:18,top:20,width:14,height:14,borderRadius:20,background:P.honey,transform:`scale(${initial})`}}/>
  {previous&&<div style={{position:'absolute',left:44,top:14,fontSize:19,fontFamily:F.body,fontWeight:700,color:P.teal,opacity:1-progress,transform:`translateY(${-10*progress}px)`}}>{previous.text}</div>}
  <div style={{position:'absolute',left:44,right:14,top:14,fontSize:19,fontFamily:F.body,fontWeight:700,color:P.teal,opacity:previous?progress:initial,transform:`translateY(${previous?(1-progress)*10:0}px)`}}>{current.text}</div>
  <div style={{position:'absolute',bottom:5,left:44,width:Math.min(180,current.text.length*5),height:2,background:P.honey,transform:`scaleX(${Math.min(1,Math.max(0,(localTime-.3)/.55))})`,transformOrigin:'left'}}/>
 </div>;
};
