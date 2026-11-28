// Exact lexical equivalents only. Never turn an arbitrary ASR guess into an
// approved word (e.g. "máy ồ" is NOT an alias for "Bio"). Shared with the package.
export const normalizeWord = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
const digits = {khong:'0',mot:'1',hai:'2',ba:'3',bon:'4',nam:'5',sau:'6',bay:'7',tam:'8',chin:'9'};
export const lexicalKey = s => {
  const n = normalizeWord(s);
  return ({cronbex:'cronbachs',cronbach:'cronbachs',cronbacks:'cronbachs',cronback:'cronbachs'})[n] ?? n;
};
export function numericSignature(s) {
  if (!/\d/.test(s)) return null;
  const n = s.normalize('NFKC').replace(/[−–]/g, '-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/(\d),(?=\d)/g, '$1.').replace(/[.,!?;:]+$/g, '').replace(/[^0-9.+%<>=/\-]/g, '');
  // Only redundant fractional zeroes are equivalent; signs, % and comparisons
  // remain significant. Never round values or collapse 1.5 into 15.
  return n.replace(/(\.\d*?[1-9])0+(?=%?$)/, '$1').replace(/\.0+(?=%?$)/, '');
}
export const numberSequence = text => [...text.matchAll(/(?:[<>]=?|[≤≥=])?\s*[+−–-]?\s*\d+(?:[.,]\d+)*(?:\s*%)?/g)].map(match => numericSignature(match[0]));
export function numericOperators(text) {
  // Include spoken numbers so a separately tokenized '-' cannot disappear
  // merely because ASR wrote the following number in Vietnamese words.
  const spoken=text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d')
    .replace(/\b(khong|mot|hai|ba|bon|nam|sau|bay|tam|chin)\b/g,word=>digits[word])
    .replace(/\b(am|duong)\s+(?=\d)/g,(_,sign)=>sign==='am'?'-':'+')
    .replace(/(\d)\s+phan\s+tram\b/g,'$1%');
  return numberSequence(spoken).flatMap(value=>value.match(/[<>=+%\-]/g)??[]);
}
const phrases = [
  [['standard','deviation'],'standarddeviation'], [['std','deviation'],'standarddeviation'],
  [['smart','pls'],'smartpls'], [['smart','pi','eo','et'],'smartpls'], [['straight','lining'],'straightlining'],
];
const termKey = key => ({stddeviation:'standarddeviation'})[key] ?? key;
function join(units, key) {
  return {...units[0], key, indices:units.flatMap(u=>u.indices), word:units.map(u=>u.word).join(' '), end:units.at(-1).end};
}
export function canonicalUnits(tokens) {
  const units = tokens.map((token,index)=>({...token, indices:[index], key:termKey(lexicalKey(token.word))}));
  const result=[];
  for(let i=0;i<units.length;) {
    const phrase=phrases.find(([keys])=>keys.every((key,j)=>units[i+j]?.key===key));
    if(phrase){result.push(join(units.slice(i,i+phrase[0].length),phrase[1]));i+=phrase[0].length;continue;}
    let j=i, sign='';
    if(['am','duong'].includes(units[j]?.key)){sign=units[j].key==='am'?'-':'+';j++;}
    const first=units[j];
    // Spoken single digits and decimals, not free-form number guessing.
    const value=first && (digits[first.key] ?? (/^\d+(?:[.,]\d+)?[.,!?;:]?$/.test(first.word) ? numericSignature(first.word) : null));
    if(value!==null && value!==undefined) {
      j++;let numeric=value;
      if(['phay','cham'].includes(units[j]?.key)) {
        let k=j+1, fraction='';
        while(k<units.length){const digit=digits[units[k].key] ?? (/^\d$/.test(units[k].key)?units[k].key:null);if(digit===null)break;fraction+=digit;k++;}
        if(fraction){numeric+='.'+fraction;j=k;}
      }
      if(units[j]?.key==='phan' && units[j+1]?.key==='tram'){numeric+='%';j+=2;}
      result.push(join(units.slice(i,j),'#'+numericSignature(sign+numeric)));i=j;continue;
    }
    const raw=units[i];
    const isNumeric=/^[\s(<>=≤≥+−–\-]*\d[\d.,\s%!?;:)<>+=−–\-]*$/.test(raw.word);
    result.push({...raw,key:isNumeric?'#'+numericSignature(raw.word):raw.key});i++;
  }
  return result;
}
