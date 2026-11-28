import {expect,it} from 'vitest';
import {assertOpeningHeroGeometry,assertOpeningTitleGeometry,OPENING_HERO_LAYOUT as L} from '../src/templates/creative/illustrated-paper-clean/openingLayout';
const image={x:L.left,y:L.top,width:L.width,height:L.height};
const info={x:L.left,y:L.infoTop,width:L.width,height:L.infoHeight};
it('accepts a large landscape/square illustration above the information with subtitle space',()=>{
  for(const [w,h] of [[1536,1024],[1024,1024],[1500,600]])expect(()=>assertOpeningHeroGeometry(image,info,w,h)).not.toThrow();
});
it('rejects the actual 320x320 thumbnail and horizontal text-card arrangement',()=>{
  expect(()=>assertOpeningHeroGeometry({x:92,y:400,width:320,height:320},{x:452,y:400,width:500,height:320},1024,1024)).toThrow('too small');
  expect(()=>assertOpeningHeroGeometry(image,{...info,y:400},1536,1024)).toThrow('below');
});
it('rejects an apparently large box when contain fitting still makes the image tiny',()=>{
  expect(()=>assertOpeningHeroGeometry(image,info,300,1600)).toThrow('after contain');
  expect(()=>assertOpeningHeroGeometry(image,info,3000,200)).toThrow('after contain');
});
it('keeps the image on screen, information above subtitles and the source loaded',()=>{
  expect(()=>assertOpeningHeroGeometry({...image,x:300},info,1536,1024)).toThrow('safe frame');
  expect(()=>assertOpeningHeroGeometry(image,{...info,height:600},1536,1024)).toThrow('subtitles');
  expect(()=>assertOpeningHeroGeometry(image,info,0,0)).toThrow('loaded');
});
it('requires the image and each title line to be centered, without centering the information',()=>{
  const title={x:L.left,y:L.titleTop,width:L.width,height:L.titleHeight};
  const lines=[{x:140,y:L.titleTop,width:800,height:64.4},{x:290,y:L.titleTop+64.4,width:500,height:64.4}];
  expect(()=>assertOpeningTitleGeometry(title,lines,image)).not.toThrow();
  expect(()=>assertOpeningTitleGeometry(title,[{...lines[0],x:72}],image)).toThrow('Every opening title line');
  expect(()=>assertOpeningTitleGeometry({...title,y:500},lines,image)).toThrow('ABOVE');
  expect(()=>assertOpeningHeroGeometry({...image,x:60,width:864},info,1536,1024)).toThrow('horizontally centered');
});
it('rejects titles overflowing into the image and permits shorter second lines centered separately',()=>{
  const title={x:L.left,y:L.titleTop,width:L.width,height:L.titleHeight};
  expect(()=>assertOpeningTitleGeometry(title,[{x:100,y:244,width:880,height:80},{x:400,y:324,width:280,height:80}],image)).toThrow('fit above');
  expect(()=>assertOpeningTitleGeometry(title,[],image)).toThrow('measured lines');
});
