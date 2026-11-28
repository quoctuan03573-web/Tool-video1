import {expect,it} from 'vitest';
// @ts-expect-error Node caption planner
import {alignCaptions} from '../src/templates/creative/illustrated-paper-clean/caption-align.mjs';
import {validateSceneBriefs,type SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
const timeline=(text:string)=>({words:text.split(' ').map((word,i)=>({word,start:i*.3,end:(i+1)*.3})),segments:[]});
it('blocks sign, decimal-value, percentage and comparison changes even when spelling normalization removes the symbols',()=>{
  for(const [expected,recognized] of [['-0,12','0.12'],['-0.12','+0.12'],['<0.5','>0.5'],['10%','10'],['1.5','15']])expect(()=>alignCaptions(timeline('Hệ số '+recognized),'Hệ số '+expected)).toThrow('critical words');
  expect(()=>alignCaptions(timeline('Hệ số 0.12'),'Hệ số 0,12')).not.toThrow();
  for(const [expected,recognized] of [['KMO < 0,5','KMO > 0.5'],['Hệ số - 0,12','Hệ số 0.12'],['Tỷ lệ 10 %','Tỷ lệ 10']])expect(()=>alignCaptions(timeline(recognized),expected)).toThrow('critical words');
  expect(()=>alignCaptions(timeline('KMO < 0.5'),'KMO < 0,5')).not.toThrow();
});
it('never treats corrected captions as proof of correct pronunciation and blocks missing negation',()=>{
  const result=alignCaptions(timeline('Cronbex Alpha'),"Cronbach's Alpha");
  expect(result.report.pronunciationVerified).toBe(false);
  expect(result.report.corrections).not.toHaveLength(0);
  expect(()=>alignCaptions(timeline('Kết quả có ý nghĩa'),'Kết quả không có ý nghĩa')).toThrow('missing/extra/critical');
});
it('retains the one-short-emphasis-per-scene budget regardless of newly added motion',()=>{
  const brief:SceneBrief={id:'main',startFrame:0,durationFrames:180,contentKind:'story',relation:'continuation',layoutConcept:'context',illustrationKey:'context',transition:'roll-up',transitionReason:'Discard an incorrect prior interpretation',ideaMotion:'reveal'};
  expect(()=>validateSceneBriefs([{...brief,emphasisPlan:[{text:'một hai ba bốn năm sáu bảy tám chín',kind:'highlight',reason:'Too long'}]}],180)).toThrow('at most one justified short emphasis');
  expect(()=>validateSceneBriefs([{...brief,emphasisPlan:[{text:'A',kind:'highlight',reason:'First'},{text:'B',kind:'underline',reason:'Second'}]}],180)).toThrow('at most one');
});
