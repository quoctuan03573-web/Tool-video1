import {test,expect} from 'vitest';
import {tableRows,numberTransition} from '../../../src/templates/creative/template-chart/dataMotion';
import type {Visual} from '../../../src/templates/creative/template-chart/types';
test('sorting stays continuous on both sides of the old midpoint jump',()=>{
 const v={id:'sort',type:'table',at:0,items:[],rows:[{id:'a',label:'A',cells:[]},{id:'b',label:'B',cells:[]}],tableSteps:[{at:1,duration:1,rows:['b','a']}]} as Visual;
 const a=tableRows(v,1.499)[0],b=tableRows(v,1.501)[0];
 expect(Math.abs(b.rank-a.rank)).toBeLessThan(.01);
 expect(a.opacity).toBe(1);expect(b.opacity).toBe(1);
 expect(tableRows(v,2)[0].rank).toBe(1);
});

test('numeric effects receive the active cue, duration, units and the actual previous value',()=>{
 const item={at:0,duration:0,value:-.4,keyframes:[{at:1,duration:.8,value:.7,ease:'smooth'}]};
 const props=numberTransition(item,1.3,2,'%');
 expect(props.cue).toBe(1);expect(props.duration).toBe(.8);
 expect(props.previousText).toBe('-0.40%');expect(props.targetText).toBe('0.70%');
});

test('two sorting rows use separate side lanes while exchanging vertical positions',()=>{
 const v={id:'sort',type:'table',at:0,items:[],columns:[{id:'value',label:'Value',at:0}],rows:[{id:'a',label:'A',cells:[]},{id:'b',label:'B',cells:[]}],tableSteps:[{at:1,duration:1,rows:['b','a']}]} as Visual;
 for(let t=1;t<=2;t+=.01){
  const [a,b]=tableRows(v,t);const horizontal=Math.abs(a.lateral-b.lateral)*244;
  const vertical=Math.abs(a.rank-b.rank)*100;
  expect(horizontal>=448||vertical>=90).toBe(true);
 }
});
