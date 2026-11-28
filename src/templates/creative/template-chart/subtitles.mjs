const normalize = word => word.normalize('NFC').toLocaleLowerCase('vi').replace(/^[\p{P}]+|[\p{P}]+$/gu, '');
const defaults = ['trước tiên', 'chúng ta kiểm tra', "hệ số cronbach's alpha", 'hệ số cronbach’s alpha', 'cronbach alpha', 'độ tin cậy', 'phân tích nhân tố', 'dữ liệu bị thiếu', 'giá trị bất thường', 'mô hình phân tích', 'hệ số beta'];
const numeric = /^\d+[.,]\d+%?[.!?,]?$/u;
const estimateWidth = text => [...text.normalize('NFD').replace(/\p{M}/gu,'')].reduce((width,c)=>width+(/[iíl.,' ]/u.test(c)?12:/[MW@]/u.test(c)?42:28),0);

export function segmentSubtitles(words, options = {}) {
  const hints = [...(options.keywords ?? []), ...(options.phrases ?? []).map(text=>({text})), ...defaults.map(text=>({text}))];
  const phrases = hints.map(hint=>({...hint,tokens:hint.text.trim().split(/\s+/u).map(normalize)})).sort((a,b)=>b.tokens.length-a.tokens.length);
  const tokens=words.map(word=>normalize(word.word));
  const matches=new Map();
  for(let i=0;i<words.length;){
    const hit=phrases.find(p=>p.tokens.every((token,j)=>token&&tokens[i+j]===token));
    if(hit){matches.set(i,hit);i+=hit.tokens.length;}else i++;
  }
  const groups=[];
  for(let from=0;from<words.length;){
    const phrase=matches.get(from);
    let to=from+(phrase?.tokens.length??1);
    while(!phrase&&!numeric.test(words[from].word)&&to<words.length){
      const previous=words[to-1], next=words[to];
      if(/[,.!?…;:]$/u.test(previous.word)||next.start-previous.end>=.24||matches.has(to)||numeric.test(next.word)
        ||to-from>=5||next.end-words[from].start>1.65
        ||estimateWidth(words.slice(from,to+1).map(w=>w.word).join(' '))>820)break;
      to++;
    }
    const selected=words.slice(from,to).map(word=>({...word,...(phrase?.color?{color:phrase.color}:{})}));
    const start=selected[0].start,end=Math.min(words[to]?.start??Infinity,selected.at(-1).end);
    if(!(end>start))throw Error('SUBTITLE_TIMING: unusable cue at word '+(from+1));
    groups.push({start,end,words:selected});
    from=to;
  }
  return groups;
}
