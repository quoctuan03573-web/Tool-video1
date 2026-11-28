const normalize = word =>
  String(word ?? '')
    .normalize('NFC')
    .toLocaleLowerCase('vi')
    .replace(/^[\p{P}]+|[\p{P}]+$/gu, '');

const defaultKeywords = [
  {text: "hệ số cronbach's alpha", color: 'teal'},
  {text: 'hệ số cronbach’s alpha', color: 'teal'},
  {text: 'cronbach alpha', color: 'teal'},
  {text: 'độ tin cậy', color: 'teal'},
  {text: 'phân tích nhân tố', color: 'teal'},
  {text: 'efa', color: 'amber'},
  {text: 'cfa', color: 'amber'},
  {text: 'spss', color: 'teal'},
  {text: 'smartpls', color: 'teal'},
  {text: 'amos', color: 'teal'},
  {text: 'htmt', color: 'amber'},
  {text: 'p-value', color: 'amber'},
  {text: 'r-square', color: 'amber'},
  {text: 'variance', color: 'amber'},
  {text: 'độ biến thiên', color: 'teal'},
  {text: 'độ phân tán', color: 'teal'},
  {text: 'giá trị ngoại lai', color: 'amber'},
  {text: 'outliers', color: 'amber'},
  {text: 'outlier', color: 'amber'},
  {text: 'dữ liệu thiếu', color: 'amber'},
  {text: 'làm sạch dữ liệu', color: 'teal'},
  {text: 'mô hình nghiên cứu', color: 'teal'},
  {text: 'quyết định mua hàng', color: 'teal'},
  {text: 'thương hiệu', color: 'amber'},
  {text: 'giá cả', color: 'amber'},
  {text: 'tăng trưởng', color: 'teal'},
];

const numeric = /^\d+(?:[.,]\d+)?%?[.!?,]?$/u;
const estimateWidth = text =>
  [...text.normalize('NFD').replace(/\p{M}/gu, '')].reduce(
    (width, c) => width + (/[iíl.,' ]/u.test(c) ? 12 : /[MW@]/u.test(c) ? 42 : 28),
    0,
  );

export function segmentSubtitles(words, options = {}) {
  const hints = [
    ...(options.keywords ?? []),
    ...(options.phrases ?? []).map(text => (typeof text === 'string' ? {text, color: 'teal'} : text)),
    ...defaultKeywords,
  ];
  const phrases = hints
    .map(hint => ({...hint, tokens: hint.text.trim().split(/\s+/u).map(normalize)}))
    .sort((a, b) => b.tokens.length - a.tokens.length);
  const tokens = words.map(word => normalize(word.word));
  const matches = new Map();
  for (let i = 0; i < words.length; ) {
    const hit = phrases.find(p => p.tokens.every((token, j) => token && tokens[i + j] === token));
    if (hit) {
      matches.set(i, hit);
      i += hit.tokens.length;
    } else i++;
  }
  const groups = [];
  for (let from = 0; from < words.length; ) {
    const phrase = matches.get(from);
    let to = from + (phrase?.tokens.length ?? 1);
    while (!phrase && !numeric.test(words[from].word) && to < words.length) {
      const previous = words[to - 1];
      const next = words[to];
      if (
        /[,.!?…;:]$/u.test(previous.word) ||
        next.start - previous.end >= 0.24 ||
        matches.has(to) ||
        numeric.test(next.word) ||
        to - from >= 6 ||
        next.end - words[from].start > 1.75 ||
        estimateWidth(
          words
            .slice(from, to + 1)
            .map(w => w.word)
            .join(' '),
        ) > 840
      )
        break;
      to++;
    }
    const selected = words.slice(from, to).map(word => ({
      ...word,
      ...(phrase?.color ? {color: phrase.color} : numeric.test(word.word) ? {color: 'amber'} : {}),
    }));
    const start = selected[0].start;
    const end = Math.min(words[to]?.start ?? Infinity, selected.at(-1).end);
    if (!(end > start)) throw Error('SUBTITLE_TIMING: unusable cue at word ' + (from + 1));
    groups.push({start, end, words: selected});
    from = to;
  }
  return groups;
}

