import {it,expect} from 'vitest';
import {assertEmphasisDistribution} from '../src/templates/creative/illustrated-paper-clean/SketchContract';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
const make=(selected:number[])=>Array.from({length:6},(_,i)=>({id:String(i),emphasisPlan:selected.includes(i)?[{text:'Điểm chính',kind:'underline',reason:'Specific conclusion'}]:[]})) as SceneBrief[];
it('blocks nominal one-phrase-per-scene emphasis across an entire video',()=>expect(()=>assertEmphasisDistribution(make([0,1,2,3,4,5]))).toThrow('40%'));
it('accepts sparse justified emphasis and blocks consecutive emphasis even inside the quota',()=>{
 expect(()=>assertEmphasisDistribution(make([1,3]))).not.toThrow();
 expect(()=>assertEmphasisDistribution(make([0,1,2]))).toThrow('consecutive');
});
