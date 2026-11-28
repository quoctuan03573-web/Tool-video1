import {ContinuousCaptions} from '../../../motion/ContinuousCaptions';
import React from 'react';
import {PersistentCanvas} from '../../../motion/PersistentCanvas';
import {SyntheticPaperBackdrop} from './paper';
import {SyntheticSubtitles} from './SyntheticSubtitles';
import {SYNTHETIC_STYLE as S,SYNTHETIC_PAPER_COLORS as C} from './design';
export const SyntheticContinuousCanvas:React.FC<any>=({plan,sceneId,subtitles=[],showSubtitles=!sceneId,customVisuals={}})=>{
 const render=(o:any,time:number)=>{
  const s=o.state,points=o.data?.items??[],color=o.data?.color??C.teal;
  if(customVisuals[o.renderer])return React.createElement(customVisuals[o.renderer],{object:o,state:s,time,plan});
  if(o.renderer==='observation-cluster')return <svg width="100%" height="100%" viewBox="0 0 900 650" data-illustration-grammar="construct-filter-reorganize">
   {points.map((item:any,i:number)=>{const grid={x:70+(i%3)*260,y:40+Math.floor(i/3)*190},row={x:60,y:30+i*65};const morph=s.morph??0,spread=s.spread??0;const x=grid.x+(row.x-grid.x)*morph+(item.review?spread*120:0),y=grid.y+(row.y-grid.y)*morph;const p=Math.max(0,Math.min(1,(s.reveal-i*.065)*3));return <g key={item.id} data-part-id={item.id} transform={`translate(${x},${y})`} opacity={p}>
    <path d={`M0,0 H${170+470*morph} V${140-91*morph} H0 Z`} fill={item.review&&spread>.05?'#F2D7C5':'#FBF7EC'} stroke={C.ink} strokeWidth="3" pathLength="1" strokeDasharray="1" strokeDashoffset={1-p}/>
    {[0,1,2].map(line=><path key={line} d={`M20,${30+line*35*(1-morph)} H${130+420*morph}`} stroke={line===0?color:C.ink} strokeWidth={line===0?5:3} opacity={1-line*morph*.4}/>) }
    <circle cx={145+450*morph} cy="25" r="9" fill={item.review&&spread>.05?C.accent:color}/>
   </g>})}
  </svg>;
  if(o.renderer==='inspection-lens')return <svg viewBox="0 0 300 300" width="100%" height="100%" data-illustration-grammar="inspection"><circle cx="120" cy="116" r="82" fill="#F3D99B" fillOpacity=".27" stroke={color} strokeWidth="12" pathLength="1" strokeDasharray="1" strokeDashoffset={1-s.reveal}/><path d="M177 180 L260 267" stroke={C.ink} strokeWidth="24" strokeLinecap="round"/><path d="M70 116 L106 151 L171 78" fill="none" stroke={color} strokeWidth="9" pathLength="1" strokeDasharray="1" strokeDashoffset={1-(s.check??0)}/></svg>;
  if(o.renderer==='quality-path')return <svg viewBox="0 0 900 200" width="100%" height="100%" data-illustration-grammar="causal-route"><path d="M50 100 C230 0 350 180 480 100 S720 15 850 100" fill="none" stroke={color} strokeWidth="7" pathLength="1" strokeDasharray="1" strokeDashoffset={1-s.reveal}/>{[0,1,2].map(i=><g key={i} transform={`translate(${70+i*350},100)`}><circle r={22} fill={C.paper} stroke={color} strokeWidth="4"/><text y="55" textAnchor="middle" fontFamily="Segoe UI" fontSize="25" fill={C.ink}>{o.data.labels[i]}</text></g>)}</svg>;
  throw Error('Unsupported Synthetic continuous renderer '+o.renderer);
 };
 return <PersistentCanvas plan={plan} sceneId={sceneId} renderObject={render} background={<SyntheticPaperBackdrop/>} font='"Times New Roman", serif' ink={C.ink} accent={C.accent} subtitle={showSubtitles?<SyntheticContinuousCaptions groups={subtitles} plan={plan} sceneId={sceneId}/>:null}/>;
};
import {useCurrentFrame,useVideoConfig} from 'remotion';
const SyntheticContinuousCaptions:React.FC<any>=({groups,plan,sceneId})=>{const time=useCurrentFrame()/useVideoConfig().fps+(sceneId?plan.scenes.find((s:any)=>s.id===sceneId).start:0);return <div  style={{position:'absolute',left:0,top:0,width:1080,height:1920}}><ContinuousCaptions groups={groups} time={time} ink={C.ink} accent={C.teal}/></div>;};
