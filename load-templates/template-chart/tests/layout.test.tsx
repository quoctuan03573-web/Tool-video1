import {describe,it,expect,vi,beforeAll} from 'vitest';
import {wrapText} from '../../../src/templates/creative/template-chart/typography';
import {sceneLayout,groupingMetrics,tableMetrics} from '../../../src/templates/creative/template-chart/sceneLayout';
import {tickDecimals,valueDecimals} from '../../../src/templates/creative/template-chart/Charts';
import {CHART_STYLE} from '../../../src/templates/creative/template-chart/design';
import {PAPER_COLORS,PAPER_FONTS} from '../../../src/templates/creative/illustrated-paper-clean/tokens';
// Unit-test measurement double only. Render regression uses actual browser fonts.
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({font:'',measureText:(text:string)=>({width:[...text].length*18})})})}));
const text='quy trình logic toán học nghiêm ngặt';
const scene=(visuals:any[],theory:any[]=[])=>({id:'test',title:'Kiểm tra',start:0,duration:5,evidence:'illustrative' as const,visuals,theory});
const number=(id:string)=>({id,type:'number' as const,at:0,items:[{id:'n',label:'Alpha',at:0,value:.4}]});
describe('Measured text and region constraints',()=>{
 it('wraps at word boundaries, preserving Vietnamese words',()=>{const b=wrapText(text,210);expect(b.lines.join(' ')).toBe(text);expect(b.lines.flatMap(line=>line.split(' '))).toEqual(text.split(' '));expect(b.lines.some(line=>line.includes('nghiêm'))).toBe(true);});
 it('keeps decimal notation and statistical symbols verbatim',()=>{const t='Không có: 0.4 β ≥ 0.6';expect(wrapText(t,300).lines.join(' ')).toBe(t);});
 it('rejects oversized tokens instead of splitting or clipping',()=>expect(()=>wrapText('nghiêm',30)).toThrow('TEXT_TOKEN_OVERFLOW'));
 it('chooses distinct decimal tick labels',()=>{const d=tickDecimals(0,1);expect(Array.from({length:5},(_,i)=>(i/4).toFixed(d))).toEqual(['0.00','0.25','0.50','0.75','1.00']);});
 it('retains fractional data precision when decimals is omitted',()=>{const v=number('v');expect(valueDecimals(v.items[0],v)).toBe(1);expect(valueDecimals({...v.items[0],value:.567},v)).toBe(3);});
 it('keeps warm paper and reference ink and typography',()=>{expect(CHART_STYLE.paper).toBe('#F6EFDF');expect(CHART_STYLE.ink).toBe(PAPER_COLORS.ink);expect(CHART_STYLE.font).toBe(PAPER_FONTS.body);});
 it('separates title, visuals and explanations',()=>{const l=sceneLayout(scene([number('v')],[{id:'t',text,at:1,end:4}]));expect(l.title.y+l.title.height).toBeLessThan(l.visuals[0].y);expect(l.visuals[0].y+l.visuals[0].height).toBeLessThan(l.theory.y);});
 it('shares a lane for non-simultaneous visual cues',()=>{const l=sceneLayout(scene([{...number('a'),end:2},{...number('b'),at:2}]));expect(l.visuals[0]).toEqual(l.visuals[1]);});
 it('reflows simultaneous panels without intersection',()=>{const l=sceneLayout(scene([number('a'),number('b')]));expect(l.visuals[0].y+l.visuals[0].height).toBeLessThan(l.visuals[1].y);});
 it('ignores unsafe legacy pixel rectangles',()=>{const l=sceneLayout(scene([{...number('a'),x:0,y:0,width:1080,height:1900}]));expect(l.visuals[0].x).toBe(72);expect(l.visuals[0].width).toBe(936);});
 it('fails capacity clearly without shrinking the font',()=>{
  const visuals=Array.from({length:4},(_,n)=>({...number(String(n)),items:Array.from({length:4},(_,i)=>({id:String(i),label:'Nhãn số',at:0,value:i}))}));
  expect(()=>sceneLayout(scene(visuals))).toThrow('LAYOUT_CAPACITY');
 });
 it('supports four unequal groups with measured compact bins',()=>{const v={id:'efa',type:'grouping' as const,at:0,items:[{id:'x',label:'Q1',group:'g1',at:0}],groups:[1,2,3,4].map(i=>({id:'g'+i,label:'Nhóm '+i,at:0}))};const m=groupingMetrics(v,936);expect(m.columns).toBe(3);expect(m.height).toBeLessThan(800);});
});

it('reserves the final table row entrance offset inside the visual region',()=>{
 const table={id:'counts',type:'table' as const,at:0,items:[],columns:[{id:'n',label:'Count',at:0}],rows:[{id:'r',label:'After',at:1,cells:[{column:'n',at:1,value:45}]}]};
 const metrics=tableMetrics(table,936);
 expect(sceneLayout(scene([table])).visuals[0].height).toBeGreaterThanOrEqual(2*metrics.rowHeight+16);
});
