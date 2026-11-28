import {it,expect} from 'vitest';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {assertDataLayout,type DataLayoutSnapshot} from '../src/templates/creative/illustrated-paper-clean/dataLayout';
import {SurveyTable} from '../src/templates/creative/illustrated-paper-clean/SurveyTable';
const good:DataLayoutSnapshot={id:'survey',width:936,height:700,columns:[{id:'5',centers:[850,850,850],widths:[104,104,104]}],rounds:[{id:'answer',width:28,height:28,dx:0,dy:0}],cells:[{id:'question',fontSize:32,overflowX:0,overflowY:0}]};
it('accepts shared column geometry and round centered markers',()=>expect(()=>assertDataLayout(good)).not.toThrow());
it('rejects header/body drift and hard-coded selection offsets',()=>{
 expect(()=>assertDataLayout({...good,columns:[{id:'5',centers:[850,839,837],widths:[104,104,104]}]})).toThrow('header/body');
 expect(()=>assertDataLayout({...good,columns:[{id:'5',centers:[850,850],widths:[104,92]}]})).toThrow('inconsistent widths');
 expect(()=>assertDataLayout({...good,rounds:[{id:'answer',width:28,height:28,dx:-12,dy:0}]})).toThrow('off its cell center');
});
it('rejects stretched shapes and SVG/data transforms while allowing tiny pixel rounding',()=>{
 expect(()=>assertDataLayout({...good,rounds:[{id:'answer',width:18,height:28}]})).toThrow('stretched');
 expect(()=>assertDataLayout({...good,nonUniformScale:true})).toThrow('nonuniform');
 expect(()=>assertDataLayout({...good,stretchedSvg:true})).toThrow('preserveAspectRatio');
 expect(()=>assertDataLayout({...good,rounds:[{id:'answer',width:28.2,height:28}]})).not.toThrow();
});
it('rejects unreadable or clipped text and overlapping data labels',()=>{
 expect(()=>assertDataLayout({...good,cells:[{id:'head',fontSize:20,overflowX:0,overflowY:0}]})).toThrow('small text');
 expect(()=>assertDataLayout({...good,cells:[{id:'head',fontSize:32,overflowX:20,overflowY:0}]})).toThrow('overflows');
 expect(()=>assertDataLayout({...good,overflowY:30})).toThrow('allocated figure');
 expect(()=>assertDataLayout({...good,labels:[{id:'a',rect:{x:10,y:10,width:80,height:40}},{id:'b',rect:{x:70,y:20,width:80,height:40}}]})).toThrow('overlap');
});
it('uses one colgroup for all rows and geometric controls instead of variable emoji',()=>{
 const html=renderToStaticMarkup(React.createElement(SurveyTable,{id:'test',questions:['Nội dung dài cần xuống dòng','Hàng kế tiếp'],options:['1','2','3','4','5\n(Đồng ý)'],answers:[4,4],illustrative:true}));
 expect(html).toContain('<colgroup>');expect(html.match(/data-paper-round-mark/g)).toHaveLength(10);expect(html).not.toMatch(/🔘|⚪|right:32/);expect(html).toContain('không phải dữ liệu');
 expect(()=>renderToStaticMarkup(React.createElement(SurveyTable,{id:'test',questions:['A'],options:['1','2'],answers:[2],illustrative:false}))).toThrow('valid zero-based answer');
 expect(()=>renderToStaticMarkup(React.createElement(SurveyTable,{id:'test',questions:['A'],options:['1','2','3','4','5'],answers:[4],width:600,questionWidth:416,illustrative:true}))).toThrow('too dense');
});
