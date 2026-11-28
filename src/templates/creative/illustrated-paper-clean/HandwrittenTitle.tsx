import React, {useEffect, useId, useState} from 'react';
import {cancelRender, continueRender, delayRender, Img, staticFile, useCurrentFrame} from 'remotion';
import {writingPose} from './motion';
import {PAPER_COLORS, PAPER_FONTS} from './tokens';
import {useReportTitle} from './SketchContract';

/** Uses the exact user-supplied PNG, unmodified. Visible nib anchor is (0,3)
 * in the 103x83 source. Key only near-white backing at display time. */
export const WritingHand: React.FC<{rotation?: number; scale?: number}> = ({rotation = 0, scale = 1}) => {
  const filterId = `hand-white-key-${useId().replace(/:/g,'')}`;
  return <div style={{position:'relative',width:164.8,height:132.8,transformOrigin:'0 0',transform:`rotate(${rotation}deg) scale(${scale})`,pointerEvents:'none'}}>
    <svg width={0} height={0} style={{position:'absolute'}} aria-hidden="true"><defs><filter id={filterId} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
      <feColorMatrix result="whiteKey" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -2.55 -8.58 -0.87 0 11.5"/>
      <feComposite in="SourceGraphic" in2="whiteKey" operator="in"/>
    </filter></defs></svg>
    <Img src={staticFile('assets/illustrated-paper-clean/writing-hand-reference.png')} alt="Tay cầm bút theo ảnh người dùng" style={{position:'absolute',left:0,top:-4.8,width:164.8,height:132.8,objectFit:'contain',maxWidth:'none',filter:`url(#${filterId})`}}/>
  </div>
};

export interface HandwrittenTitleProps {
  text: string; width?: number; fontSize?: number; fontFamily?: string;
  fontWeight?: number; startFrame?: number; durationFrames?: number;
  lineHeight?: number; gapFrames?: number; color?: string; handScale?: number;
  textAlign?:'left'|'center'; maxLines?:number;
}
export const HandwrittenTitle: React.FC<HandwrittenTitleProps> = ({text, width = 860, fontSize = 80, fontFamily = PAPER_FONTS.title, fontWeight = 700, startFrame = 0, durationFrames = 70, lineHeight = 1.3, gapFrames = 8, color = PAPER_COLORS.ink, handScale = 0.8,textAlign='left',maxLines=3}) => {
  useReportTitle({startFrame,durationFrames});
  if (!text.trim() || width <= 0 || fontSize <= 0 || lineHeight <= 0 || durationFrames < 1) throw new Error('HandwrittenTitle requires nonempty text and positive dimensions/timing.');
  const frame = useCurrentFrame();
  const [handle] = useState(() => delayRender('Measure Vietnamese headline'));
  const [lines, setLines] = useState<{text: string; width: number}[]>([]);
  useEffect(() => {
    let disposed = false;
    const measure = async () => {
      await document.fonts.ready;
      const ctx = document.createElement('canvas').getContext('2d');
      if (!ctx) throw new Error('Cannot measure headline.');
      ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      const result: {text: string; width: number}[] = [];
      for (const paragraph of text.normalize('NFC').split('\n')) {
        let current = '';
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
          if (ctx.measureText(word).width > width) throw new Error(`Headline word exceeds width: ${word}; split or lower font size.`);
          const proposed = current ? `${current} ${word}` : word;
          if (ctx.measureText(proposed).width > width && current) {
            result.push({text: current, width: ctx.measureText(current).width}); current = word;
          } else current = proposed;
        }
        result.push({text: current, width: ctx.measureText(current).width});
      }
      if (result.length > maxLines) throw new Error(`Handwritten headline exceeds ${maxLines} lines; shorten or split the idea.`);
      if (!disposed) {setLines(result); continueRender(handle);}
    };
    measure().catch((error) => {if (!disposed) cancelRender(error);});
    return () => {disposed = true; continueRender(handle);};
  }, [text, width, fontSize, fontFamily, fontWeight, handle,maxLines]);
  if (!lines.length) return null;
  const linePx = fontSize * lineHeight;
  const pose = writingPose(frame, lines.map((line) => line.width), startFrame, durationFrames, linePx, gapFrames);
  const bob = pose.lifted ? 0 : Math.sin((frame - startFrame) * 0.5) * 1.5;
  const offsets=lines.map(line=>textAlign==='center'?(width-line.width-2)/2:0);
  const travel=pose.lifted&&pose.line<lines.length-1?Math.max(0,Math.min(1,(pose.y-pose.line*linePx)/linePx)):0;
  const handOffset=offsets[pose.line]+(pose.line<lines.length-1?(offsets[pose.line+1]-offsets[pose.line])*travel:0);
  return <div aria-label={text} style={{position: 'relative', width, height: lines.length * linePx, color, fontFamily, fontWeight, fontSize,textAlign, lineHeight: `${linePx}px`}}>
    {lines.map((line, i) => <div data-paper-title-line key={i} style={{height: linePx, width: line.width + 2,marginLeft:offsets[i], whiteSpace: 'pre', clipPath: `inset(0 ${100 * (1 - pose.lineProgress[i])}% 0 0)`}}>{line.text}</div>)}
    <div style={{position: 'absolute', left: pose.x+handOffset, top: pose.y + fontSize * 0.76 + bob, opacity: pose.opacity, pointerEvents: 'none'}}><WritingHand scale={handScale} rotation={pose.lifted ? -9 : Math.sin(frame * 0.32) * 2}/></div>
  </div>;
};
