import React from 'react';
import {describe,it,expect,vi,beforeAll} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {Grouping as ChartGrouping} from '../templates/creative/template-chart/Diagrams';
import {Grouping as SyntheticGrouping} from '../templates/creative/synthetic/Diagrams';
import {tableRows as chartRows} from '../templates/creative/template-chart/dataMotion';
import {tableRows as syntheticRows} from '../templates/creative/synthetic/dataMotion';
import {compileFilterReflow} from './filter-reflow.mjs';
// Rank-adapter unit test only; browser typography/collisions are verified separately.
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({font:'',measureText:(text:string)=>({width:[...text].length*18})})})}));
describe('shared filter runtime through both existing template adapters',()=>{
  it.each([['Chart',ChartGrouping],['Synthetic',SyntheticGrouping]])('%s grouping removes and reflows existing groups without replacing the renderer',(_,Grouping)=>{
    const visual:any={id:'objects',type:'grouping',at:0,groups:[{id:'signals',label:'Tín hiệu',at:0}],items:[{id:'a',label:'Ổn định A',group:'signals',at:0},{id:'b',label:'Nhiễu',group:'signals',at:0},{id:'c',label:'Ổn định C',group:'signals',at:0}]};
    const scene:any=compileFilterReflow({duration:6,visuals:[visual],behaviors:[{behavior:'filter-reflow',version:1,target:'objects',remove:['b'],at:1,duration:3}]});
    const final=renderToStaticMarkup(<Grouping visual={scene.visuals[0]} time={5} width={936} height={800}/>);
    const initial=renderToStaticMarkup(<Grouping visual={scene.visuals[0]} time={0.8} width={936} height={800}/>);
    const transform=(html:string,id:string)=>html.match(new RegExp(`data-object="${id}"[^>]*transform="([^"]+)"`))?.[1];
    expect(transform(final,'c')).toBeDefined();expect(transform(final,'c')).not.toEqual(transform(initial,'c'));
    expect(final).toContain('opacity="0"');
  });
  it('both table adapters use the same ID-bound ranks; legacy remains on its original evaluator',()=>{
    const v:any={at:0,rows:['a','b','c'].map(id=>({id,label:id,at:0,cells:[]})),items:[],type:'table',id:'t'};
    const scene:any=compileFilterReflow({duration:5,visuals:[v],behaviors:[{behavior:'filter-reflow',version:1,target:'t',remove:['b'],at:1,duration:3}]});
    expect(chartRows(scene.visuals[0],5)).toEqual(syntheticRows(scene.visuals[0],5));
    expect(chartRows(v,5).map(x=>x.rank)).toEqual([0,1,2]);expect(syntheticRows(v,5).map(x=>x.rank)).toEqual([0,1,2]);
  });
});
