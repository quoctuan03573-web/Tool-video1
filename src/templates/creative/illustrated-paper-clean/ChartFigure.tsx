import React from 'react';
import {DataFigure} from './SurveyTable';
import {PAPER_COLORS,PAPER_FONTS} from './tokens';
/** Legend is allocated in normal flow above the plot, never painted over data. */
export const ChartFigure:React.FC<{id:string;children:React.ReactNode;legend:{id:string;label:string;color:string}[];width?:number}>=({id,children,legend,width=936})=>{
 if(!legend.length||legend.some(x=>!x.id.trim()||!x.label.trim()||!x.color.trim())||new Set(legend.map(x=>x.id)).size!==legend.length)throw Error('ChartFigure requires supplied, uniquely identified legend labels and colors.');
 return <DataFigure id={id} width={width}><div style={{padding:24,border:'2px solid #BCC8BC',borderRadius:16,boxSizing:'border-box',background:PAPER_COLORS.paper}}>
  <div data-paper-chart-legend style={{display:'flex',flexDirection:'column',gap:16,marginBottom:24}}>{legend.map(item=><div key={item.id} data-paper-label={item.id} style={{display:'flex',alignItems:'flex-start',gap:12,fontFamily:PAPER_FONTS.body,fontSize:32,lineHeight:1.35,color:PAPER_COLORS.ink}}><span aria-hidden style={{width:24,height:4,marginTop:20,background:item.color,flexShrink:0}}/><span style={{minWidth:0,overflowWrap:'break-word'}}>{item.label}</span></div>)}</div>
  <div data-paper-chart-plot>{children}</div>
 </div></DataFigure>;
};
