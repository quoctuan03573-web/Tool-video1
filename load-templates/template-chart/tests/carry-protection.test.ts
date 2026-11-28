import {test,expect} from 'vitest';
import {needsSequentialCarry} from '../../../src/templates/creative/template-chart/sceneLayout';
test('a shared object crossing a protected area uses a sequential transition',()=>{
 const content={x:72,y:340,width:936,height:1000};
 expect(needsSequentialCarry({x:72,y:250,width:936,height:1100},content)).toBe(true);
 expect(needsSequentialCarry({x:100,y:400,width:500,height:500},content)).toBe(false);
});
