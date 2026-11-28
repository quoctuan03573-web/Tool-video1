import React from 'react';
import {PAPER_COLORS,PAPER_FONTS} from './tokens';
/** Geometric scope for native charts/diagrams; table elements are detected too. */
export const DataFigure:React.FC<{id:string;children:React.ReactNode;width?:number;height?:number}>=({id,children,width,height})=>{
 if(!id.trim())throw Error('DataFigure needs a stable descriptive id.');
 return <div data-paper-data-figure={id} style={{position:'relative',width:width??'100%',height,boxSizing:'border-box'}}>{children}</div>;
};
export interface SurveyTableProps {id:string;questions:string[];options:string[];answers:(number|null)[];width?:number;questionWidth?:number;fontSize?:number;illustrative:boolean}
/** Generic survey illustration, never a fake screenshot or generated results.
 * Zero-based answers come from the approved script; no choices are inferred. */
export const SurveyTable:React.FC<SurveyTableProps>=({id,questions,options,answers,width=936,questionWidth=376,fontSize=32,illustrative})=>{
 if(!questions.length||options.length<2||questions.length!==answers.length||answers.some(a=>a!==null&&(!Number.isInteger(a)||a<0||a>=options.length)))throw Error('SurveyTable requires supplied questions/options and one valid zero-based answer or null per row.');
 if(fontSize<32||width>936||width<600||questionWidth<240||(width-questionWidth)/options.length<96)throw Error('SurveyTable is too dense: widen/reflow/split columns; do not shrink text or marker geometry.');
 const cell:React.CSSProperties={padding:'16px 10px',borderBottom:'1px solid #CDD5CB',boxSizing:'border-box',fontSize,lineHeight:1.28,verticalAlign:'middle',overflowWrap:'break-word',whiteSpace:'pre-wrap',fontWeight:400};
 return <DataFigure id={id} width={width}><table aria-label="Bảng lựa chọn khảo sát" style={{width:'100%',tableLayout:'fixed',borderCollapse:'collapse',fontFamily:PAPER_FONTS.body,color:PAPER_COLORS.ink}}>
  <colgroup><col style={{width:questionWidth}}/>{options.map((_,i)=><col key={i} style={{width:(width-questionWidth)/options.length}}/>)}</colgroup>
  <thead><tr><th style={{...cell,textAlign:'left',background:'#EDF2EC',fontWeight:600}}>Câu hỏi</th>{options.map((label,i)=><th key={i} style={{...cell,textAlign:'center',background:'#EDF2EC',fontWeight:600}}>{label}</th>)}</tr></thead>
  <tbody>{questions.map((question,row)=><tr key={row} style={{background:row%2?'#FFFDF8':'#F6F8F4'}}><td style={{...cell,textAlign:'left'}}>{question}</td>{options.map((_,col)=><td key={col} style={{...cell,textAlign:'center'}}><div style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:32}}><span data-paper-round-mark style={{display:'block',width:28,height:28,minWidth:28,flex:'0 0 28px',boxSizing:'border-box',border:`2px solid ${answers[row]===col?PAPER_COLORS.ink:'#9CA99B'}`,borderRadius:'50%',position:'relative'}}>{answers[row]===col&&<span style={{position:'absolute',width:12,height:12,left:6,top:6,borderRadius:'50%',background:PAPER_COLORS.ink}}/>}</span></div></td>)}</tr>)}</tbody>
 </table>{illustrative&&<div style={{fontSize:32,lineHeight:1.3,marginTop:16}}>Minh họa cách chọn đáp án — không phải dữ liệu khảo sát thực tế.</div>}</DataFigure>;
};

