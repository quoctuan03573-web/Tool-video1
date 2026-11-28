import {ContinuousCaptions} from '../../../motion/ContinuousCaptions';
import React from 'react';
import {useCurrentFrame,useVideoConfig} from 'remotion';
import {PersistentCanvas} from '../../../motion/PersistentCanvas';
import {CHART_STYLE as S} from './design';import {chartPaperStyle} from './paper';import {ChartSubtitles} from './ChartSubtitles';
export const ChartContinuousCanvas:React.FC<any>=({plan,sceneId,subtitles=[],showSubtitles=!sceneId,customVisuals={}})=>{
 const time=useCurrentFrame()/useVideoConfig().fps+(sceneId?plan.scenes.find((s:any)=>s.id===sceneId).start:0);
 const render=(o:any,t:number)=>{
  if(customVisuals[o.renderer])return React.createElement(customVisuals[o.renderer],{object:o,state:o.state,time:t,plan});
  const state=o.state;
  if(o.renderer==='persistent-series'){const items=o.data.series,table=state.table??0,max=o.data.axisMax;return <svg viewBox="0 0 900 850" width="100%" height="100%" data-chart-grammar="construct-compare-table-update">
   <g data-part-id={o.id+'.axes'} opacity={(state.axis??1)*(1-table*.85)} stroke={S.ink} strokeWidth="3"><path d="M90 70 V680 H860" fill="none" pathLength="1" strokeDasharray="1" strokeDashoffset={1-(state.axis??1)}/>{[0,25,50,75,100].filter(v=>v<=max).map(v=><g key={v}><path d={`M82 ${680-v/max*540} H860`} stroke="#D8CFB9" strokeWidth="1"/><text x="65" y={688-v/max*540} textAnchor="end" stroke="none" fill={S.ink} fontSize="25">{v}%</text></g>)}</g>
   {items.map((item:any,i:number)=>{const p=state['series'+i]??0,h=item.value/max*540*p,x=160+i*245,y=680-h,rowY=240+i*140;return <g key={item.id} data-part-id={item.id} data-value={item.value}>
    <rect x={x+(145-x)*table} y={y+(rowY-y)*table} width={130+(610-130)*table} height={Math.max(1,h+(90-h)*table)} rx={7+table*7} fill={S.colors[i%S.colors.length]} fillOpacity={1-.85*table} stroke={S.colors[i%S.colors.length]} strokeWidth="3"/>
    <text data-part-id={item.id+'.label'} x={x+65+(250-x-65)*table} y={730+(rowY+56-730)*table} textAnchor="middle" fontFamily="Segoe UI" fontSize="34" fill={S.ink}>{item.label}</text>
    <text data-part-id={item.id+'.value'} x={x+65+(650-x-65)*table} y={y-18+(rowY+56-y+18)*table} textAnchor="middle" fontFamily="Times New Roman" fontWeight="700" fontSize="44" opacity={p>.95?1:0} fill={S.ink}>{item.value}%</text>
   </g>})}
   <g opacity={state.compare??0} data-part-id={o.id+'.comparison'}><path d="M230 450 V360 H475 V358" fill="none" stroke={S.colors[1]} strokeWidth="5"/><text x="350" y="330" textAnchor="middle" fontSize="32" fill={S.ink}>{o.data.comparisonLabel}</text></g>
   <text x="450" y="810" textAnchor="middle" fontFamily="Segoe UI" fontSize="27" fill={S.ink}>Thang đo cố định: 0–{max}% · Dữ liệu minh họa</text>
  </svg>;}
  if(o.renderer==='data-annotation')return <svg width="100%" height="100%" viewBox="0 0 900 150"><path d="M45 70 H850" stroke={S.colors[0]} strokeWidth="4" pathLength="1" strokeDasharray="1" strokeDashoffset={1-state.reveal}/><text x="450" y="45" textAnchor="middle" fontFamily="Segoe UI" fontSize="29" fill={S.ink}>{o.data.text}</text></svg>;
  throw Error('Unsupported Chart continuous renderer '+o.renderer);
 };
 return <PersistentCanvas plan={plan} sceneId={sceneId} renderObject={render} background={<div style={{position:'absolute',inset:0,...chartPaperStyle}}/>} font='"Times New Roman", serif' ink={S.ink} accent={S.colors[0]} subtitle={showSubtitles?<div  style={{position:'absolute',left:0,top:0,width:1080,height:1920}}><ContinuousCaptions groups={subtitles} time={time} ink={S.ink} accent="#17665D"/></div>:null}/>;
};
