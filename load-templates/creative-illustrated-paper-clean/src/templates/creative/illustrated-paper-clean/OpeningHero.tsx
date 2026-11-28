import React from 'react';
import {Img,staticFile} from 'remotion';
import {PaperImage} from './Paper';
import {SketchReveal,type SketchRevealProps} from './SketchReveal';
import type {RevealMode} from './IdeaMotion';
import {OPENING_HERO_LAYOUT as L} from './openingLayout';
import {PAPER_COLORS,PAPER_FONTS} from './tokens';
import {HandwrittenTitle} from './HandwrittenTitle';

export interface OpeningHeroProps {
  src:string;
  title:string;
  titleStartFrame?:number;
  titleDurationFrames?:number;
  /** Information blocks go below the image; animate them with registered IdeaReveal. */
  children:React.ReactNode;
  imageStartFrame?:number;
  imageDurationFrames?:number;
  imageMode?:RevealMode;
  /** Use the exact opening sketchReveal timing/geometry; title handwriting is separate. */
  hand?:Pick<SketchRevealProps,'direction'|'bands'|'strokes'|'startFrame'|'durationFrames'>;
}
/** Direct child of the opening scene: large image above information, no horizontal card. */
export const OpeningHero:React.FC<OpeningHeroProps>=({src,title,children,titleStartFrame=0,titleDurationFrames=30,imageStartFrame=45,imageDurationFrames=36,imageMode='wipe-left',hand})=>{
  if(typeof title!=='string'||!title.trim())throw Error('OpeningHero requires the video title above its centered illustration.');
  const image=<Img src={staticFile(src)} style={{width:'100%',height:'100%',objectFit:'contain',objectPosition:'center center'}}/>;
  return <div data-paper-opening-hero style={{position:'absolute',inset:0,fontFamily:PAPER_FONTS.body,color:PAPER_COLORS.ink}}>
    <div data-paper-opening-title style={{position:'absolute',left:L.left,top:L.titleTop,width:L.width,height:L.titleHeight,textAlign:'center'}}>
      <HandwrittenTitle text={title} width={L.width} fontSize={56} lineHeight={1.15} maxLines={2} textAlign="center" startFrame={titleStartFrame} durationFrames={titleDurationFrames}/>
    </div>
    <div data-paper-opening-image style={{position:'absolute',left:L.left,top:L.top,width:L.width,height:L.height,display:'flex',justifyContent:'center',alignItems:'center'}}>
      {hand?<SketchReveal enabled importance="primary" width={L.width} height={L.height} {...hand}>{image}</SketchReveal>:<PaperImage src={src} startFrame={imageStartFrame} durationFrames={imageDurationFrames} mode={imageMode}/>}
    </div>
    <div data-paper-opening-info style={{position:'absolute',left:L.left,top:L.infoTop,width:L.width,height:L.infoHeight,fontSize:32,lineHeight:1.3,textAlign:'left'}}>{children}</div>
  </div>;
};
