import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
const key = s => { const n = norm(s); return ({ cronbex: 'cronbachs', chromebex: 'cronbachs', groundpass: 'cronbachs', cronbach: 'cronbachs', cronbacks: 'cronbachs', cronback: 'cronbachs', mot: '1', hai: '2', ba: '3', bon: '4', tu: '4', nam: '5', spat: 'smart', cotler: 'kotler', cutler: 'kotler', xeo: 'sale', trai: 'chay', giua: 'duoi' })[n] ?? n; };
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
  const expanded = words.flatMap(w => {
    if (!Number.isFinite(w.start) || !Number.isFinite(w.end) || w.end < w.start) throw Error('Invalid STT word timing.');
    // Expand a recognized compound without dropping its original time interval.
    const parts = /^cron[^\s]*[-–]alpha[.,!?]?$/i.test(w.word)
      ? w.word.split(/[-–]/)
      : /^(\d+[.,]\d+)([a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9]+)$/i.test(w.word)
        ? [w.word.replace(/^(\d+[.,]\d+).*$/, '$1'), w.word.replace(/^\d+[.,]\d+/, '')]
        : [w.word];
    const weight = parts.reduce((n, s) => n + Array.from(s).length, 0); let cursor = w.start;
    return parts.map((word, i) => { const end = i === parts.length - 1 ? w.end : cursor + (w.end - w.start) * Array.from(word).length / weight; const result = { word, start: cursor, end }; cursor = end; return result; });
  }).filter(w => norm(w.word));
  const merged = [];
  for (let i = 0; i < expanded.length; i++) {
    const cur = expanded[i];
    const next = expanded[i + 1];
    if (next && norm(cur.word) === 'smart' && (norm(next.word) === 'pls' || norm(next.word) === 'bos')) {
      merged.push({ word: 'SmartPLS', start: cur.start, end: next.end });
      i++;
      continue;
    }
    if (next && norm(cur.word) === 'long' && norm(next.word) === 'string') {
      merged.push({ word: 'Longstring', start: cur.start, end: next.end });
      i++;
      continue;
    }
    if (next && norm(cur.word) === 'uta' && norm(next.word) === 'ut') {
      merged.push({ word: 'UTAUT', start: cur.start, end: next.end });
      i++;
      continue;
    }
    if (next && (norm(cur.word) === 'stress' || norm(cur.word) === 'straight') && norm(next.word) === 'lining') {
      merged.push({ word: 'straightlining', start: cur.start, end: next.end });
      i++;
      continue;
    }
    merged.push(cur);
  }
  return merged;
}
/** Script supplies spelling; STT supplies only alignment/timing. Not audio verification. */
export function alignCaptions(timeline, referenceText) {
  const source = captionTokens(referenceText), observed = observedWords(timeline.words ?? []);
  if (!source.length || !observed.length || source.length > 2500 || observed.length > 2500) throw Error('Need a nonempty script and word-level STT (maximum 2500 tokens).');
  const n = source.length, m = observed.length, dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), ops = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  for (let i = 1; i <= n; i++) { dp[i][0] = i; ops[i][0] = 1; } for (let j = 1; j <= m; j++) { dp[0][j] = j; ops[0][j] = 2; }
  for (let i = 1; i <= n; i++)for (let j = 1; j <= m; j++) {
    const a = key(source[i - 1]), b = key(observed[j - 1].word), cost = a === b ? 0 : .25 + .75 * distance(a, b) / Math.max(a.length, b.length, 1);
    const choices = [dp[i - 1][j - 1] + cost, dp[i - 1][j] + 1, dp[i][j - 1] + 1]; let op = 0; for (let k = 1; k < 3; k++)if (choices[k] < choices[op]) op = k; dp[i][j] = choices[op]; ops[i][j] = op;
  }
  const mapping = Array(n).fill(undefined), corrections = [], issues = []; let i = n, j = m, missing = 0, extra = 0, uncertain = 0;
  while (i || j) { const op = ops[i][j]; if (i && j && op === 0) { mapping[i - 1] = observed[j - 1]; const a = key(source[i - 1]), b = key(observed[j - 1].word); if (source[i - 1] !== observed[j - 1].word) corrections.push({ reference: source[i - 1], recognized: observed[j - 1].word, start: observed[j - 1].start }); if (a !== b && (distance(a, b) / Math.max(a.length, b.length, 1) > .5 || /^\d+$/.test(a) || /^\d+$/.test(b) || ['khong', 'am', 'duong', 'tang', 'giam'].includes(a))) { uncertain++; issues.push({ kind: 'uncertain', reference: source[i - 1], recognized: observed[j - 1].word, start: observed[j - 1].start, sourceIndex: i - 1 }); } i--; j--; } else if (i && (!j || op === 1)) { missing++; issues.push({ kind: 'missing', reference: source[i - 1], sourceIndex: i - 1 }); i--; } else { extra++; issues.push({ kind: 'extra', recognized: observed[j - 1].word, start: observed[j - 1].start, sourceIndex: i }); j--; } }
  if (missing || extra || uncertain) { const error = Error('Script/audio alignment differs too much or contains missing/extra/critical words. Review or regenerate audio; do not conceal a speech mismatch with corrected captions.'); error.details = { sourceTokens: n, observedTokens: m, missing, extra, uncertain, issues: issues.reverse().map(issue => ({ ...issue, context: source.slice(Math.max(0, issue.sourceIndex - 3), issue.sourceIndex + 4).join(' ') })) }; throw error; }
  const words = source.map((word, k) => ({ word, start: mapping[k].start, end: mapping[k].end }));
  for (let k = 1; k < words.length; k++)if (words[k].start < words[k - 1].start || words[k].end < words[k].start) throw Error('Nonmonotonic caption alignment.');
  const captions = []; let group = [];
  const flush = () => { if (group.length) { captions.push({ start: group[0].start, end: group[group.length - 1].end, words: group }); group = []; } };
  for (const word of words) {
    const previous = group[group.length - 1];
    const compound = previous && key(previous.word) === 'cronbachs' && key(word.word) === 'alpha';
    if (group.length && !compound && (group.length >= 7 || group.map(w => w.word).join(' ').length + word.word.length > 38 || word.start - previous.end > .55)) flush();
    group.push(word); if (/[.!?]$/.test(word.word)) flush();
  } flush();
  if (captions.flatMap(c => c.words).map(w => w.word).join(' ') !== source.join(' ')) throw Error('Caption fidelity verification failed.');
  const segments = (timeline.segments ?? []).map(s => ({ ...s, text: words.filter(w => ((w.start + w.end) / 2) >= s.start && ((w.start + w.end) / 2) < s.end).map(w => w.word).join(' ') }));
  return { timeline: { ...timeline, words, segments, captionSource: 'script', captions }, captions, report: { sourceTokens: n, observedTokens: m, missing, extra, uncertain, corrections: corrections.reverse(), verbatim: true } };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [timelinePath, scriptPath, modulePath] = process.argv.slice(2);
  if (!timelinePath || !scriptPath) throw Error('Usage: node scripts/caption-align.mjs <timeline.json> <script.json> [caption-module.ts]');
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
