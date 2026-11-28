import {describe,it,expect} from 'vitest';
// @ts-expect-error Local Node pipeline module.
import {alignCaptions,captionTokens} from '../scripts/caption-align.mjs';
describe('captions follow the approved script',()=>{
  it('corrects recognizer spelling and expands a compound without changing timing',()=>{
    const input={duration:3,segments:[{start:0,end:3,text:'thăng đo Cronbex-alpha'}],words:[{word:'thăng',start:0,end:.5},{word:'đo',start:.5,end:1},{word:'Cronbex-alpha',start:1,end:2}]};
    const result=alignCaptions(input,"thang đo Cronbach's Alpha");
    expect(result.timeline.words.map((w:any)=>w.word)).toEqual(['thang','đo',"Cronbach's",'Alpha']);
    expect(result.timeline.words[2].start).toBe(1);expect(result.timeline.words[3].end).toBe(2);
    expect(result.report.verbatim).toBe(true);expect(input.words[0].word).toBe('thăng');
    expect(result.captions.some((c:any)=>c.words.some((w:any)=>w.word==="Cronbach's")&&c.words.some((w:any)=>w.word==='Alpha'))).toBe(true);
  });
  it('preserves script punctuation, case and number notation',()=>{
    const words=['Biến','một','tăng','biến','hai','giảm'].map((word,i)=>({word,start:i,end:i+.8}));
    const result=alignCaptions({duration:6,segments:[],words},'Biến 1 tăng; biến 2 giảm.');
    expect(result.timeline.words.map((w:any)=>w.word).join(' ')).toBe('Biến 1 tăng; biến 2 giảm.');
    expect(captionTokens('X (-). Y')).toEqual(['X (-).','Y']);
  });
  it('rejects a different script instead of masking incorrect spoken content',()=>{
    expect(()=>alignCaptions({duration:3,words:['bán','nhà','ngay'].map((word,i)=>({word,start:i,end:i+.5}))},'kiểm định dữ liệu nghiên cứu')).toThrow('differs too much');
    expect(()=>alignCaptions({duration:0,words:[]},'abc')).toThrow('nonempty');
    expect(()=>alignCaptions({duration:3,words:[{word:'124',start:0,end:1}]},'123')).toThrow('critical');
    expect(()=>alignCaptions({duration:3,words:[{word:'biến',start:0,end:1}]},'biến quan sát')).toThrow('missing');
  });
  it('reports the actual word, context and time instead of only a generic failure',()=>{
    let error:any;
    try{alignCaptions({duration:3,words:[{word:'124',start:1.2,end:1.8}]},'123');}catch(e){error=e;}
    expect(error.details.uncertain).toBe(1);
    expect(error.details.issues[0]).toMatchObject({reference:'123',recognized:'124',start:1.2,context:'123'});
  });
});
