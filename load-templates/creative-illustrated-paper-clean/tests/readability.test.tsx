import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, it, expect, vi} from 'vitest';
const clock = vi.hoisted(()=>({frame:100}));
vi.mock('remotion',()=>({delayRender:()=>1,continueRender:()=>{},cancelRender:(e:Error)=>{throw e;},useCurrentFrame:()=>clock.frame,useVideoConfig:()=>({fps:30,width:1080,height:1920}),staticFile:(file:string)=>file, AbsoluteFill:({children,style}:any)=><div style={style}>{children}</div>,Img:({src,style}:any)=><img src={src} style={style}/>,OffthreadVideo:()=>null,interpolate:(value:number,[a,b]:number[])=>Math.max(0,Math.min(1,(value-a)/(b-a)))}));
import {ResearchSteps, PaperComparison, ResultTable} from '../src/templates/creative/illustrated-paper-clean/Research';
import {IdeaReveal, IdeaSwap} from '../src/templates/creative/illustrated-paper-clean/IdeaMotion';
import {TutorialMedia} from '../src/templates/creative/illustrated-paper-clean/TutorialMedia';
import {WritingHand} from '../src/templates/creative/illustrated-paper-clean/HandwrittenTitle';
import {SketchReveal} from '../src/templates/creative/illustrated-paper-clean/SketchReveal';
const opaque=(element:React.ReactElement)=>{
  const html=renderToStaticMarkup(element);
  expect(html).not.toMatch(/opacity:0\./);
  expect(html).not.toContain('blur(');
  return html;
};
describe('persistent content readability',()=>{
  it('removes every final mask including sparse custom paths so content cannot remain hidden',()=>{
    clock.frame=200;
    const custom=opaque(<SketchReveal enabled importance="primary" width={800} height={400} direction="custom" strokes={[{points:[{x:0,y:100},{x:800,y:100}],brushWidth:20}]} durationFrames={100}>Đường biểu đồ</SketchReveal>);
    expect(custom).not.toContain('mask="url');expect(custom).not.toContain('writing-hand-reference');
    expect(custom).toContain('stroke-dashoffset="0"');
    const secondary=opaque(<SketchReveal enabled importance="secondary" width={800} height={400} direction="custom">Nhãn ngoài</SketchReveal>);
    expect(secondary).not.toContain('<mask');
  });
  it('sketches only explicitly enabled primary content',()=>{
    const secondary=opaque(<SketchReveal enabled importance="secondary" width={800} height={400}>Chú thích phụ</SketchReveal>);
    expect(secondary).not.toContain('writing-hand-reference');expect(secondary).not.toContain('<mask');
    const defaultOff=opaque(<SketchReveal importance="primary" width={800} height={400}>Bảng chính</SketchReveal>);
    expect(defaultOff).not.toContain('<mask');
    clock.frame=50;
    const selected=opaque(<SketchReveal enabled importance="primary" width={800} height={400} startFrame={10} durationFrames={120}>Bảng chính</SketchReveal>);
    expect(selected).toContain('<mask');expect(selected).toContain('writing-hand-reference');
    clock.frame=200;
    const complete=opaque(<SketchReveal enabled importance="primary" width={800} height={400} startFrame={10} durationFrames={120}>Bảng chính</SketchReveal>);
    expect(complete).not.toContain('mask="url');expect(complete).not.toContain('writing-hand-reference');
  });
  it('uses the exact supplied hand asset instead of a substitute drawing',()=>{
    const html=renderToStaticMarkup(<WritingHand/>);
    expect(html).toContain('assets/illustrated-paper-clean/writing-hand-reference.png');
    expect(html).toContain('top:-4.8px');
    expect(html).not.toContain('<path'); // no substitute drawn hand
    expect(html).toContain('feColorMatrix'); // only display-time background key
    expect(html).toContain('feComposite'); // preserve original transparent pixels
  });
  it('keeps completed steps and both comparison panels clear after emphasis',()=>{
    expect(opaque(<ResearchSteps steps={['Câu hỏi','Mô hình','Dữ liệu']} atFrames={[0,40,80]}/>)).toContain('Câu hỏi');
    expect(opaque(<PaperComparison leftTitle="Trước" rightTitle="Sau" left="Dữ liệu gốc" right="Đã kiểm tra" emphasizeAt={50}/>)).toContain('Dữ liệu gốc');
  });
  it('keeps result rows opaque and permits only entrance opacity for supporting blocks',()=>{
    clock.frame=5;
    opaque(<ResultTable headers={['Biến']} rows={[["A"]]} startFrame={0}/>);
    const entering=renderToStaticMarkup(<IdeaReveal mode="fade" startFrame={0} durationFrames={20}>Ý chính</IdeaReveal>);
    expect(entering).toMatch(/opacity:0\./);expect(entering).not.toContain('clip-path');
    clock.frame=20;opaque(<IdeaReveal mode="fade" startFrame={0} durationFrames={20}>Ý chính</IdeaReveal>);
  });
  it('never mixes old and new paragraphs during an idea change',()=>{
    clock.frame=79;
    const before=opaque(<IdeaSwap atFrame={80} durationFrames={18} before="Ý cũ" after="Ý mới"/>);
    expect(before).toContain('Ý cũ'); expect(before).not.toContain('Ý mới');
    clock.frame=85;
    const after=opaque(<IdeaSwap atFrame={80} durationFrames={18} before="Ý cũ" after="Ý mới"/>);
    expect(after).toContain('Ý mới');expect(after).not.toContain('Ý cũ');
  });
  it('focuses a real screenshot without a whitening overlay',()=>{
    clock.frame=100;
    const html=opaque(<TutorialMedia src="screen.png" width={600} height={400} focus={{x:10,y:10,width:90,height:50,atFrame:0}}/>);
    expect(html).not.toContain('2000px');
  });
});
