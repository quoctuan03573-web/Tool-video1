import React from 'react';
import {useCurrentFrame} from 'remotion';
import {phase} from './motion';
import {IntrinsicIdeaReveal as IdeaReveal, IdeaSwap, InkEmphasis} from './IdeaMotion';
import {InkPath} from './Paper';
import {PAPER_COLORS, PAPER_FONTS} from './tokens';
import {layoutModelLabels} from './modelLabels';

export interface ModelNode {id: string; label: string; x: number; y: number; startFrame?: number}
export interface ModelLink {from: string; to: string; label?: string; startFrame: number; durationFrames?: number; emphasizeAt?: number; labelX?:number; labelY?:number; labelWidth?:number; labelFontSize?:number}
export const ResearchModel: React.FC<{nodes: ModelNode[]; links: ModelLink[]; width?: number; height?: number}> = ({nodes, links, width = 900, height = 650}) => {
  const frame = useCurrentFrame();
  const labels=layoutModelLabels(nodes,links,width,height);
  return <div style={{position: 'relative', width, height}}><svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{position: 'absolute', inset: 0}}>
    {links.map((link, i) => {
      const a = nodes.find((node) => node.id === link.from); const b = nodes.find((node) => node.id === link.to);
      if (!a || !b) throw new Error('Model link references an unknown node.');
      const dx = b.x - a.x, dy = b.y - a.y, distance = Math.hypot(dx,dy);
      if (distance <= 180) throw new Error('Model nodes are too close to connect clearly.');
      const ux = dx/distance, uy = dy/distance;
      const sx = a.x + ux*100, sy = a.y + uy*100, ex = b.x - ux*100, ey = b.y - uy*100;
      const color = link.emphasizeAt !== undefined && frame >= link.emphasizeAt ? PAPER_COLORS.accent : PAPER_COLORS.ink;
      const reveal = phase(frame,link.startFrame,link.durationFrames ?? 28);
      return <g key={i}><InkPath d={`M${sx} ${sy} L${ex} ${ey}`} startFrame={link.startFrame} durationFrames={link.durationFrames ?? 28} color={color}/><path d={`M${ex-ux*16-uy*8} ${ey-uy*16+ux*8} L${ex} ${ey} L${ex-ux*16+uy*8} ${ey-uy*16-ux*8}`} fill="none" stroke={color} strokeWidth={4} opacity={reveal >= 1 ? 1 : 0}/></g>;
    })}
    {links.map((link,i)=>{const label=labels[i];if(!label)return null;const color=link.emphasizeAt!==undefined&&frame>=link.emphasizeAt?PAPER_COLORS.accent:PAPER_COLORS.ink;
      return <g key={`label-${i}`} visibility={frame>=link.startFrame?'visible':'hidden'}>
        <rect x={label.x} y={label.y} width={label.width} height={label.height} rx={8} fill={PAPER_COLORS.paper}/>
        <text textAnchor="middle" fontFamily={PAPER_FONTS.body} fontSize={label.fontSize} fill={color}>{label.lines.map((line,j)=><tspan key={j} x={label.x+label.width/2} y={label.y+6+label.fontSize+j*label.fontSize*1.25}>{line}</tspan>)}</text>
      </g>;
    })}
  </svg>{nodes.map((node) => <IdeaReveal key={node.id} startFrame={node.startFrame ?? 0} mode="scale" style={{position: 'absolute', left: node.x-100, top: node.y-74, width: 200, height: 148}}><div style={{width: '100%', height: '100%', border: `3px solid ${PAPER_COLORS.ink}`, borderRadius: '48%', background: PAPER_COLORS.paper, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 12, boxSizing:'border-box', fontSize: 36, fontWeight: 600}}>{node.label}</div></IdeaReveal>)}</div>;
};

export interface TableFocus {row: number; col: number; atFrame: number; endFrame?: number; kind?: 'highlight' | 'circle'; reason?:string}
export const ResultTable: React.FC<{headers: string[]; rows: (string | number)[][]; focus?: TableFocus[]; startFrame?: number; rowGapFrames?: number; fontSize?: number; illustrative?: boolean}> = ({headers, rows, focus = [], startFrame = 0, rowGapFrames = 14, fontSize = 38, illustrative = false}) => {
  const frame = useCurrentFrame();
  if (rows.some((row) => row.length !== headers.length)) throw new Error('Table row/column count mismatch.');
  return <div style={{fontFamily: PAPER_FONTS.body}}><table style={{width:'100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize, textAlign: 'left'}}><thead><tr>{headers.map((header,i) => <th key={i} style={{padding: '22px 18px', borderBottom: `3px solid ${PAPER_COLORS.ink}`, background: '#EDF0E8'}}>{header}</th>)}</tr></thead><tbody>{rows.map((row,r) => <tr key={r} style={{visibility: frame >= startFrame+r*rowGapFrames ? 'visible' : 'hidden'}}>{row.map((value,c) => {
    const emphasis = focus.find((item) => item.row === r && item.col === c && frame >= item.atFrame && (item.endFrame === undefined || frame < item.endFrame));
    return <td key={c} style={{padding: '24px 18px', borderBottom: '1px solid #CBD1C7', overflowWrap:'anywhere', fontVariantNumeric:'tabular-nums'}}>{emphasis?.reason?.trim() ? <InkEmphasis enabled reason={emphasis.reason} kind={emphasis.kind ?? 'highlight'} startFrame={emphasis.atFrame}>{String(value)}</InkEmphasis> : String(value)}</td>;
  })}</tr>)}</tbody></table>{illustrative && <div style={{marginTop: 18, fontSize: 32, color:PAPER_COLORS.muted}}>Số liệu minh họa — không phải kết quả nghiên cứu</div>}</div>;
};

export const ResearchSteps: React.FC<{steps: string[]; atFrames: number[]}> = ({steps, atFrames}) => {
  const frame = useCurrentFrame();
  if (steps.length !== atFrames.length) throw new Error('Each research step needs a narration timestamp.');
  const active = atFrames.reduce((value, at, i) => frame >= at ? i : value, -1);
  return <div>{steps.map((step,i) => <IdeaReveal key={i} mode="rise" startFrame={atFrames[i]} durationFrames={20} style={{position:'relative', display:'flex', alignItems:'center', gap:30, padding:'18px 0', fontSize:44, minHeight:100}}><span style={{border:`3px solid ${i === active ? PAPER_COLORS.accent : PAPER_COLORS.ink}`, background:'transparent', borderRadius:'50%', width:64, height:64, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0}}>{i+1}</span><span style={{color:PAPER_COLORS.ink}}>{step}</span>{i < steps.length-1 && <span style={{position:'absolute', height:26, left:32, bottom:-12, borderLeft:`3px solid ${PAPER_COLORS.muted}`}}/>}</IdeaReveal>)}</div>;
};

export const PaperComparison: React.FC<{left: React.ReactNode; right: React.ReactNode; leftTitle: string; rightTitle: string; emphasize?: 'left' | 'right'; emphasizeAt?: number; emphasisReason?:string}> = ({left,right,leftTitle,rightTitle,emphasize,emphasizeAt=30,emphasisReason}) => {
  const frame = useCurrentFrame();
  return <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:44}}>{[{content:left,title:leftTitle,side:'left'},{content:right,title:rightTitle,side:'right'}].map((item) => <div key={item.side}><div style={{fontSize:46,fontWeight:600,marginBottom:28}}>{frame >= emphasizeAt && item.side === emphasize && emphasisReason?.trim() ? <InkEmphasis enabled reason={emphasisReason} startFrame={emphasizeAt}>{item.title}</InkEmphasis> : item.title}</div>{item.content}</div>)}</div>;
};
export interface DataBar {label: string; value: number}
export const DataBars: React.FC<{data: DataBar[]; maxValue?: number; startFrame?: number; durationFrames?: number; illustrative?: boolean}> = ({data,maxValue,startFrame=0,durationFrames=40,illustrative=false}) => {
  const frame = useCurrentFrame();
  const max = maxValue ?? Math.max(...data.map((item)=>item.value),1);
  if (max <= 0 || !Number.isFinite(max) || data.some((item)=>!Number.isFinite(item.value) || item.value < 0 || item.value > max)) throw new Error('Bars need finite nonnegative values within the specified scale.');
  return <div>{data.map((item,i) => <div key={i} style={{marginBottom:36}}><div style={{fontSize:38,marginBottom:10}}>{item.label} <span style={{fontVariantNumeric:"tabular-nums"}}>{item.value}</span></div><div style={{height:34,background:'#E8EDE4'}}><div style={{height:'100%',width:`${100*item.value/max*phase(frame,startFrame+i*10,durationFrames)}%`,background:i%2 ? PAPER_COLORS.accent : '#7D927B'}}/></div></div>)}{illustrative && <div style={{fontSize:32,color:PAPER_COLORS.muted}}>Ví dụ minh họa</div>}</div>;
};
/** Table and chart use the same supplied data: no invented animated values. */
export const TableToBars: React.FC<{data: DataBar[]; atFrame: number; illustrative?: boolean}> = ({data,atFrame,illustrative=false}) => <IdeaSwap atFrame={atFrame} before={<ResultTable headers={['Nhóm','Giá trị']} rows={data.map((item)=>[item.label,item.value])} illustrative={illustrative}/>} after={<DataBars data={data} startFrame={atFrame} illustrative={illustrative}/>}/>;
export const MistakeFix: React.FC<{problem: string; correction: string; atFrame: number}> = ({problem,correction,atFrame}) => <IdeaSwap atFrame={atFrame} before={<div style={{fontSize:48,lineHeight:1.45}}><div style={{fontSize:32,color:PAPER_COLORS.accent,marginBottom:20}}>Điểm cần kiểm tra</div>{problem}</div>} after={<div style={{fontSize:48,lineHeight:1.45}}><div style={{fontSize:32,color:PAPER_COLORS.muted,marginBottom:20}}>Cách xử lý</div><InkEmphasis startFrame={atFrame}>{correction}</InkEmphasis></div>}/>;
export const ServiceCTA: React.FC<{problem: string; support: string; deliverable: string; action: string; startFrames?: number[]}> = ({problem,support,deliverable,action,startFrames=[0,24,48,72]}) => <div>{[problem,support,deliverable,action].map((text,i)=><IdeaReveal key={i} mode={i === 3 ? 'scale' : 'rise'} startFrame={startFrames[i] ?? 0} style={{fontSize:i===0 ? 62 : i===3 ? 54 : 42, fontWeight:i===0 || i===3 ? 600 : 400, lineHeight:1.35, marginBottom:42, color:i===3 ? PAPER_COLORS.accent : PAPER_COLORS.ink}}>{text}</IdeaReveal>)}</div>;

