import React from 'react';
import {useCurrentFrame} from 'remotion';
import {phase} from './motion';
import {PAPER_COLORS} from './tokens';
import {IntrinsicMotionScope,useReportSecondary,useReportEmphasis,emphasisText} from './SketchContract';
export type {RevealMode} from './Choreography';
import {secondaryFamily} from './secondary-diversity.mjs';
import {PaperSurfaceContext,PaperSurfaceSeedContext,surfaceForRole} from './surfaces';
import {secondaryPose,readableSecondaryPose,GROUP_REVEALS,secondaryItemWindow,readableItemPose,type RevealMode,type SecondaryRole} from './Choreography';
export const IdeaReveal: React.FC<{children: React.ReactNode; mode?: RevealMode; startFrame?: number; durationFrames?: number; style?: React.CSSProperties;revealId?:string;role?:SecondaryRole;contentKind?:'text'|'visual'}> = ({children, mode = 'fade', startFrame = 0, durationFrames = 18, style,revealId,role,contentKind='text'}) => {
  const frame=useCurrentFrame(),items=React.Children.toArray(children);
  if(contentKind==='visual'&&['bracket-in','rail-in','cascade','alternating-in','label-first'].includes(mode))throw Error('This multi-beat recipe is for readable text groups. Use an established visual mode for wordless media.');
  if(!Number.isInteger(startFrame)||!Number.isInteger(durationFrames)||durationFrames<1)throw Error('Reveal timing must use valid integer frames.');
  if(revealId&&!role)throw Error('A planned secondary reveal requires its role.');
  const grouped=(GROUP_REVEALS as readonly string[]).includes(mode);
  if(['cascade','alternating-in','label-first'].includes(mode)&&durationFrames<36)throw Error('Multi-beat entrances require at least36 frames.');
  if(grouped&&(items.length<2||mode==='label-first'&&items.length!==2))throw Error('Stagger needs separate child items, not one wrapper.');
  useReportSecondary({id:revealId??'',role:role??'note',mode,startFrame,durationFrames,...(grouped?{itemCount:items.length}:{})});
  const p=phase(frame,startFrame,durationFrames),pose=contentKind==='visual'?{...secondaryPose(mode,p),opacity:1}:readableSecondaryPose(mode,p);
  return <PaperSurfaceContext.Provider value={surfaceForRole(role)}><PaperSurfaceSeedContext.Provider value={revealId??role??'support'}><div data-paper-secondary={contentKind} data-paper-reveal-id={revealId} data-paper-reveal-mode={mode} data-paper-reveal-start={startFrame} data-paper-reveal-duration={durationFrames} data-paper-reveal-end={startFrame+durationFrames} style={{...(grouped?{display:'flex',flexDirection:'column' as const,gap:16}:{}),position:'relative',minWidth:0,flexShrink:0,overflow:'visible',...style,...pose,clipPath:p>=1?undefined:pose.clipPath,opacity:pose.opacity??1,visibility:frame<startFrame?'hidden':'visible'}}>{grouped?items.map((item,i)=>{
    const window=secondaryItemWindow(mode,i,items.length,durationFrames),from=startFrame+window.offset;
    const ip=phase(frame,from,window.duration),itemPose=contentKind==='visual'?{...secondaryPose('rise',ip),opacity:1}:readableItemPose(mode,ip,i);
    return <div key={i} data-paper-reveal-item={i} style={{...itemPose,clipPath:ip>=1?undefined:itemPose.clipPath,opacity:itemPose.opacity??1,visibility:frame<from?'hidden':'visible'}}>{item}</div>;
  }):children}{contentKind==='text'&&p<1&&mode==='bracket-in'&&[0,1,2,3].map(i=><div key={i} aria-hidden data-paper-entrance-decoration style={{position:'absolute',width:32,height:26,top:i<2?-4:undefined,bottom:i>=2?-4:undefined,left:i%2===0?-4:undefined,right:i%2===1?-4:undefined,borderTop:i<2?'4px solid #6451C4':undefined,borderBottom:i>=2?'4px solid #6451C4':undefined,borderLeft:i%2===0?'4px solid #6451C4':undefined,borderRight:i%2===1?'4px solid #6451C4':undefined,transform:`translate(${(i%2===0?-1:1)*Math.round(16*(1-p)**2)}px,${(i<2?-1:1)*Math.round(12*(1-p)**2)}px)`,pointerEvents:'none'}}/>)}{contentKind==='text'&&p<1&&mode==='rail-in'&&<div aria-hidden data-paper-entrance-decoration style={{position:'absolute',left:-16,top:0,bottom:0,width:6,pointerEvents:'none'}}><div style={{position:'absolute',top:0,width:6,height:`${Math.min(1,p/.7)*100}%`,borderRadius:3,background:'#087C96'}}/><div style={{position:'absolute',left:-4,top:`${Math.min(1,p/.7)*100}%`,width:14,height:14,borderRadius:'50%',background:'#087C96'}}/></div>}{contentKind==='text'&&p<1&&['outline','edge'].includes(secondaryFamily(mode))&&<svg aria-hidden data-paper-entrance-decoration viewBox="0 0 100 100" preserveAspectRatio="none" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',overflow:'visible'}}>{secondaryFamily(mode)==='outline'?<rect x={.3} y={.3} width={99.4} height={99.4} rx={2} fill="none" stroke={PAPER_COLORS.accent} strokeWidth={2} vectorEffect="non-scaling-stroke" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1-p}/>:<path d={mode==='unfold-right'?'M0 0 V100':'M0 0 H100'} fill="none" stroke={PAPER_COLORS.accent} strokeWidth={3} vectorEffect="non-scaling-stroke" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1-p}/>}</svg>}</div></PaperSurfaceSeedContext.Provider></PaperSurfaceContext.Provider>;
};
/** Used internally by PaperImage/Research primitives, not for user supporting cards. */
export const IntrinsicIdeaReveal:React.FC<React.ComponentProps<typeof IdeaReveal>>=(props)=><IntrinsicMotionScope><IdeaReveal {...props}/></IntrinsicMotionScope>;
export const FocusZoom: React.FC<{children: React.ReactNode; focusX: number; focusY: number; scale?: number; startFrame?: number; durationFrames?: number; style?: React.CSSProperties}> = ({children, focusX, focusY, scale = 1.2, startFrame = 0, durationFrames = 24, style}) => {
  const p = phase(useCurrentFrame(), startFrame, durationFrames);
  return <div style={{...style, transformOrigin: `${focusX}px ${focusY}px`, transform: `scale(${1+(scale-1)*p})`}}>{children}</div>;
};
export const InkEmphasis: React.FC<{children: React.ReactNode; kind?: 'highlight' | 'underline' | 'circle'; startFrame?: number; durationFrames?: number; enabled?:boolean; reason?:string}> = ({children, kind = 'highlight', startFrame = 0, durationFrames = 18,enabled=false,reason}) => {
  const p = phase(useCurrentFrame(), startFrame, durationFrames);
  useReportEmphasis({enabled,text:emphasisText(children),kind,reason,startFrame});
  if(!enabled)return <span>{children}</span>;
  if(!reason?.trim())throw new Error('Ink emphasis requires an explicit reason.');
  return <span style={{position: 'relative', display: 'inline-block'}}>
    {kind === 'highlight' && <span style={{position: 'absolute', left: -5, right: -5, top: '28%', bottom: '8%', background: PAPER_COLORS.highlight, transform: `scaleX(${p}) rotate(-1deg)`, transformOrigin: 'left center'}}/>}
    <span style={{position: 'relative'}}>{children}</span>
    {kind !== 'highlight' && <svg viewBox="0 0 200 80" preserveAspectRatio="none" style={{position: 'absolute', left: '-5%', top: '-10%', width: '110%', height: '120%', overflow: 'visible', pointerEvents: 'none'}}><path d={kind === 'circle' ? 'M 100 4 C 225 0 230 75 105 77 C -25 85 -25 0 100 4' : 'M 5 73 Q 100 66 195 73'} fill="none" stroke={PAPER_COLORS.accent} strokeWidth="3" pathLength="1" strokeDasharray="1 1" strokeDashoffset={1-p}/></svg>}
  </span>;
};
export const IdeaSwap: React.FC<{before: React.ReactNode; after: React.ReactNode; atFrame: number; durationFrames?: number}> = ({before, after, atFrame}) => {
  // Switch the whole idea on one frame: never combine half of two sentences.
  // durationFrames is retained as a legacy accepted prop, not a text fade.
  const showAfter = useCurrentFrame() >= atFrame;
  return <div>{showAfter ? after : before}</div>;
};
