import {describe,it,expect} from 'vitest';
import {assertCaptionFidelity} from '../src/templates/creative/illustrated-paper-clean/captionFidelity';
const captions=[{start:0,end:1,words:[{word:"Cronbach's",start:0,end:.5},{word:'Alpha',start:.5,end:1}]}];
describe('portable template subtitle fidelity',()=>{
  it('accepts exact approved text and rejects recognizer spelling',()=>{
    expect(()=>assertCaptionFidelity(captions,"Cronbach's Alpha")).not.toThrow();
    expect(()=>assertCaptionFidelity([{...captions[0],words:[{word:'Cronbex-alpha',start:0,end:1}]}],"Cronbach's Alpha")).toThrow('differs');
  });
  it('requires an approved script and complete captions',()=>{
    expect(()=>assertCaptionFidelity(captions)).toThrow('approvedScript');
    expect(()=>assertCaptionFidelity([],"Cronbach's Alpha")).toThrow('missing');
    expect(()=>assertCaptionFidelity(captions,"Cronbach's Alpha bị âm")).toThrow('differs');
  });
  it('preserves numbers and punctuation and rejects invalid timing',()=>{
    expect(()=>assertCaptionFidelity(captions,"Cronbach's Alpha.")).toThrow('differs');
    expect(()=>assertCaptionFidelity([{start:0,end:1,words:[{word:'124',start:0,end:1}]}],'123')).toThrow('differs');
    expect(()=>assertCaptionFidelity([{start:0,end:.8,words:captions[0].words}],"Cronbach's Alpha")).toThrow('timing');
  });
});
