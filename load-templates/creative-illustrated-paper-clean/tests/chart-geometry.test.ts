import {it,expect} from 'vitest';
import {segmentHitsRect} from '../src/templates/creative/illustrated-paper-clean/chartGeometryDOM';
it('detects vertical spikes and curved segments crossing real label bounds',()=>{
 const label={left:100,right:300,top:100,bottom:140};
 expect(segmentHitsRect({x:240,y:40},{x:240,y:260},label)).toBe(true);
 expect(segmentHitsRect({x:0,y:180},{x:400,y:80},label)).toBe(true);
 expect(segmentHitsRect({x:0,y:180},{x:400,y:180},label,4)).toBe(false);
});
it('does not confuse overlapping bounding boxes with an actual line crossing',()=>{
 expect(segmentHitsRect({x:0,y:0},{x:100,y:100},{left:70,right:90,top:10,bottom:30})).toBe(false);
 expect(segmentHitsRect({x:0,y:0},{x:100,y:100},{left:70,right:90,top:70,bottom:90})).toBe(true);
});
