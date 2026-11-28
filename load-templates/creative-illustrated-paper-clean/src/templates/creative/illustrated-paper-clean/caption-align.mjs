import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertPaperTemplate } from './template-scope.mjs';
import {normalizeWord as norm, lexicalKey as key, numericSignature, numberSequence, numericOperators, canonicalUnits} from './caption-normalize.mjs';
export const captionTokens = text => {
  const tokens = []; let prefix = '';
  for (const token of text.normalize('NFC').trim().split(/\s+/)) {
    if (norm(token)) { tokens.push(prefix + token); prefix = ''; }
    else if (tokens.length) tokens[tokens.length - 1] += ' ' + token;
    else prefix += token + ' ';
  }
  return tokens;
};
function distance(a, b) { const row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let prev = row[0]; row[0] = i; for (let j = 1; j <= b.length; j++) { const old = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = old; } } return row[b.length]; }
function observedWords(words) {
  return words.flatMap(w => {
    if (!Number.isFinite(w.start) || !Number.isFinite(w.end) || w.end < w.start) throw Error('Invalid STT word timing.');
    // Expand a recognized compound without dropping its original time interval.
    const parts = /^cron[^\s]*[-–]alpha[.,!?]?$/i.test(w.word) ? w.word.split(/[-–]/)
      : /^(\d+[.,]\d+)([a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9]+)$/i.test(w.word) ? w.word.match(/^(\d+[.,]\d+)(.+)$/).slice(1)
      : w.word.trim().split(/\s+/);
    const weight = parts.reduce((n, s) => n + Array.from(s).length, 0); let cursor = w.start;
    return parts.map((word, i) => { const end = i === parts.length - 1 ? w.end : cursor + (w.end - w.start) * Array.from(word).length / weight; const result = { word, start: cursor, end }; cursor = end; return result; });
  }).filter(w => norm(w.word));
}
/** Script supplies spelling; STT supplies only alignment/timing. Not audio verification. */
export function alignCaptions(timeline, referenceText) {
  const originalSource = captionTokens(referenceText), rawObserved = observedWords(timeline.words ?? []);
  const sourceUnits = canonicalUnits(originalSource.map(word=>({word}))), observed = canonicalUnits(rawObserved);
  const source = sourceUnits.map(unit=>unit.word);
  if (!originalSource.length || !rawObserved.length || originalSource.length > 2500 || rawObserved.length > 2500) throw Error('Need a nonempty script and word-level STT (maximum 2500 tokens).');
  const n=source.length,m=observed.length;
  const dp=Array.from({length:n+1},()=>new Float64Array(m+1)),ops=Array.from({length:n+1},()=>new Uint8Array(m+1));
  for(let i=1;i<=n;i++){dp[i][0]=i;ops[i][0]=1;}
  for(let j=1;j<=m;j++){dp[0][j]=j;ops[0][j]=2;}
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
    const a=sourceUnits[i-1].key,b=observed[j-1].key;
    const cost=a===b?0:.25+.75*distance(a,b)/Math.max(a.length,b.length,1);
    const choices=[dp[i-1][j-1]+cost,dp[i-1][j]+1,dp[i][j-1]+1];
    let op=0;for(let k=1;k<3;k++)if(choices[k]<choices[op])op=k;
    dp[i][j]=choices[op];ops[i][j]=op;
  }
  const mapping=Array(n),corrections=[],equivalences=[],issues=[];
  const critical=new Set(['khong','chua','am','duong','tang','giam','tren','duoi','lon','nho']);
  let i=n,j=m,missing=0,extra=0,uncertain=0;
  while(i||j){
    const op=ops[i][j];
    if(i&&j&&op===0){
      const unit=sourceUnits[i-1],heard=observed[j-1],a=unit.key,b=heard.key;
      mapping[i-1]=heard;
      if(unit.word!==heard.word){
        const entry={reference:unit.word,recognized:heard.word,start:heard.start,end:heard.end};
        corrections.push(entry);if(a===b)equivalences.push(entry);
      }
      const numericChanged=a!==b&&(a.startsWith('#')||b.startsWith('#'));
      const criticalChanged=a!==b&&(critical.has(norm(unit.word))||critical.has(norm(heard.word)));
      if(numericChanged||criticalChanged||(a!==b&&distance(a,b)/Math.max(a.length,b.length,1)>.5)){
        uncertain++;issues.push({kind:'uncertain',reason:numericChanged?'numeric-sign-value-or-comparison':criticalChanged?'meaning-critical-word':'recognition-or-speech-mismatch',reference:unit.word,recognized:heard.word,start:heard.start,end:heard.end,sourceIndex:i-1});
      }
      i--;j--;
    }else if(i&&(!j||op===1)){
      missing++;issues.push({kind:'missing',reference:source[i-1],start:observed[j-1]?.end??observed[j]?.start,sourceIndex:i-1});i--;
    }else{
      extra++;issues.push({kind:'extra',recognized:observed[j-1].word,start:observed[j-1].start,end:observed[j-1].end,sourceIndex:Math.min(i,n-1)});j--;
    }
  }
  // Symbols may be separate punctuation tokens, so compare the unfiltered
  // numeric sequence as well. Grouped lexical matches never waive this check.
  const referenceNumbers=numberSequence(referenceText),rawNumbers=numberSequence((timeline.words??[]).map(w=>w.word).join(' '));
  if(referenceNumbers.length&&referenceNumbers.length===rawNumbers.length){
    const indices=source.flatMap((word,index)=>/\d/.test(word)?[index]:[]);
    referenceNumbers.forEach((expected,index)=>{
      const sourceIndex=indices[index]??0;
      const heard=mapping[sourceIndex];
      const spokenMarker=heard?.word.split(/\s+/).some(word=>['phan','tram','am','duong','phay','cham'].includes(norm(word)));
      const representedBySpokenUnit=spokenMarker&&sourceUnits[sourceIndex]?.key==='#'+expected&&heard?.key==='#'+expected&&numberSequence(heard.word).includes(rawNumbers[index]);
      if(expected!==rawNumbers[index]&&!representedBySpokenUnit&&!issues.some(issue=>issue.kind==='uncertain'&&issue.sourceIndex===sourceIndex)){
        uncertain++;issues.push({kind:'uncertain',reason:'numeric-sequence-including-separated-symbols',reference:expected,recognized:rawNumbers[index],start:mapping[sourceIndex]?.start,sourceIndex});
      }
    });
  }
  const expectedOperators=numericOperators(referenceText),heardOperators=numericOperators((timeline.words??[]).map(w=>w.word).join(' '));
  if(JSON.stringify(expectedOperators)!==JSON.stringify(heardOperators)){
    uncertain++;issues.push({kind:'uncertain',reason:'numeric-operator-sequence',reference:expectedOperators.join(' '),recognized:heardOperators.join(' '),sourceIndex:sourceUnits.findIndex(unit=>unit.key.startsWith('#'))<0?0:sourceUnits.findIndex(unit=>unit.key.startsWith('#'))});
  }
  if(missing||extra||uncertain){
    const error=Error('Script/audio alignment differs too much or contains missing/extra/critical words. Review or regenerate audio; do not conceal a speech mismatch with corrected captions.');
    error.details={alignerVersion:2,sourceTokens:originalSource.length,observedTokens:rawObserved.length,missing,extra,uncertain,equivalences:equivalences.reverse(),pronunciationVerified:false,
      issues:issues.reverse().map(issue=>{const sourceIndex=sourceUnits[issue.sourceIndex]?.indices[0]??0;return {...issue,sourceIndex,context:originalSource.slice(Math.max(0,sourceIndex-3),sourceIndex+4).join(' ')};})};
    throw error;
  }
  // One technical/numeric unit can span several source words. Distribute only
  // within its actual ASR interval; never invent timing for missing speech.
  const words=Array(originalSource.length);
  sourceUnits.forEach((unit,index)=>{
    const heard=mapping[index],total=unit.indices.reduce((sum,k)=>sum+Array.from(originalSource[k]).length,0);
    let cursor=heard.start;
    unit.indices.forEach((k,j)=>{const end=j===unit.indices.length-1?heard.end:cursor+(heard.end-heard.start)*Array.from(originalSource[k]).length/total;words[k]={word:originalSource[k],start:cursor,end};cursor=end;});
  });
  for (let k = 1; k < words.length; k++)if (words[k].start < words[k - 1].start || words[k].end < words[k].start) throw Error('Nonmonotonic caption alignment.');
  const captions = []; let group = [];
  const flush = () => { if (group.length) { captions.push({ start: group[0].start, end: group[group.length - 1].end, words: group }); group = []; } };
  for (const word of words) {
    const previous = group[group.length - 1];
    const compound = previous && key(previous.word) === 'cronbachs' && key(word.word) === 'alpha';
    if (group.length && !compound && (group.length >= 7 || group.map(w => w.word).join(' ').length + word.word.length > 38 || word.start - previous.end > .55)) flush();
    group.push(word); if (/[.!?]$/.test(word.word)) flush();
  } flush();
  if (captions.flatMap(c => c.words).map(w => w.word).join(' ') !== originalSource.join(' ')) throw Error('Caption fidelity verification failed.');
  const segments = (timeline.segments ?? []).map(s => ({ ...s, text: words.filter(w => ((w.start + w.end) / 2) >= s.start && ((w.start + w.end) / 2) < s.end).map(w => w.word).join(' ') }));
  return { timeline: { ...timeline, words, segments, captionSource: 'script', captions }, captions, report: { status: 'passed', alignerVersion: 2, sourceTokens: originalSource.length, observedTokens: rawObserved.length, missing, extra, uncertain, corrections: corrections.reverse(), equivalences: equivalences.reverse(), verbatim: true, pronunciationVerified: false, audioReviewNote: 'Caption spelling/alignment is not pronunciation verification. Listen to corrected terms, names, numbers and critical passages; do not claim the audio was checked from this report alone.' } };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [timelinePath, scriptPath, modulePath] = process.argv.slice(2);
  if (!timelinePath || !scriptPath) throw Error('Usage: node scripts/caption-align.mjs <timeline.json> <script.json> [caption-module.ts]');
  assertPaperTemplate(path.dirname(path.dirname(path.resolve(scriptPath))));
  if (/\.raw\.json$/i.test(timelinePath)) throw Error('Raw transcripts are read-only. Align a working timeline.json file, not timeline.raw.json.');
  const script = JSON.parse(fs.readFileSync(scriptPath, 'utf8')), timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));
  const raw = timelinePath.replace(/\.json$/, '.raw.json'); if (!fs.existsSync(raw)) fs.copyFileSync(timelinePath, raw);
  try {
    const result = alignCaptions(timeline, script.script.map(s => s.text).join(' '));
    fs.writeFileSync(timelinePath, JSON.stringify(result.timeline, null, 2) + '\n');
    fs.writeFileSync(timelinePath.replace(/\.json$/, '.caption-check.json'), JSON.stringify(result.report, null, 2) + '\n');
    if (modulePath) fs.writeFileSync(modulePath, 'export const CAPTIONS = ' + JSON.stringify(result.captions, null, 2) + ';\n');
    console.log(JSON.stringify({ verbatim: true, tokens: result.report.sourceTokens, corrections: result.report.corrections.length, missing: result.report.missing, extra: result.report.extra, uncertain: result.report.uncertain }));
  } catch (error) {
    if (error.details) {
      fs.writeFileSync(timelinePath.replace(/\.json$/, '.caption-check.json'), JSON.stringify({ status: 'review_required', verbatim: false, ...error.details }, null, 2) + '\n');
      for (const issue of error.details.issues.slice(0, 8)) console.error(JSON.stringify(issue));
    }
    console.error(error.message); process.exitCode = 1;
  }
}
