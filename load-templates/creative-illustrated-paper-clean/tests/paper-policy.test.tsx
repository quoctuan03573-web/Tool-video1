import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,it,expect,vi} from 'vitest';
vi.mock('remotion',()=>({useCurrentFrame:()=>200}));
import {InkEmphasis} from '../src/templates/creative/illustrated-paper-clean/IdeaMotion';
import {PaperComparison,ResultTable} from '../src/templates/creative/illustrated-paper-clean/Research';
import {validateSceneBriefs,type SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
import {sketchStrokesForModel} from '../src/templates/creative/illustrated-paper-clean/modelLabels';
import {validateSketchStrokes} from '../src/templates/creative/illustrated-paper-clean/sweep';
const brief:SceneBrief={id:'a',startFrame:0,durationFrames:300,contentKind:'model',relation:'opening',layoutConcept:'model',illustrationKey:'factor',transition:'fade',transitionReason:'Opening',ideaMotion:'draw-links'};
describe('selective paper emphasis and sketch plans',()=>{
  it('keeps table focus plain unless the selected cell has an explicit reason',()=>{
    const props={headers:['Alpha'],rows:[[-.24]],focus:[{row:0,col:0,atFrame:20}]};
    expect(renderToStaticMarkup(<ResultTable {...props}/>)).not.toContain('scaleX');
    expect(renderToStaticMarkup(<ResultTable {...props} focus={[{...props.focus[0],reason:'Main reported value'}]}/>)).toContain('scaleX');
  });
  it('requires explicit enabled and reason for emphasis',()=>{
    expect(renderToStaticMarkup(<InkEmphasis>NGƯỢC CHIỀU</InkEmphasis>)).not.toContain('background:');
    expect(()=>renderToStaticMarkup(<InkEmphasis enabled>NGƯỢC CHIỀU</InkEmphasis>)).toThrow('reason');
    expect(renderToStaticMarkup(<InkEmphasis enabled reason="Critical value">−0.24</InkEmphasis>)).toContain('background:');
  });
  it('never highlights a comparison side by default or without a reason',()=>{
    const props={leftTitle:'Đi lên',rightTitle:'Đi xuống',left:'A',right:'B'};
    expect(renderToStaticMarkup(<PaperComparison {...props}/>)).not.toContain('scaleX');
    expect(renderToStaticMarkup(<PaperComparison {...props} emphasize="right"/>)).not.toContain('scaleX');
    expect(renderToStaticMarkup(<PaperComparison {...props} emphasize="right" emphasisReason="Key contrast"/>)).toContain('scaleX');
  });
  it('rejects missing/conflicting sketch declarations and excess emphasis',()=>{
    const visualPlan={target:'diagram',treatment:'sketch',reason:'Principal model'} as const;
    expect(()=>validateSceneBriefs([{...brief,visualPlan}],300)).toThrow('requires');
    const sketchReveal={enabled:true,importance:'primary',target:'diagram',direction:'horizontal',startFrame:30,durationFrames:120,reason:'Draw model'} as const;
    expect(validateSceneBriefs([{...brief,visualPlan,sketchReveal,emphasisPlan:[]}],300)).toEqual([]);
    expect(()=>validateSceneBriefs([{...brief,visualPlan:{...visualPlan,treatment:'ordinary'},sketchReveal}],300)).toThrow('conflicts');
    expect(()=>validateSceneBriefs([{...brief,emphasisPlan:[{text:'a',kind:'highlight',reason:'a'},{text:'b',kind:'circle',reason:'b'}]}],300)).toThrow('at most one');
  });
  it('builds valid model paths including nodes, links, arrowheads and labels',()=>{
    const nodes=[{id:'f',x:450,y:130},{id:'a',x:200,y:440},{id:'b',x:450,y:440},{id:'c',x:700,y:440}];
    const strokes=sketchStrokesForModel(nodes,['a','b','c'].map(to=>({from:'f',to,label:'Cùng chiều (+)'})),900,530);
    expect(strokes).toHaveLength(13);expect(()=>validateSketchStrokes(strokes)).not.toThrow();
    expect(strokes.slice(0,4).every(s=>!!s.clip)).toBe(true);
  });
});
