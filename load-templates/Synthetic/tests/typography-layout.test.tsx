import {expect,test} from 'vitest';
import {wrapText} from '../../../src/templates/creative/synthetic/typography';

test('main and section titles keep Times New Roman even with a legacy handwriting cue',()=>{
 const heading='Bảng hỏi 70 câu = Tự hủy data?';
 for(const role of ['title','section'] as const){
  const title=wrapText(heading,936,role,text=>text.length*20,true);
  expect(title.font).toContain('"Times New Roman"');
  expect(title.font).not.toContain('Segoe Print');
  expect(title.lines.join(' ')).toBe(heading);
 }
});

import {intersects} from '../../../src/templates/creative/synthetic/validation';

test('label clearance rejects any positive text-object overlap',()=>{
 const rect=(left:number,top:number,right:number,bottom:number)=>({left,top,right,bottom}) as DOMRect;
 const graphic=rect(10,10,100,80);
 expect(intersects(rect(20,79.9,90,110),graphic,0)).toBe(true);
 expect(intersects(rect(20,80,90,110),graphic,0)).toBe(false);
 expect(intersects(rect(20,84,90,110),graphic,-6)).toBe(true);
});
