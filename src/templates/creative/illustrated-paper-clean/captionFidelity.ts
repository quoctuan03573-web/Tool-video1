import type {PaperCaption} from './Paper';
const text=(value:string)=>value.normalize('NFC').replace(/\s+/g,' ').trim();
/** Check all caption text, not just the active frame or a glossary term. */
export function assertCaptionFidelity(captions:PaperCaption[],approvedScript?:string){
  if(!approvedScript?.trim())throw Error('IllustratedPaperLayout requires approvedScript when subtitles are enabled. Use the approved narration, never STT spelling.');
  if(!captions.length)throw Error('Approved-script captions are missing. Align them before rendering.');
  const rendered=captions.flatMap(c=>c.words).map(w=>w.word).join(' ');
  if(text(rendered)!==text(approvedScript))throw Error('Caption spelling/content differs from approvedScript. Regenerate captions from script; do not edit the script to match STT mistakes.');
  let previous=-Infinity;
  for(const c of captions){
    if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.end<=c.start||!c.words.length)throw Error('Invalid caption group timing.');
    for(const w of c.words){
      if(!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<previous||w.end<w.start||w.start<c.start-.001||w.end>c.end+.001)throw Error('Invalid/nonmonotonic caption word timing.');
      previous=w.start;
    }
  }
}
