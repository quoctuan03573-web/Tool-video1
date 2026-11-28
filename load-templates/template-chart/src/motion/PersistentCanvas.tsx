import React,{useMemo} from 'react';
import {useCurrentFrame,useVideoConfig} from 'remotion';
import {compilePersistentWorkspace,evaluatePersistentWorkspace,contentHandoff,titleMotion} from './continuous-quality.mjs';
import {SemanticTitleText} from '../typography/SemanticTitleText';
export interface PersistentCanvasProps {plan:any;sceneId?:string;renderObject:(o:any,time:number)=>React.ReactNode;background:React.ReactNode;font:string;ink:string;accent:string;subtitle?:React.ReactNode}
/** One stable React tree with absolute-time state; no logical-scene remount. */
export const PersistentCanvas:React.FC<PersistentCanvasProps>=({plan,sceneId,renderObject,background,font,ink,accent,subtitle})=>{
 const {fps}=useVideoConfig(),frame=useCurrentFrame();
 const clip=sceneId?plan.scenes.find((s:any)=>s.id===sceneId):null;if(sceneId&&!clip)throw Error('Unknown technical clip');
 const time=frame/fps+(clip?.start??0),compiled=useMemo(()=>compilePersistentWorkspace(plan),[plan]);
 const objects=evaluatePersistentWorkspace(compiled,time),title=contentHandoff(compiled.phases,time,.7);
 const current=title.current as any,previous=title.previous as any;
 return <div data-qa-id="continuous-canvas" data-qa-role="background" data-orchestration="continuous-canvas" style={{position:'absolute',inset:0,overflow:'hidden',color:ink,fontFamily:font}}>
  {background}
  <div data-qa-id="continuous-title" data-qa-role="title" data-title-phase={current?.id} style={{position:'absolute',left:80,top:108,width:920,height:230,zIndex:5,color:ink}}>
   {previous&&<div data-title-carry="true" style={{position:'absolute',width:920,opacity:1-title.progress,transform:`translateY(${-48*title.progress}px) scale(${1-.64*title.progress})`,transformOrigin:'left top'}}><SemanticTitleText text={previous.title} fontFamily={font} fontSize={48} width={920}/></div>}
   {current&&<div data-primary-role="title" style={{transform:`translateY(${titleMotion('section',title.localTime).translateY}px)`,clipPath:`inset(${(1-titleMotion('section',title.localTime).reveal)*100}% 0 0 0)`}}><SemanticTitleText text={current.title} fontFamily={font} fontSize={48} width={920} emphasis={current.emphasis}/><div style={{marginTop:12,width:260,height:4,background:accent,transform:`scaleX(${titleMotion('section',title.localTime).underline})`,transformOrigin:'left'}}/></div>}
  </div>
  {objects.map(o=><div key={o.id} data-persistent-id={o.id} data-qa-id={o.id} data-qa-role={o.role==='primary'?'object':'label'} data-primary-motion={o.role==='primary'?'true':undefined} data-object-references={JSON.stringify(o.references??[])} style={{position:'absolute',left:o.state.x,top:o.state.y,width:o.state.width,height:o.state.height,opacity:o.state.opacity,transform:`rotate(${o.state.rotation}deg) scale(${o.state.scale})`,transformOrigin:'center',zIndex:o.z??2}}>{renderObject(o,time)}</div>)}
  {subtitle}
 </div>;
};
