import React from 'react';
import {useTitleLayout} from './useTitleLayout';
import {titleRuns} from './title-quality.mjs';
import type {TitleEmphasis} from './title-quality.mjs';
/** Style-neutral reusable title. Consumers own colors, font, placement and animation. */
export const SemanticTitleText:React.FC<{text:string;fontFamily:string;fontSize:number;width:number;emphasis?:TitleEmphasis[];protectedGroups?:string[]}>=props=><MeasuredTitle key={JSON.stringify(props)} {...props}/>;
const MeasuredTitle:React.FC<React.ComponentProps<typeof SemanticTitleText>>=({text,fontFamily,fontSize,width,emphasis,protectedGroups})=>{
 const layout=useTitleLayout(text,fontFamily,fontSize,width,emphasis,protectedGroups);if(!layout)return null;
 return <div data-title-quality="semantic-v1" data-title-text={layout.text} data-title-layout={JSON.stringify(layout)} data-title-font={fontFamily.split(',')[0].split('"').join('')} style={{fontFamily,fontSize:layout.fontSize,lineHeight:1.16,fontWeight:700,width,height:layout.height}}>{layout.lines.map((line,i)=><div key={i} data-title-line={i} data-title-line-start={line.start} data-title-line-end={line.end} style={{whiteSpace:'pre',height:layout.fontSize*1.16}}>{titleRuns(line,layout.emphasis).map((run,j)=><span key={j} data-title-run-start={run.start} data-title-run-end={run.end} style={{color:run.emphasis?.color}}>{run.text}</span>)}</div>)}</div>;
};
