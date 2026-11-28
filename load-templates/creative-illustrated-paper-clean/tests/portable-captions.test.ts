import {describe,it,expect} from 'vitest';
// @ts-expect-error Packaged Node CLI module.
import {alignCaptions} from '../src/templates/creative/illustrated-paper-clean/caption-align.mjs';
describe('caption aligner shipped with the template',()=>{
  it('corrects words to the approved script without needing workflow scripts',()=>{
    const result=alignCaptions({duration:2,words:[{word:'thăng',start:0,end:.5},{word:'Cronbex-alpha',start:.5,end:1.5}],segments:[]},"thang Cronbach's Alpha");
    expect(result.timeline.words.map((w:any)=>w.word).join(' ')).toBe("thang Cronbach's Alpha");
    expect(result.report.verbatim).toBe(true);
  });
  it('retains critical mismatch details rather than hiding an incorrect number',()=>{
    let error:any;try{alignCaptions({duration:2,words:[{word:'124',start:.1,end:1}]},'123');}catch(e){error=e;}
    expect(error.details.issues[0]).toMatchObject({reference:'123',recognized:'124',start:.1});
  });
});
