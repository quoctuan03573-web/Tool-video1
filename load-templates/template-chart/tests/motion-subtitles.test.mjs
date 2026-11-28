import assert from 'node:assert/strict';
import test from 'node:test';
import {segmentSubtitles} from '../../../src/templates/creative/template-chart/subtitles.mjs';
import {measureRhythm,assertRhythm} from '../../../src/templates/creative/template-chart/rhythm.mjs';
import {stateAt} from '../../../src/templates/creative/template-chart/timing.mjs';

test('subtitle segmentation keeps grammar cues, exact spelling, quantitative tokens and keyword spans',()=>{
  const speech="Trước tiên, chúng ta kiểm tra. Hệ số Cronbach’s Alpha là 0,70.";
  const words=speech.split(' ').map((word,index)=>({word,start:index*.18,end:index*.18+.16}));
  const groups=segmentSubtitles(words,{keywords:[{text:'Hệ số Cronbach’s Alpha',color:'teal'}]});
  assert.deepEqual(groups.map(group=>group.words.length),[2,4,4,1,1]);
  assert.equal(groups.flatMap(group=>group.words.map(token=>token.word)).join(' '),speech);
  assert.ok(groups[2].words.every(word=>word.color==='teal'));
});

test('a timed hold explains a speech gap without introducing motion',()=>{
  const scene={id:'proof',start:0,duration:4,visuals:[{id:'chart',items:[{id:'bar',at:0,duration:1}]}]};
  assert.equal(measureRhythm({scenes:[scene]},[{word:'review',start:2}])[0].gaps[0].spokenWords,1);
  scene.director={holds:[{at:1,end:4,why:'Read the measured result'}]};
  assert.deepEqual(measureRhythm({scenes:[scene]})[0].gaps,[]);
});

test('retargeted eased values retain the exact endpoints and do not jump',()=>{
  const item={at:0,duration:0,value:.4,keyframes:[{at:1,duration:1,value:.7,ease:'smooth'}]};
  assert.equal(stateAt(item,.99).value,.4);
  assert.equal(stateAt(item,2).value,.7);
  assert.ok(stateAt(item,1.25).value<.475);
});

test('long narration over a static chart blocks completion; an explicit reading hold can pass',()=>{
 const scene={id:'explanation',start:0,duration:7,visuals:[{id:'chart',at:0,items:[{id:'value',at:0,duration:.5}]}]};
 const words=Array.from({length:12},(_,i)=>({word:'word'+i,start:1+i*.4}));
 assert.throws(()=>assertRhythm(measureRhythm({scenes:[scene]},words)),/STATIC_NARRATION_GAP/);
 scene.duration=4;
 scene.director={holds:[{at:.5,end:4,why:'Read the full coefficients table before the comparison'}]};
 assert.doesNotThrow(()=>assertRhythm(measureRhythm({scenes:[scene]},words)));
});

test('a long entrance fade cannot masquerade as semantic progression',()=>{
 const scene={id:'slow-fade',start:0,duration:10,visuals:[{id:'picture',at:0,duration:10,items:[]}]};
 const words=Array.from({length:12},(_,i)=>({word:'word',start:2+i*.5}));
 assert.throws(()=>assertRhythm(measureRhythm({scenes:[scene]},words)),/STATIC_NARRATION_GAP/);
});
