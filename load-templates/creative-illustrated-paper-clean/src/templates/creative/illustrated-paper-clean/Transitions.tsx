import React from 'react';
import {AbsoluteFill, Freeze, Sequence, useCurrentFrame} from 'remotion';
import {phase, type PageTransition,type SceneBrief} from './motion';
import {SketchContractScope,validatePaperPlans} from './SketchContract';
import {PAPER_COLORS} from './tokens';
import {PaperTransitionAudio,type PaperAudioPlan} from './TransitionAudio';
import {isPaperOverlay,paperOverlayStyle,type PaperOverlayKind} from './transitionMotion';

export interface PaperTimelineScene {id: string; startFrame: number; durationFrames: number; content: React.ReactNode; transition?: PageTransition; transitionFrames?: number}
const page = (content: React.ReactNode) => <AbsoluteFill style={{background: PAPER_COLORS.paper}}>{content}</AbsoluteFill>;
const Entrance: React.FC<{kind: PageTransition; duration: number; children: React.ReactNode}> = ({kind, duration, children}) => {
  const frame = useCurrentFrame();
  const p = phase(frame, 0, duration);
  const move: Record<string, string> = {'slide-up': `translateY(${100 * (1-p)}%)`, 'slide-down': `translateY(${-100 * (1-p)}%)`, 'slide-left': `translateX(${100 * (1-p)}%)`, 'slide-right': `translateX(${-100 * (1-p)}%)`};
  const clip = kind === 'wipe-left' || kind === 'fade' ? `inset(0 ${100*(1-p)}% 0 0)` : kind === 'wipe-right' ? `inset(0 0 0 ${100*(1-p)}%)` : kind==='wipe-up'?`inset(${100*(1-p)}% 0 0 0)`:kind==='wipe-down'?`inset(0 0 ${100*(1-p)}% 0)`:undefined;
  return <AbsoluteFill style={{transform: move[kind], clipPath: clip}}>{page(children)}</AbsoluteFill>;
};
const Turn: React.FC<{kind:PaperOverlayKind; duration: number; previous: PaperTimelineScene}> = ({kind, duration, previous}) => {
  const frame = useCurrentFrame();
  // Existing horizontal turns retain their timing. New roll/peel edges settle
  // completely before this boundary Sequence unmounts.
  const p = phase(frame,0,kind==='page-left'||kind==='page-right'?duration:Math.max(1,duration-1));
  const rolling=kind==='roll-up'||kind==='roll-down',peeling=kind==='peel-top-right'||kind==='peel-bottom-left';
  const band=112,edge=kind==='roll-up'?1920*(1-p)-band/2-112*p:1920*p-band/2+112*p;
  const t=kind==='peel-top-right'?100-200*p:-100+200*p;
  const endpoints=t>=0?[[t,0],[100,100-t]]:[[0,-t],[100+t,100]];
  return <AbsoluteFill style={{perspective: 2200, pointerEvents: 'none'}}>
    <AbsoluteFill style={{...paperOverlayStyle(kind,p),boxShadow:kind==='page-left'||kind==='page-right'?`${kind==='page-left'?18:-18}px 0 45px rgba(37,53,46,${Math.sin(p*Math.PI)*.22})`:`0 12px 35px rgba(37,53,46,${Math.sin(p*Math.PI)*.16})`}}>
      <Freeze frame={previous.durationFrames - 1}>{page(previous.content)}</Freeze>
    </AbsoluteFill>
    {rolling&&p>0&&p<1&&<div style={{position:'absolute',left:0,top:edge,width:'100%',height:band,borderRadius:'50% / 14%',background:`linear-gradient(to bottom,${PAPER_COLORS.paper},#D9DED8 28%,#FFFDF8 56%,#C8CFC7)`,boxShadow:'0 8px 18px rgba(37,53,46,.12)'}}/>}
    {peeling&&p>0&&p<1&&<svg width={1080} height={1920} style={{position:'absolute',inset:0}}><line x1={endpoints[0][0]*10.8} y1={endpoints[0][1]*19.2} x2={endpoints[1][0]*10.8} y2={endpoints[1][1]*19.2} stroke="#DEE3DB" strokeWidth={10}/></svg>}
  </AbsoluteFill>;
};
/** Incoming scenes start at their audio boundary. Outgoing frozen pages overlay
 * the entrance only; no scene duration is subtracted from the narration. */
export const PaperTimeline: React.FC<{scenes: PaperTimelineScene[];sceneBriefs:SceneBrief[];audioPlan:PaperAudioPlan}> = ({scenes,sceneBriefs,audioPlan}) => {
  if(!audioPlan)throw Error('PaperTimeline requires audioPlan resolved from audio.txt. Use native safe transition audio, not old raw Audio/SFX_CUES copies.');
  validatePaperPlans(sceneBriefs,scenes);
  // The outgoing frozen sheet is a visual replay of raw scene content. Its
  // geometry is intentionally transformed; validate the live scenes, not copies.
  const sourceScenes=scenes;
  scenes=scenes.map((s,i)=>({...s,content:<SketchContractScope brief={sceneBriefs[i]}>{s.content}</SketchContractScope>}));
  let cursor = 0;
  const ids = new Set<string>();
  for (const scene of scenes) {
    if (ids.has(scene.id) || scene.startFrame !== cursor || !Number.isInteger(scene.durationFrames) || scene.durationFrames < 1) throw new Error(`Invalid PaperTimeline scene: ${scene.id}`);
    ids.add(scene.id); cursor += scene.durationFrames;
  }
  return <><PaperTransitionAudio {...audioPlan} sceneBriefs={sceneBriefs}/>{scenes.map((scene, i) => {
    const kind = scene.transition ?? 'fade';
    const duration = Math.max(1, Math.min(scene.transitionFrames ?? 18, Math.floor(scene.durationFrames / 3)));
    const previous = sourceScenes[i - 1];
    const turn = isPaperOverlay(kind) && previous;
    return <Sequence key={scene.id} from={scene.startFrame} durationInFrames={scene.durationFrames} premountFor={30}>
      {previous && !turn && <Sequence durationInFrames={duration} layout="none"><Freeze frame={previous.durationFrames - 1}>{page(previous.content)}</Freeze></Sequence>}
      {turn ? page(scene.content) : <Entrance kind={kind} duration={duration}>{scene.content}</Entrance>}
      {turn && <Sequence durationInFrames={duration} layout="none"><Turn kind={kind as PaperOverlayKind} duration={duration} previous={previous}/></Sequence>}
    </Sequence>;
  })}</>;
};
