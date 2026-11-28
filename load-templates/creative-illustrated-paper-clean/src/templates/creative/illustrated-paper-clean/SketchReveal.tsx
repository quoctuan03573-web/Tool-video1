import React,{useId,useMemo,useEffect,useRef,useState} from 'react';
import {useCurrentFrame,delayRender,continueRender,cancelRender} from 'remotion';
import {WritingHand} from './HandwrittenTitle';
import {phase} from './motion';
import {makeSketchStrokes,sketchPose,type SketchDirection,type SketchStroke} from './sweep';
import {IntrinsicMotionScope,useReportSketch} from './SketchContract';
import {readSketchHeight} from './intrinsicHeight';
export interface SketchRevealProps {
  children:React.ReactNode; width:number;height?:number|'auto';maxAutoHeight?:number;
  importance:'primary'|'secondary'; enabled?:boolean;
  direction?:SketchDirection;startFrame?:number;durationFrames?:number;
  brushWidth?:number;handScale?:number;bands?:number;strokes?:SketchStroke[];
}
/** Opt-in for a single principal visual. HTML tables, SVG charts and local images
 * can share the same mask. Displayed content never fades or changes values. */
export const SketchReveal:React.FC<SketchRevealProps>=({children,width,height:requestedHeight='auto',maxAutoHeight=1100,importance,enabled=false,direction='horizontal',startFrame=0,durationFrames=120,brushWidth:requestedBrush,handScale=0.8,bands=3,strokes})=>{
  const auto=requestedHeight==='auto'&&enabled&&importance==='primary';
  const content=useRef<HTMLDivElement>(null),[measured,setMeasured]=useState<number|null>(null);
  const [hold]=useState(()=>auto?delayRender('Measure complete sketch content'):null);
  useEffect(()=>{
    if(!auto)return;let disposed=false;const element=content.current;
    if(!element)return;
    const measure=()=>{if(disposed)return;try{const h=readSketchHeight(element,maxAutoHeight);if(h!==null)setMeasured(h);}catch(error){cancelRender(error instanceof Error?error:new Error(String(error)));}};
    void document.fonts.ready.then(async()=>{await Promise.all([...element.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));measure();});
    const observer=new ResizeObserver(()=>{if(document.fonts.status==='loaded')measure();});observer.observe(element);
    return ()=>{disposed=true;observer.disconnect();};
  },[auto,maxAutoHeight]);
  useEffect(()=>{if(hold!==null&&measured!==null)continueRender(hold);},[hold,measured]);
  useEffect(()=>()=>{if(hold!==null)continueRender(hold);},[hold]);
  const height=requestedHeight==='auto'?(measured??1):requestedHeight;
  const brushWidth=requestedBrush??Math.min(220,Math.max(80,height/3));
  const frame=useCurrentFrame();const id=`sketch-${useId().replace(/:/g,'')}`;
  useReportSketch({enabled,importance,direction,startFrame,durationFrames,bands,strokes});
  const paths=useMemo(()=>!enabled||importance!=='primary'?[]:makeSketchStrokes(width,height,brushWidth,direction,bands,strokes),[enabled,importance,width,height,brushWidth,direction,bands,strokes]);
  if(!Number.isFinite(durationFrames)||durationFrames<1)throw new Error('Sketch duration must be positive.');
  if(!enabled||importance!=='primary')return <div style={{width,height:requestedHeight==='auto'?'auto':height}}>{children}</div>;
  const p=phase(frame,startFrame,durationFrames);
  const pose=sketchPose(paths,p),tip=pose.tip;
  const exit=phase(frame,startFrame+durationFrames,12);
  return <div data-paper-sketch-viewport data-paper-sketch-ready={!auto||measured!==null?'true':'false'} style={{position:'relative',width,height,flexShrink:0}}>
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{display:'block',overflow:'hidden'}}>
      <defs>
        {paths.map((s,i)=>s.clip&&<clipPath key={i} id={`${id}-clip-${i}`}><rect {...s.clip}/></clipPath>)}
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height} style={{maskType:'luminance'}}>
        <rect width={width} height={height} fill="black"/>
        {paths.map((s,i)=><path key={i} d={s.points.map((point,j)=>`${j===0?'M':'L'}${point.x} ${point.y}`).join(' ')} clipPath={s.clip?`url(#${id}-clip-${i})`:undefined} fill="none" stroke="white" strokeWidth={s.brushWidth??brushWidth} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1-pose.reveals[i]} visibility={pose.reveals[i]>0?'visible':'hidden'}/>)}
      </mask></defs>
      <foreignObject x={0} y={0} width={width} height={height} mask={p>=1?undefined:`url(#${id})`}>
        <div ref={content} data-paper-sketch-content style={{width,height:auto?'auto':height,boxSizing:'border-box',opacity:1,display:'flow-root'}}><IntrinsicMotionScope>{children}</IntrinsicMotionScope></div>
      </foreignObject>
    </svg>
    {frame>=startFrame&&exit<1&&<div style={{position:'absolute',left:tip.x+exit*70,top:tip.y+exit*30,opacity:1-exit,pointerEvents:'none'}}><WritingHand scale={handScale*(pose.lifted?0.93:1)} rotation={(pose.lifted?-9:0)+Math.sin(frame*0.25)*2}/></div>}
  </div>;
};
