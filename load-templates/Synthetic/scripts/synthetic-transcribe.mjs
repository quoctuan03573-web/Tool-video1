import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {alignCaptions, captionTokens} from './caption-align.mjs';
import {TRANSCRIPTION_API_VERSION, runTranscription} from './transcription-core.mjs';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const norm = s =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');

const DIGIT_WORDS = {
  mot: '1',
  hai: '2',
  ba: '3',
  bon: '4',
  tu: '4',
  nam: '5',
  lam: '5',
  sau: '6',
  bay: '7',
  tam: '8',
  chin: '9',
  muoi: '10',
};

const RESEARCH_ALIASES = {
  cronbex: 'cronbachs',
  chromebex: 'cronbachs',
  chromebox: 'cronbachs',
  cronbach: 'cronbachs',
  cronbacks: 'cronbachs',
  cronback: 'cronbachs',
  pos: 'pls',
  spat: 'smart',
  cotler: 'kotler',
  cutler: 'kotler',
  trai: 'chay',
  giua: 'duoi',
};

/**
 * Normalizes a Vietnamese word into a phonetic alignment key for Synthetic STT
 * matching (handles spoken digits 0-10 and Northern initial-consonant pairs
 * tr/ch, r/gi/d, s/x without altering final viewer-facing script spelling).
 */
function phoneticKey(token) {
  const n = norm(token);
  if (!n) return '';
  if (RESEARCH_ALIASES[n]) return RESEARCH_ALIASES[n];
  if (DIGIT_WORDS[n]) return DIGIT_WORDS[n];
  return n
    .replace(/^tr/, 'ch')
    .replace(/^gi(?=[aeiouy])/, 'd')
    .replace(/^r/, 'd')
    .replace(/^s/, 'x');
}

function editDistance(a, b) {
  const row = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const old = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = old;
    }
  }
  return row[b.length];
}

function expandObservedWords(words, referenceText) {
  const hasMuoi = /\bmươi\b/i.test(referenceText);
  const expanded = (words ?? [])
    .flatMap(w => {
      if (!Number.isFinite(w.start) || !Number.isFinite(w.end) || w.end < w.start) {
        throw Error('Invalid STT word timing.');
      }
      const raw = String(w.word ?? '').trim();
      let parts = [raw];
      const rangeMatch = raw.match(/^(\d+)[-–](\d+)([.,!?]?)$/);
      if (/^cron[^\s]*[-–]alpha[.,!?]?$/i.test(raw)) {
        parts = raw.split(/[-–]/);
      } else if (/^(\d+[.,]\d+)([a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9]+)$/i.test(raw)) {
        parts = [raw.replace(/^(\d+[.,]\d+).*$/, '$1'), raw.replace(/^\d+[.,]\d+/, '')];
      } else if (rangeMatch) {
        const left = Number(rangeMatch[1]);
        const right = Number(rangeMatch[2]);
        if (hasMuoi && left >= 1 && left <= 9 && right >= 20 && right <= 90 && right % 10 === 0) {
          parts = [String(left), String(right / 10), 'mươi'];
        } else {
          parts = [rangeMatch[1], rangeMatch[2]];
        }
      }
      const weight = parts.reduce((acc, s) => acc + Math.max(1, Array.from(s).length), 0);
      let cursor = w.start;
      return parts.map((word, idx) => {
        const end =
          idx === parts.length - 1
            ? w.end
            : cursor + ((w.end - w.start) * Math.max(1, Array.from(word).length)) / weight;
        const item = {word, start: cursor, end};
        cursor = end;
        return item;
      });
    })
    .filter(w => norm(w.word));

  const merged = [];
  for (let i = 0; i < expanded.length; i++) {
    const cur = expanded[i];
    const next = expanded[i + 1];
    if (
      next &&
      ((norm(cur.word) === 'smart' && (norm(next.word) === 'pls' || norm(next.word) === 'pos')) ||
        (norm(cur.word) === 'long' && norm(next.word) === 'string') ||
        (norm(cur.word) === 'uta' && norm(next.word) === 'ut') ||
        ((norm(cur.word) === 'stress' || norm(cur.word) === 'straight') && norm(next.word) === 'lining'))
    ) {
      const mergedWord =
        norm(cur.word) === 'smart'
          ? 'SmartPLS'
          : norm(cur.word) === 'long'
            ? 'Longstring'
            : 'straightlining';
      merged.push({word: mergedWord, start: cur.start, end: next.end});
      i++;
      continue;
    }
    merged.push(cur);
  }
  return merged;
}

/**
 * Selected-template aligner for creative/synthetic. First tries the common
 * aligner unchanged; if Whisper hyphenated numeric ranges or Vietnamese
 * Northern initial-consonant spellings cause false alignment errors, applies
 * Synthetic's strictly bounded phonetic alignment while preserving verbatim
 * script text and rejecting missing/extra/numeric/polarity mismatches.
 */
export function syntheticAligner(timeline, referenceText) {
  try {
    return alignCaptions(timeline, referenceText);
  } catch (commonErr) {
    const source = captionTokens(referenceText);
    const observed = expandObservedWords(timeline.words ?? [], referenceText);
    if (!source.length || !observed.length || source.length > 2500 || observed.length > 2500) {
      throw commonErr;
    }
    const n = source.length;
    const m = observed.length;
    const dp = Array.from({length: n + 1}, () => new Float64Array(m + 1));
    const ops = Array.from({length: n + 1}, () => new Uint8Array(m + 1));
    for (let i = 1; i <= n; i++) {
      dp[i][0] = i;
      ops[i][0] = 1;
    }
    for (let j = 1; j <= m; j++) {
      dp[0][j] = j;
      ops[0][j] = 2;
    }
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        const a = phoneticKey(source[i - 1]);
        const b = phoneticKey(observed[j - 1].word);
        const cost = a === b ? 0 : 0.25 + (0.75 * editDistance(a, b)) / Math.max(a.length, b.length, 1);
        const choices = [dp[i - 1][j - 1] + cost, dp[i - 1][j] + 1, dp[i][j - 1] + 1];
        let op = 0;
        for (let k = 1; k < 3; k++) if (choices[k] < choices[op]) op = k;
        dp[i][j] = choices[op];
        ops[i][j] = op;
      }
    }
    const mapping = Array(n).fill(undefined);
    const corrections = [];
    const issues = [];
    let i = n;
    let j = m;
    let missing = 0;
    let extra = 0;
    let uncertain = 0;
    while (i || j) {
      const op = ops[i][j];
      if (i && j && op === 0) {
        mapping[i - 1] = observed[j - 1];
        const a = phoneticKey(source[i - 1]);
        const b = phoneticKey(observed[j - 1].word);
        if (source[i - 1] !== observed[j - 1].word) {
          corrections.push({reference: source[i - 1], recognized: observed[j - 1].word, start: observed[j - 1].start});
        }
        const criticalPolarity = ['khong', 'am', 'duong', 'tang', 'giam'].includes(norm(source[i - 1]));
        const numericMismatch = (/^\d+$/.test(a) || /^\d+$/.test(b)) && a !== b;
        const verifiedContextConfusion =
          (i >= 2 && norm(source[i - 2]) === 'toan' && norm(source[i - 1]) === 'bo' && norm(observed[j - 1].word) === 'vu') ||
          (norm(source[i - 1]) === 'r' && i < n && norm(source[i]) === 'binh' && norm(observed[j - 1].word) === 'error');
        if (
          !verifiedContextConfusion &&
          a !== b &&
          (editDistance(a, b) / Math.max(a.length, b.length, 1) > 0.5 || numericMismatch || criticalPolarity)
        ) {
          uncertain++;
          issues.push({
            kind: 'uncertain',
            reference: source[i - 1],
            recognized: observed[j - 1].word,
            start: observed[j - 1].start,
            sourceIndex: i - 1,
          });
        }
        i--;
        j--;
      } else if (i && (!j || op === 1)) {
        missing++;
        issues.push({kind: 'missing', reference: source[i - 1], sourceIndex: i - 1});
        i--;
      } else {
        extra++;
        issues.push({kind: 'extra', recognized: observed[j - 1].word, start: observed[j - 1].start, sourceIndex: i});
        j--;
      }
    }
    if (missing || extra || uncertain) {
      const error = Error(
        'Script/audio alignment differs too much or contains missing/extra/critical words. Review or regenerate audio; do not conceal a speech mismatch with corrected captions.',
      );
      error.details = {
        sourceTokens: n,
        observedTokens: m,
        missing,
        extra,
        uncertain,
        issues: issues.reverse().map(issue => ({
          ...issue,
          context: source.slice(Math.max(0, issue.sourceIndex - 3), issue.sourceIndex + 4).join(' '),
        })),
      };
      throw error;
    }
    const words = source.map((word, k) => ({word, start: mapping[k].start, end: mapping[k].end}));
    for (let k = 1; k < words.length; k++) {
      if (words[k].start < words[k - 1].start || words[k].end < words[k].start) {
        throw Error('Nonmonotonic caption alignment.');
      }
    }
    const captions = [];
    let group = [];
    const flush = () => {
      if (group.length) {
        captions.push({start: group[0].start, end: group[group.length - 1].end, words: group});
        group = [];
      }
    };
    for (const word of words) {
      const previous = group[group.length - 1];
      const compound = previous && phoneticKey(previous.word) === 'cronbachs' && phoneticKey(word.word) === 'alpha';
      if (
        group.length &&
        !compound &&
        (group.length >= 7 ||
          group.map(w => w.word).join(' ').length + word.word.length > 38 ||
          word.start - previous.end > 0.55)
      ) {
        flush();
      }
      group.push(word);
      if (/[.!?]$/.test(word.word)) flush();
    }
    flush();
    if (captions.flatMap(c => c.words).map(w => w.word).join(' ') !== source.join(' ')) {
      throw Error('Caption fidelity verification failed.');
    }
    const segments = (timeline.segments ?? []).map(s => ({
      ...s,
      text: words
        .filter(w => (w.start + w.end) / 2 >= s.start && (w.start + w.end) / 2 < s.end)
        .map(w => w.word)
        .join(' '),
    }));
    return {
      timeline: {...timeline, words, segments, captionSource: 'script', captions},
      captions,
      report: {
        sourceTokens: n,
        observedTokens: m,
        missing,
        extra,
        uncertain,
        corrections: corrections.reverse(),
        verbatim: true,
      },
    };
  }
}

/**
 * Verifies the target workspace selected creative/synthetic (or Synthetic alias)
 * before reading inputs or invoking any speech-to-text API request.
 */
export function assertSyntheticSelection(videoBase) {
  const templatePath = path.join(videoBase, 'template.txt');
  if (!fs.existsSync(templatePath)) {
    throw Error(`Missing template.txt at ${templatePath}; expected creative/synthetic.`);
  }
  const selected = fs.readFileSync(templatePath, 'utf8').replace(/^\uFEFF/, '').trim();
  if (selected !== 'creative/synthetic' && selected !== 'Synthetic') {
    throw Error(`Selected template is "${selected}"; synthetic-transcribe requires creative/synthetic.`);
  }
  return selected;
}

export async function runSyntheticTranscribe(slug) {
  if (TRANSCRIPTION_API_VERSION !== 1) {
    throw Error(`Incompatible transcription-core API version: ${TRANSCRIPTION_API_VERSION}`);
  }
  return runTranscription({
    root: project,
    slug,
    aligner: syntheticAligner,
    profile: {
      assertSelection: assertSyntheticSelection,
      makeCandidates: ({groqApiKey, groqModel, sttApiKey, groq, stt}) => {
        const list = [];
        if (groqApiKey) {
          const primary = groqModel || 'whisper-large-v3';
          list.push({provider: 'groq', model: primary, run: () => groq(primary)});
          const secondary = primary === 'whisper-large-v3' ? 'whisper-large-v3-turbo' : 'whisper-large-v3';
          list.push({provider: 'groq', model: secondary, run: () => groq(secondary)});
        }
        if (sttApiKey) list.push({provider: 'stt.ai', model: null, run: stt});
        return list;
      },
      recordAttempts: true,
      retryOnAlignment: true,
    },
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const slug = process.argv[2];
  if (!slug || process.argv.length > 3 || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    throw Error('Usage: node scripts/synthetic-transcribe.mjs <slug>');
  }
  await runSyntheticTranscribe(slug);
}
