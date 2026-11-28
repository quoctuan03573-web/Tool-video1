import {it,expect} from 'vitest';
import {readSketchHeight} from '../src/templates/creative/illustrated-paper-clean/intrinsicHeight';
const element=(height:number,connected=true,rects=1)=>({isConnected:connected,getClientRects:()=>({length:rects} as DOMRectList),offsetHeight:height,scrollHeight:height});
it('does not treat zero-size unmounted or hidden sequences as broken live content',()=>{
 expect(readSketchHeight(element(0,false),1100)).toBeNull();
 expect(readSketchHeight(element(0,true,0),1100)).toBeNull();
 expect(()=>readSketchHeight(element(0),1100)).toThrow('empty');
});
it('uses intrinsic scroll height, rounds outward and blocks overbudget active content',()=>{
 expect(readSketchHeight({...element(480),scrollHeight:728.5},1100)).toBe(729);
 expect(()=>readSketchHeight(element(1200),1100)).toThrow('budget');
});
