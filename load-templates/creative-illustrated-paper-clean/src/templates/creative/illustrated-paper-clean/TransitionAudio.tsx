import React from 'react';
import {Audio,Sequence,staticFile,useVideoConfig} from 'remotion';
import type {SceneBrief} from './motion';
export type PaperAudioMode='template'|'full'|'music'|'sfx'|'voice-only';
export interface PaperTransitionCue {sceneId:string;src:string;durationFrames:number;volume?:number;reason:string}
export interface PaperAudioPlan {mode:PaperAudioMode;cues:PaperTransitionCue[];templateSfxEnabled?:boolean;omissionReason?:string}
export const PAPER_SFX_DEFAULT_VOLUME=0.12;
export const PAPER_SFX_MAX_VOLUME=0.18;
export function transitionSfxGain(frame:number,durationFrames:number,volume=PAPER_SFX_DEFAULT_VOLUME){
  if(!Number.isFinite(volume)||volume<0||volume>PAPER_SFX_MAX_VOLUME)throw Error('Paper transition SFX volume must be between 0 and 0.18; never use the old 0.65 setting.');
  if(!Number.isInteger(durationFrames)||durationFrames<6)throw Error('Transition SFX needs at least six frames for a smooth attack/release.');
  if(frame<0||frame>=durationFrames)return 0;
  const fade=Math.min(3,Math.floor(durationFrames/3));
  const attack=Math.min(1,frame/fade),release=Math.min(1,(durationFrames-1-frame)/fade);
  return volume*Math.sin(Math.PI/2*Math.max(0,Math.min(attack,release)))**2;
}
export function validateTransitionAudio(mode:PaperAudioMode,cues:PaperTransitionCue[],briefs:SceneBrief[],fps:number,templateSfxEnabled=false,omissionReason?:string){
  if(!['template','full','music','sfx','voice-only'].includes(mode))throw Error('Resolve audio.txt before rendering transition SFX.');
  const enabled=mode==='full'||mode==='sfx'||mode==='template'&&templateSfxEnabled;
  if(!enabled){if(cues.length)throw Error('This audio mode disables transition SFX; omit all cues.');return;}
  if(!cues.length&&!omissionReason?.trim())throw Error('No transition SFX needed: declare an omissionReason instead of adding decorative noise.');
  const ids=new Set<string>();
  for(const cue of cues){
    const index=briefs.findIndex(b=>b.id===cue.sceneId),scene=briefs[index];
    if(index<1||ids.has(cue.sceneId))throw Error('Use at most one SFX at a real scene boundary, never at the opening or on every element.');
    ids.add(cue.sceneId);
    if(!cue.reason?.trim())throw Error('Transition SFX needs a content/motion reason.');
    if(!cue.src||/^(?:[a-z]+:|[\\/])/i.test(cue.src)||cue.src.includes('\\')||cue.src.split('/').some(p=>p==='..'||p==='.')||! /\.(wav|mp3|ogg)$/i.test(cue.src))throw Error('Freeze transition audio as a local public-relative file in this video.');
    if(/(?:^|\/)soft-whoosh\.wav$/i.test(cue.src))throw Error('Legacy soft-whoosh.wav is a buzzy 180 Hz tone; choose a checked clean transition asset.');
    if(/(?:^|\/)(?:tech-ping|cursor-click)\.wav$/i.test(cue.src))throw Error('UI ping/click tones are not paper transition SFX; choose a clean short sweep or omit the unnecessary cue.');
    if(cue.durationFrames>Math.min(scene.durationFrames,Math.ceil(fps*2)))throw Error('Keep transition SFX within its scene and at most two seconds; derive duration from the actual file.');
    transitionSfxGain(0,cue.durationFrames,cue.volume);
  }
}
/** Native optional SFX layer. Voice/music remain owned by the host workflow. */
export const PaperTransitionAudio:React.FC<PaperAudioPlan&{sceneBriefs:SceneBrief[]}>=({mode,cues,sceneBriefs,templateSfxEnabled=false,omissionReason})=>{
  const {fps}=useVideoConfig();
  validateTransitionAudio(mode,cues,sceneBriefs,fps,templateSfxEnabled,omissionReason);
  return <>{cues.map(cue=><Sequence key={cue.sceneId} from={sceneBriefs.find(b=>b.id===cue.sceneId)!.startFrame} durationInFrames={cue.durationFrames} layout="none"><Audio src={staticFile(cue.src)} volume={frame=>transitionSfxGain(frame,cue.durationFrames,cue.volume)}/></Sequence>)}</>;
};
