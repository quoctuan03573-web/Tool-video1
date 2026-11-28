import React from 'react';
import {Img, OffthreadVideo, staticFile, useCurrentFrame} from 'remotion';
import {phase} from './motion';
import {PAPER_COLORS} from './tokens';
/** Focus coordinates refer to the displayed media box. Use actual screen captures. */
export const TutorialMedia: React.FC<{src: string; kind?: 'image' | 'video'; width: number; height: number; focus?: {x: number; y: number; width: number; height: number; atFrame: number}; caption?: string}> = ({src,kind='image',width,height,focus,caption}) => {
  const frame = useCurrentFrame();
  const p = focus ? phase(frame,focus.atFrame,16) : 0;
  return <div><div style={{position:'relative',width,height,overflow:'hidden',border:`2px solid ${PAPER_COLORS.muted}`}}>{kind === 'video' ? <OffthreadVideo src={staticFile(src)} muted style={{width,height,objectFit:'fill'}}/> : <Img src={staticFile(src)} style={{width,height,objectFit:'fill'}}/>}{focus && <div style={{position:'absolute',left:focus.x,top:focus.y,width:focus.width,height:focus.height,border:`4px solid ${PAPER_COLORS.accent}`,boxSizing:'border-box',visibility:p>0 ? 'visible' : 'hidden',pointerEvents:'none'}}/>}</div>{caption && <div style={{fontSize:34,lineHeight:1.4,marginTop:20}}>{caption}</div>}</div>;
};
