import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {test,expect,vi} from 'vitest';
vi.mock('../../../src/templates/creative/template-chart/typography',()=>({wrapText:(text:string,width:number)=>({height:38,width,lines:[text],font:'700 32px Arial'}),measureText:(text:string)=>text.length*16,SvgLabel:({text}:any)=><text>{text}</text>}));
import {DataTable} from '../../../src/templates/creative/template-chart/Diagrams';
import type {Visual} from '../../../src/templates/creative/template-chart/types';
test('the table renderer honors exact static statistical values while count mode interpolates',()=>{
 const visual={id:'v',type:'table',at:0,items:[],columns:[{id:'p',label:'p',at:0}],rows:[{id:'r',label:'R',at:0,cells:[{column:'p',at:0,value:.4,numberMotion:'static',decimals:2,keyframes:[{at:1,duration:1,value:.7}]}]}]} as Visual;
 const draw=()=>renderToStaticMarkup(<DataTable visual={visual} time={1.25} width={936} height={300}/>);
 expect(draw()).toContain('data-number-value="0.70"');
 visual.rows![0].cells[0].numberMotion='count';
 expect(draw()).toContain('data-number-value="0.45"');
});
