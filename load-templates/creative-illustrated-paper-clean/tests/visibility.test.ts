import {it,expect} from 'vitest';
import {exceedsClip} from '../src/templates/creative/illustrated-paper-clean/visibilityDOM';
it('detects an intrinsically valid table clipped by a smaller external sketch viewport',()=>{
 const table={left:72,right:1008,top:360,bottom:1060};
 expect(exceedsClip(table,{left:72,right:1008,top:360,bottom:840})).toBe(true);
 expect(exceedsClip(table,{left:72,right:1008,top:360,bottom:1100})).toBe(false);
});
it('checks the requested clip axes and allows pixel rounding without hiding whole rows',()=>{
 const content={left:0,right:936,top:0,bottom:700};
 expect(exceedsClip(content,{left:0,right:936,top:0,bottom:699})).toBe(false);
 expect(exceedsClip(content,{left:0,right:936,top:0,bottom:480},true,false)).toBe(false);
 expect(exceedsClip(content,{left:0,right:900,top:0,bottom:700},true,false)).toBe(true);
});
