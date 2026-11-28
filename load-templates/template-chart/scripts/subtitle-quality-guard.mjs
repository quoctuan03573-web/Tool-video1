/**
 * Shared Subtitle Quality Guard & Semantic Line-Breaking Engine (v1.0.0)
 *
 * Provides:
 * - WCAG 2.1 contrast calculation with alpha compositing & multi-stop gradient sampling
 * - Adaptive subtitle plate strategy (DIRECT_TEXT | LIGHT_PLATE | DARK_PLATE)
 * - Unicode grapheme-safe (Intl.Segmenter, NFC & NFD), word-boundary-safe, font-aware
 *   and semantic Vietnamese/English subtitle line breaking
 * - CapCut native draft subtitle parity validation
 *
 * Zero external dependencies. Used by Static Pre-Flight, Actual DOM QA, Contract Verify,
 * Template Factory, and CapCut Draft Validation.
 */

export const SUBTITLE_GUARD_VERSION = '1.1.0';

export const SUBTITLE_STRATEGIES = ['DIRECT_TEXT', 'LIGHT_PLATE', 'DARK_PLATE'];

export const SUBTITLE_PRESETS = {
  'academic-karaoke': {
    preset: 'academic-karaoke',
    backgroundTone: 'LIGHT_BACKGROUND',
    backgroundColor: '#F5F0DF',
    strategy: 'LIGHT_PLATE',
    fontFamily: 'Times New Roman',
    fontFile: 'timesbd.ttf',
    fontWeight: 700,
    fontSizePx: 46,
    fontSizeCapCut: 8.8,
    textColor: '#203239',
    highlightColor: '#006C65',
    highlightBgColor: '#F7D773',
    highlightBgAlpha: 0.78,
    plateColor: '#FFF9EB',
    plateAlpha: 0.94,
    karaokeMode: 'word', // 'word' (default) | 'phrase' (1-5 words) | 'off'
    phraseWindowMaxWords: 5,
    minContrastRatio: 4.5,
    graphemeSafe: true,
    wordBoundarySafe: true,
    semanticWrapping: true,
    fontAwareWrapping: true,
    maxLines: 2,
    maxLinesFallback: 3,
    maxWidthPx: 840,
    maxLineWidthRatio: 0.86,
    capcutTransformY: -0.68,
  },
};

export const SEVERITY = {
  CRITICAL: 'CRITICAL',
  MAJOR: 'MAJOR',
  MINOR: 'MINOR',
  WARNING: 'WARNING',
};

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('vi', {granularity: 'grapheme'})
    : null;

/**
 * Splits text into Unicode grapheme clusters safely (handles NFC, NFD, combining marks, emoji).
 */
export function splitGraphemes(text) {
  const str = String(text ?? '');
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(str), s => s.segment);
  }
  return Array.from(str);
}

/**
 * Parses hex (#RGB, #RRGGBB, #RRGGBBAA), rgb(), rgba(), or [r,g,b] (0..1 or 0..255) into {r,g,b,a} in 0..255 / 0..1.
 */
export function parseColor(input) {
  if (!input) return null;
  if (Array.isArray(input) && input.length >= 3) {
    const scale = input[0] <= 1 && input[1] <= 1 && input[2] <= 1 ? 255 : 1;
    return {
      r: Math.round(input[0] * scale),
      g: Math.round(input[1] * scale),
      b: Math.round(input[2] * scale),
      a: input.length >= 4 ? Number(input[3]) : 1,
    };
  }
  if (typeof input === 'object' && typeof input.r === 'number') {
    return {r: input.r, g: input.g, b: input.b, a: input.a ?? 1};
  }
  const s = String(input).trim().toLowerCase();
  if (s === 'transparent') return {r: 0, g: 0, b: 0, a: 0};
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (hex) {
    const h = hex[1];
    if (h.length === 3) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: 1,
      };
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }
  const rgba = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/);
  if (rgba) {
    return {
      r: Math.round(Number(rgba[1])),
      g: Math.round(Number(rgba[2])),
      b: Math.round(Number(rgba[3])),
      a: rgba[4] !== undefined ? Number(rgba[4]) : 1,
    };
  }
  return null;
}

/**
 * Alpha-composites foreground color over opaque background color.
 */
export function compositeOver(fg, bg) {
  const a = Math.max(0, Math.min(1, fg.a ?? 1));
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  };
}

/**
 * WCAG 2.1 relative luminance for sRGB {r, g, b} in 0..255.
 */
export function relativeLuminance({r, g, b}) {
  const toLinear = c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * WCAG 2.1 contrast ratio between two colors (supports alpha compositing of fg over bg).
 */
export function computeContrastRatio(fgInput, bgInput) {
  const fg = parseColor(fgInput);
  const bg = parseColor(bgInput);
  if (!fg || !bg) return null;
  const effBg = bg.a < 1 ? compositeOver(bg, {r: 255, g: 255, b: 255, a: 1}) : bg;
  const effFg = fg.a < 1 ? compositeOver(fg, effBg) : fg;
  const l1 = relativeLuminance(effFg);
  const l2 = relativeLuminance(effBg);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

/**
 * Evaluates subtitle readability contrast against solid, gradient, plated, or dynamic backgrounds.
 * Never returns PASS when background is dynamic/unknown without a verified opaque/composited plate.
 */
export function evaluateSubtitleContrast(spec = {}) {
  const {
    textColor,
    highlightColor = null,
    backgroundColor = null,
    backgroundStops = null,
    backgroundKind = 'solid', // 'solid' | 'gradient' | 'image' | 'video' | 'dynamic' | 'unknown'
    plateColor = null,
    plateAlpha = null,
    textOpacity = 1,
    minRatio = 4.5,
    criticalRatio = 3.0,
  } = spec;

  const parsedText = parseColor(textColor);
  if (!parsedText) {
    return {
      status: 'INSUFFICIENT_EVIDENCE',
      severity: SEVERITY.MAJOR,
      ratio: null,
      reason: 'Missing or unparseable subtitle textColor.',
    };
  }
  const effectiveText = {...parsedText, a: (parsedText.a ?? 1) * Math.max(0, Math.min(1, textOpacity))};

  const parsedPlate = plateColor ? parseColor(plateColor) : null;
  if (parsedPlate && plateAlpha !== null && plateAlpha !== undefined) {
    parsedPlate.a = Math.max(0, Math.min(1, Number(plateAlpha)));
  }

  // Determine candidate backgrounds at the subtitle region
  let bgSamples = [];
  if (Array.isArray(backgroundStops) && backgroundStops.length > 0) {
    bgSamples = backgroundStops.map(parseColor).filter(Boolean);
  } else if (backgroundColor) {
    const parsedBg = parseColor(backgroundColor);
    if (parsedBg) bgSamples = [parsedBg];
  }

  // If background is dynamic/image/video/unknown AND there is no near-opaque plate (>= 0.85), cannot certify PASS
  if (['image', 'video', 'dynamic', 'unknown'].includes(backgroundKind) && bgSamples.length === 0) {
    if (!parsedPlate || parsedPlate.a < 0.85) {
      return {
        status: 'INSUFFICIENT_EVIDENCE',
        severity: SEVERITY.MAJOR,
        ratio: null,
        reason: `Background kind "${backgroundKind}" cannot be certified without region pixel samples or an opaque subtitle plate (alpha >= 0.85).`,
        suggestedFix: 'Use LIGHT_PLATE or DARK_PLATE with alpha >= 0.90, or sample actual subtitle-band background pixels.',
      };
    }
    bgSamples = [parsedPlate];
  }

  if (bgSamples.length === 0) {
    return {
      status: 'INSUFFICIENT_EVIDENCE',
      severity: SEVERITY.MAJOR,
      ratio: null,
      reason: 'No background color or subtitle region samples provided.',
    };
  }

  // Composite plate over each background sample if present
  const effectiveBgs = bgSamples.map(bg => (parsedPlate && parsedPlate.a > 0 ? compositeOver(parsedPlate, bg) : bg));

  const ratios = effectiveBgs.map(bg => computeContrastRatio(effectiveText, bg));
  const minMeasuredRatio = Math.min(...ratios);

  let highlightRatio = null;
  if (highlightColor) {
    const parsedHi = parseColor(highlightColor);
    if (parsedHi) {
      const hiEff = {...parsedHi, a: (parsedHi.a ?? 1) * Math.max(0, Math.min(1, textOpacity))};
      highlightRatio = Math.min(...effectiveBgs.map(bg => computeContrastRatio(hiEff, bg)));
    }
  }

  const findings = [];
  if (minMeasuredRatio < criticalRatio) {
    findings.push({
      code: 'SUBTITLE_CONTRAST_CRITICAL',
      severity: SEVERITY.CRITICAL,
      message: `Subtitle contrast ${minMeasuredRatio}:1 is critically unreadable (minimum ${minRatio}:1 required).`,
      ratio: minMeasuredRatio,
    });
  } else if (minMeasuredRatio < minRatio) {
    findings.push({
      code: 'SUBTITLE_CONTRAST_LOW',
      severity: SEVERITY.MAJOR,
      message: `Subtitle contrast ${minMeasuredRatio}:1 is below required ${minRatio}:1.`,
      ratio: minMeasuredRatio,
    });
  }

  if (highlightRatio !== null && highlightRatio < minRatio) {
    findings.push({
      code: 'SUBTITLE_HIGHLIGHT_CONTRAST_LOW',
      severity: highlightRatio < criticalRatio ? SEVERITY.CRITICAL : SEVERITY.MAJOR,
      message: `Subtitle highlight contrast ${highlightRatio}:1 is below required ${minRatio}:1.`,
      ratio: highlightRatio,
    });
  }

  return {
    status: findings.length === 0 ? 'PASS' : 'FAIL',
    severity: findings[0]?.severity ?? null,
    ratio: minMeasuredRatio,
    highlightRatio,
    effectiveBackgrounds: effectiveBgs,
    findings,
  };
}

/**
 * Recommends an adaptive subtitle theme strategy (DIRECT_TEXT | LIGHT_PLATE | DARK_PLATE)
 * based on the template background luminance without forcing a single style across all templates.
 */
export function resolveAdaptiveSubtitlePolicy(bgColorHex, preferences = {}) {
  const bg = parseColor(bgColorHex) ?? {r: 245, g: 240, b: 223, a: 1};
  const lum = relativeLuminance(bg);
  const isLightBg = lum >= 0.45;

  if (preferences.preset === 'academic-karaoke' || (isLightBg && preferences.academicDefault === true)) {
    const base = SUBTITLE_PRESETS['academic-karaoke'];
    return {
      ...base,
      backgroundColor: bgColorHex ?? base.backgroundColor,
      strategy: preferences.strategy ?? base.strategy,
      fontFamily: preferences.fontFamily ?? base.fontFamily,
      fontWeight: preferences.fontWeight ?? base.fontWeight,
      fontSizePx: preferences.fontSizePx ?? base.fontSizePx,
      textColor: preferences.textColor ?? base.textColor,
      highlightColor: preferences.highlightColor ?? base.highlightColor,
      highlightBgColor: preferences.highlightBgColor ?? base.highlightBgColor,
      highlightBgAlpha: preferences.highlightBgAlpha ?? base.highlightBgAlpha,
      plateColor: (preferences.strategy ?? base.strategy) === 'LIGHT_PLATE' ? (preferences.plateColor ?? base.plateColor) : null,
      plateAlpha: (preferences.strategy ?? base.strategy) === 'LIGHT_PLATE' ? (preferences.plateAlpha ?? base.plateAlpha) : 0,
      karaokeMode: preferences.karaokeMode ?? base.karaokeMode,
      maxLines: preferences.maxLines ?? base.maxLines,
      maxLineWidthRatio: preferences.maxLineWidthRatio ?? base.maxLineWidthRatio,
    };
  }

  if (isLightBg) {
    const strategy = preferences.strategy ?? 'LIGHT_PLATE';
    const textColor = preferences.textColor ?? '#203239';
    const highlightColor = preferences.highlightColor ?? '#006C65';
    const plateColor = strategy === 'LIGHT_PLATE' ? (preferences.plateColor ?? '#FFF9EB') : null;
    const plateAlpha = strategy === 'LIGHT_PLATE' ? (preferences.plateAlpha ?? 0.94) : 0;
    return {
      preset: preferences.preset ?? 'light-adaptive',
      backgroundTone: 'LIGHT_BACKGROUND',
      strategy,
      textColor,
      highlightColor,
      plateColor,
      plateAlpha,
      karaokeMode: preferences.karaokeMode ?? 'off',
      minContrastRatio: 4.5,
      maxLines: preferences.maxLines ?? 2,
      maxLinesFallback: 3,
      maxLineWidthRatio: preferences.maxLineWidthRatio ?? 0.84,
      fontFamily: preferences.fontFamily ?? 'Be Vietnam Pro',
      fontSizePx: preferences.fontSizePx ?? 44,
      fontWeight: preferences.fontWeight ?? 700,
    };
  }

  const strategy = preferences.strategy ?? 'DARK_PLATE';
  return {
    preset: preferences.preset ?? 'dark-adaptive',
    backgroundTone: 'DARK_BACKGROUND',
    strategy,
    textColor: preferences.textColor ?? '#F8FAFC',
    highlightColor: preferences.highlightColor ?? '#38BDF8',
    plateColor: strategy === 'DARK_PLATE' ? (preferences.plateColor ?? '#0F172A') : null,
    plateAlpha: strategy === 'DARK_PLATE' ? (preferences.plateAlpha ?? 0.82) : 0,
    karaokeMode: preferences.karaokeMode ?? 'off',
    minContrastRatio: 4.5,
    maxLines: preferences.maxLines ?? 2,
    maxLinesFallback: 3,
    maxLineWidthRatio: preferences.maxLineWidthRatio ?? 0.84,
    fontFamily: preferences.fontFamily ?? 'Be Vietnam Pro',
    fontSizePx: preferences.fontSizePx ?? 44,
    fontWeight: preferences.fontWeight ?? 700,
  };
}

/**
 * Font-aware text width estimator for Vietnamese + English + statistical notation.
 * Accounts for font family width factor, font size, font weight, letter spacing,
 * and wide/narrow glyph classes (m/w/W/M vs i/l/t/punctuation, Vietnamese diacritics).
 */
export function measureTextWidthPx(text, metrics = {}) {
  const {
    fontFamily = 'Be Vietnam Pro',
    fontSizePx = 44,
    fontWeight = 700,
    letterSpacingPx = 0,
  } = metrics;

  const fam = String(fontFamily).toLowerCase();
  let familyScale = 0.56;
  if (fam.includes('times')) familyScale = 0.50;
  else if (fam.includes('be vietnam')) familyScale = 0.57;
  else if (fam.includes('mono') || fam.includes('consolas')) familyScale = 0.61;
  else if (fam.includes('arial') || fam.includes('inter') || fam.includes('segoe')) familyScale = 0.55;

  const weightScale = fontWeight >= 700 ? 1.05 : fontWeight >= 600 ? 1.02 : 1.0;
  const graphemes = splitGraphemes(String(text ?? '').normalize('NFC'));

  let units = 0;
  for (const g of graphemes) {
    const base = g.normalize('NFD')[0] || g;
    if (g === ' ') units += 0.30;
    else if (/[ilI1!.,;:'`|]/.test(base)) units += 0.32;
    else if (/[fjrt()\[\]\-\/]/.test(base)) units += 0.42;
    else if (/[mwMW@%#&]/.test(base)) units += 0.84;
    else if (/[A-ZĐÂĂÊÔƠƯ]/.test(base)) units += 0.68;
    else if (/[βασ²³≤≥≠×±]/.test(g)) units += 0.62;
    else units += 0.56;
  }

  const raw = units * fontSizePx * (familyScale / 0.56) * weightScale;
  const spacing = Math.max(0, graphemes.length - 1) * letterSpacingPx;
  return Number((raw + spacing).toFixed(1));
}

// Clause/conjunction tokens where starting a new line is semantically natural in Vietnamese & English
const CLAUSE_BREAK_BEFORE = new Set([
  'và', 'nhưng', 'hoặc', 'nếu', 'khi', 'để', 'với', 'trong', 'từ', 'đến', 'bằng', 'qua', 'theo', 'vì', 'nên', 'mà', 'còn',
  'and', 'but', 'or', 'when', 'with', 'from', 'to', 'via', 'using', 'while', 'where',
]);

// Tokens that strongly bind to the following token (avoid leaving dangling at end of line)
const NO_END_LINE_TOKENS = new Set([
  'là', 'của', 'các', 'những', 'một', 'sự', 'tính', 'độ', 'mức', 'hệ', 'biến', 'giả', 'mô', 'phân', 'kiểm',
  'the', 'a', 'an', 'of', 'in', 'on', 'for', 'to', 'by', 'is', 'are',
]);

function normalizeTokenList(text) {
  return String(text ?? '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

/**
 * Wraps subtitle text into grapheme-safe, word-boundary-safe, font-aware, semantically scored lines.
 * Guarantees:
 * - NEVER breaks inside a word/syllable or Unicode grapheme cluster.
 * - Prefers 1 or 2 lines; controlled 3-line fallback when text exceeds 2-line width budget.
 * - Preserves punctuation, Vietnamese diacritics (NFC/NFD), English/Vietnamese mixed terms, and stats (R², β, α, p-value).
 */
export function wrapSubtitleText(rawText, options = {}) {
  const {
    maxWidthPx = 860,
    maxLines = 2,
    maxLinesFallback = 3,
    fontFamily = 'Be Vietnam Pro',
    fontSizePx = 44,
    fontWeight = 700,
    letterSpacingPx = 0,
    protectedPhrases = [],
  } = options;

  const metrics = {fontFamily, fontSizePx, fontWeight, letterSpacingPx};
  const normalized = String(rawText ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return {lines: [], text: '', lineWidthsPx: [], overflow: false, needsSegmentSplit: false, score: 0};
  }

  const singleWidth = measureTextWidthPx(normalized, metrics);
  if (singleWidth <= maxWidthPx) {
    return {
      lines: [normalized],
      text: normalized,
      lineWidthsPx: [singleWidth],
      overflow: false,
      needsSegmentSplit: false,
      score: 100,
    };
  }

  const tokens = normalizeTokenList(normalized);
  if (tokens.length === 1) {
    // Single long token: NEVER break mid-word/mid-grapheme; flag overflow instead
    return {
      lines: [tokens[0]],
      text: tokens[0],
      lineWidthsPx: [singleWidth],
      overflow: singleWidth > maxWidthPx,
      needsSegmentSplit: false,
      score: 0,
    };
  }

  // Build protected phrase span boundaries (case-insensitive)
  const lowerTokens = tokens.map(t => t.toLowerCase().replace(/^[.,;:!?()[\]"'“”]+|[.,;:!?()[\]"'“”]+$/g, ''));
  const protectedSpans = [];
  for (const phrase of protectedPhrases) {
    const pToks = normalizeTokenList(phrase).map(t => t.toLowerCase());
    if (pToks.length < 2) continue;
    for (let i = 0; i <= lowerTokens.length - pToks.length; i++) {
      let match = true;
      for (let j = 0; j < pToks.length; j++) {
        if (lowerTokens[i + j] !== pToks[j]) {
          match = false;
          break;
        }
      }
      if (match) protectedSpans.push([i, i + pToks.length - 1]);
    }
  }

  const isInsideProtectedSpan = breakAfterIdx =>
    protectedSpans.some(([start, end]) => breakAfterIdx >= start && breakAfterIdx < end);

  // Evaluate 2-line candidates first (exact optimal semantic search over all word boundaries)
  let bestTwo = null;
  for (let i = 1; i < tokens.length; i++) {
    const l1 = tokens.slice(0, i).join(' ');
    const l2 = tokens.slice(i).join(' ');
    const w1 = measureTextWidthPx(l1, metrics);
    const w2 = measureTextWidthPx(l2, metrics);
    if (w1 > maxWidthPx || w2 > maxWidthPx) continue;

    let score = 100;
    // Penalize severe imbalance (mildly — never override semantic quality!)
    const ratio = Math.min(w1, w2) / Math.max(1, Math.max(w1, w2));
    score -= (1 - ratio) * 18;

    const prevToken = tokens[i - 1];
    const nextToken = tokens[i];
    const prevLower = lowerTokens[i - 1];
    const nextLower = lowerTokens[i];

    // Strong reward for breaking right after punctuation
    if (/[.,;:!?]$/.test(prevToken)) score += 26;
    // Reward breaking before natural Vietnamese/English clause starters
    if (CLAUSE_BREAK_BEFORE.has(nextLower)) score += 14;
    // Reward breaking right after "là" when introducing a construct/concept ("Biến trung gian là / Niềm tin thương hiệu")
    if (prevLower === 'là' && tokens.length - i >= 2) score += 22;
    // Penalize dangling 1-word orphan line 2 (unless punctuation ended line 1)
    if (tokens.length - i === 1 && !/[.,;:!?]$/.test(prevToken)) score -= 24;
    // Penalize leaving a bound determiner/preposition dangling at end of line 1
    if (NO_END_LINE_TOKENS.has(prevLower) && prevLower !== 'là') score -= 18;
    // Penalize splitting inside a capitalized proper/construct phrase (e.g. "Niềm tin thương hiệu", "Cronbach's Alpha")
    const prevCap = /^[A-ZĐÂĂÊÔƠƯ]/.test(prevToken);
    const nextCap = /^[A-ZĐÂĂÊÔƠƯ]/.test(nextToken);
    if (prevCap && nextCap && !/[.,;:!?]$/.test(prevToken)) score -= 20;
    // Penalize splitting between statistical symbol and its value ("β =", "p <", "R² =")
    if (/^[=<>≤≥±]$/.test(nextToken) || /^[=<>≤≥±]$/.test(prevToken) || /^(r²|r2|β|α|p|sig\.?)$/i.test(prevLower)) {
      score -= 28;
    }
    // Penalize breaking inside an explicitly protected phrase
    if (isInsideProtectedSpan(i - 1)) score -= 32;

    if (!bestTwo || score > bestTwo.score) {
      bestTwo = {lines: [l1, l2], text: `${l1}\n${l2}`, lineWidthsPx: [w1, w2], overflow: false, needsSegmentSplit: false, score: Number(score.toFixed(1))};
    }
  }

  if (bestTwo && maxLines >= 2) {
    return bestTwo;
  }

  // Controlled 3-line fallback (greedy + word-boundary safe, never splits inside a word)
  if (maxLinesFallback >= 3) {
    const lines = [];
    let current = [];
    for (const tok of tokens) {
      const candidate = [...current, tok].join(' ');
      if (current.length > 0 && measureTextWidthPx(candidate, metrics) > maxWidthPx) {
        lines.push(current.join(' '));
        current = [tok];
      } else {
        current.push(tok);
      }
    }
    if (current.length > 0) lines.push(current.join(' '));
    const lineWidthsPx = lines.map(l => measureTextWidthPx(l, metrics));
    const overflow = lineWidthsPx.some(w => w > maxWidthPx);
    return {
      lines,
      text: lines.join('\n'),
      lineWidthsPx,
      overflow,
      needsSegmentSplit: lines.length > maxLinesFallback,
      score: lines.length <= maxLinesFallback ? 68 : 20,
    };
  }

  return {
    lines: [normalized],
    text: normalized,
    lineWidthsPx: [singleWidth],
    overflow: true,
    needsSegmentSplit: true,
    score: 0,
  };
}

/**
 * Validates rendered/precomputed subtitle lines for:
 * - Mid-grapheme splitting (CRITICAL)
 * - Mid-word / mid-syllable Vietnamese splitting like "thương hi\nệu" (MAJOR)
 * - Line count overflow & width clipping (MAJOR)
 * - Semantic balance / awkward phrase break (MINOR / WARNING)
 */
export function validateSubtitleLines(renderedText, originalText = null, options = {}) {
  const {
    maxWidthPx = 860,
    maxLinesPreferred = 2,
    maxLinesHard = 3,
    fontFamily = 'Be Vietnam Pro',
    fontSizePx = 44,
    fontWeight = 700,
  } = options;

  const findings = [];
  const raw = String(renderedText ?? '');
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);

  // 1. Check mid-grapheme splitting: combining mark at start of line 2+
  for (let i = 1; i < lines.length; i++) {
    const firstChar = lines[i][0];
    if (firstChar && /\p{M}/u.test(firstChar)) {
      findings.push({
        code: 'SUBTITLE_MID_GRAPHEME_BREAK',
        severity: SEVERITY.CRITICAL,
        lineIndex: i,
        message: `Line ${i + 1} begins with a detached Unicode combining mark ("${lines[i].slice(0, 12)}").`,
      });
    }
  }

  // 2. Check mid-word / mid-syllable splitting against original text (e.g. "thương hi\nệu" vs "thương hiệu")
  if (originalText) {
    const origWords = normalizeTokenList(originalText);
    const renderedJoined = lines.join(' ');
    const renderedWords = normalizeTokenList(renderedJoined);
    if (renderedWords.length > origWords.length) {
      // Check if adjacent line boundary merges into an original word
      for (let i = 0; i < lines.length - 1; i++) {
        const lastTok = lines[i].split(/\s+/).at(-1) ?? '';
        const nextTok = lines[i + 1].split(/\s+/)[0] ?? '';
        const merged = (lastTok + nextTok).normalize('NFC');
        if (origWords.some(w => w.normalize('NFC') === merged)) {
          findings.push({
            code: 'SUBTITLE_MID_WORD_BREAK',
            severity: SEVERITY.MAJOR,
            lineIndex: i,
            message: `Word/syllable "${merged}" was illegally split across lines as "${lastTok}" / "${nextTok}".`,
          });
        }
      }
    }
  } else {
    // Heuristic mid-word split check when originalText is not supplied:
    // Vietnamese vowel-only fragment starting a line after an incomplete onset/rime (e.g. "hi" + "ệu", "val" + "ue")
    for (let i = 0; i < lines.length - 1; i++) {
      const lastTok = lines[i].split(/\s+/).at(-1) ?? '';
      const nextTok = lines[i + 1].split(/\s+/)[0] ?? '';
      if (/^[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]+$/i.test(lastTok) &&
          /^[ệụộợựàáảãạăâêôơư][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]{0,3}$/i.test(nextTok) &&
          nextTok.length <= 3 && !['ở', 'ô', 'ủ', 'ạ', 'à', 'ừ', 'ý', 'ít', 'ưu', 'ăn', 'ẩn', 'ảnh', 'âm', 'ấm'].includes(nextTok.toLowerCase())) {
        findings.push({
          code: 'SUBTITLE_MID_WORD_BREAK_SUSPECTED',
          severity: SEVERITY.MAJOR,
          lineIndex: i,
          message: `Suspected mid-word split across line break: "${lastTok}" / "${nextTok}".`,
        });
      }
    }
  }

  // 3. Width overflow & line count checks
  const metrics = {fontFamily, fontSizePx, fontWeight};
  const lineWidths = lines.map(l => measureTextWidthPx(l, metrics));
  for (let i = 0; i < lines.length; i++) {
    if (lineWidths[i] > maxWidthPx) {
      findings.push({
        code: 'SUBTITLE_LINE_OVERFLOW',
        severity: SEVERITY.MAJOR,
        lineIndex: i,
        message: `Line ${i + 1} width (${lineWidths[i]}px) exceeds safe container width (${maxWidthPx}px).`,
      });
    }
  }

  if (lines.length > maxLinesHard) {
    findings.push({
      code: 'SUBTITLE_EXCESSIVE_LINES',
      severity: SEVERITY.MAJOR,
      message: `Subtitle spans ${lines.length} lines (hard max ${maxLinesHard}). Split into timed segments.`,
    });
  } else if (lines.length > maxLinesPreferred) {
    findings.push({
      code: 'SUBTITLE_THREE_LINE_FALLBACK',
      severity: SEVERITY.WARNING,
      message: `Subtitle uses ${lines.length} lines (preferred max ${maxLinesPreferred}).`,
    });
  }

  const hasBlocking = findings.some(f => f.severity === SEVERITY.CRITICAL || f.severity === SEVERITY.MAJOR);
  return {
    status: hasBlocking ? 'FAIL' : 'PASS',
    lines,
    lineWidths,
    findings,
  };
}

/**
 * Validates CapCut native TextSegments inside draft_content.json against template subtitlePolicy.
 * Catches white-on-light CapCut native captions, mid-word splits, excessive lines, and unsafe Y positions.
 */
export function validateCapCutDraftSubtitles(draftContent, policy = {}) {
  const {
    backgroundColor = '#F5F0DF',
    minContrastRatio = 4.5,
    maxLinesHard = 3,
    subtitleSafeBandY = [1520, 1780],
    expectedWords = null,
  } = policy;

  const texts = draftContent?.materials?.texts ?? [];
  const findings = [];
  let checkedCount = 0;

  // Map text material id -> segment clip transform_y if present
  const segmentYByMat = new Map();
  for (const track of draftContent?.tracks ?? []) {
    if (track.type !== 'text') continue;
    for (const seg of track.segments ?? []) {
      const ty = seg?.clip?.transform?.y;
      if (seg.material_id && typeof ty === 'number') {
        segmentYByMat.set(seg.material_id, ty);
      }
    }
  }

  for (const mat of texts) {
    if (mat.type !== 'text') continue;
    let parsed;
    try {
      parsed = JSON.parse(mat.content);
    } catch {
      continue;
    }
    const text = String(parsed.text ?? '');
    if (!text.trim()) continue;
    checkedCount++;

    // Skip title track segments positioned near top (transform_y > 0.3)
    const ty = segmentYByMat.get(mat.id);
    const isCaption = ty === undefined || ty <= 0.1;
    if (!isCaption) continue;

    // 1. Check native text color contrast against plate or template background
    const style0 = parsed.styles?.[0];
    const fillRgb = style0?.fill?.content?.solid?.color;
    const plateHex = mat.background_color || null;
    const plateAlpha = plateHex ? (mat.background_alpha ?? 1.0) : 0;

    if (Array.isArray(fillRgb) && fillRgb.length >= 3) {
      const contrastRes = evaluateSubtitleContrast({
        textColor: fillRgb,
        backgroundColor,
        plateColor: plateHex,
        plateAlpha,
        minRatio: minContrastRatio,
      });
      if (contrastRes.status !== 'PASS') {
        findings.push({
          code: 'CAPCUT_SUBTITLE_CONTRAST_FAIL',
          severity: contrastRes.severity ?? SEVERITY.CRITICAL,
          materialId: mat.id,
          text: text.slice(0, 60),
          ratio: contrastRes.ratio,
          message: `CapCut native caption contrast ${contrastRes.ratio}:1 failed on background ${backgroundColor} (plate=${plateHex ?? 'none'}).`,
        });
      }
    }

    // 2. Check line wrapping integrity (mid-grapheme / mid-word / excessive lines)
    const wrapRes = validateSubtitleLines(text, expectedWords ? text.replace(/\n/g, ' ') : null, {
      maxLinesHard,
      maxWidthPx: 920,
      fontSizePx: 44,
    });
    for (const f of wrapRes.findings) {
      if (f.severity === SEVERITY.CRITICAL || f.severity === SEVERITY.MAJOR) {
        findings.push({
          code: `CAPCUT_${f.code}`,
          severity: f.severity,
          materialId: mat.id,
          text: text.slice(0, 60),
          message: f.message,
        });
      }
    }

    // 3. Check safe vertical band (CapCut transform_y: +1 top, -1 bottom; y_px = (1 - ty) * 960)
    if (typeof ty === 'number') {
      const centerY = Math.round((1 - ty) * 960);
      if (centerY < subtitleSafeBandY[0] - 80 || centerY > subtitleSafeBandY[1] + 80) {
        findings.push({
          code: 'CAPCUT_SUBTITLE_OUT_OF_SAFE_BAND',
          severity: SEVERITY.MAJOR,
          materialId: mat.id,
          message: `CapCut caption center y=${centerY}px outside safe band [${subtitleSafeBandY[0]}, ${subtitleSafeBandY[1]}].`,
        });
      }
    }
  }

  const hasBlocking = findings.some(f => f.severity === SEVERITY.CRITICAL || f.severity === SEVERITY.MAJOR);
  return {
    status: hasBlocking ? 'FAIL' : 'PASS',
    checkedCount,
    findings,
  };
}


/**
 * Builds word-synchronized karaoke subtitle segments from real narration alignment words.
 * - Uses ONLY real word-level timestamps (NEVER fabricates fake uniform word timing).
 * - Freezes grapheme-safe, word-boundary-safe, semantic line breaks once per segment
 *   using actual Times New Roman (or configured font) metrics so highlight transitions
 *   NEVER trigger line re-wrapping or layout shifts.
 */
export function buildKaraokeSubtitleTrack(wordsInput, options = {}) {
  const {
    maxWordsPerSegment = 6,
    maxWidthPx = 840,
    maxLines = 2,
    fontFamily = 'Times New Roman',
    fontSizePx = 46,
    fontWeight = 700,
    karaokeMode = 'word',
    phraseWindowSize = 2,
    preserveTimedTokens = false,
  } = options;

  const words = Array.isArray(wordsInput) ? wordsInput : [];
  if (words.length === 0) {
    return {alignmentPrecision: 'none', segments: []};
  }

  // Verify real word-level timestamps exist
  const hasRealWordTimes = words.every(
    w => typeof w.start === 'number' && typeof w.end === 'number' && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end >= w.start,
  );
  if (!hasRealWordTimes) {
    return {
      alignmentPrecision: 'segment-fallback',
      warning: 'Input lacks complete word-level timestamps; falling back to segment-level display without fake word splitting.',
      segments: [],
    };
  }

  // Segment words semantically respecting punctuation, speech pauses >= 0.30s, and 2-line width budget
  const rawGroups = [];
  let cur = [];
  const maxTotalWidth = maxWidthPx * maxLines * 0.88;
  for (const w of words) {
    const cand = [...cur, w];
    const candText = cand.map(x => String(x.word ?? x.text ?? '').normalize('NFC')).join(' ');
    const candW = measureTextWidthPx(candText, {fontFamily, fontSizePx, fontWeight});
    const gap = cur.length > 0 ? w.start - cur[cur.length - 1].end : 0;
    const prevPunct = cur.length > 0 && /[.,;:!?]$/.test(String(cur[cur.length - 1].word ?? cur[cur.length - 1].text ?? ''));
    if (cur.length > 0 && (cand.length > maxWordsPerSegment || candW > maxTotalWidth || (prevPunct && cur.length >= 3) || (gap >= 0.30 && cur.length >= 3))) {
      rawGroups.push(cur);
      cur = [w];
    } else {
      cur = cand;
    }
  }
  if (cur.length > 0) rawGroups.push(cur);

  const segments = rawGroups.map((grp, segIdx) => {
    const segId = `kseg-${String(segIdx + 1).padStart(3, '0')}`;
    const rawText = grp.map(x => String(x.word ?? x.text ?? '').normalize('NFC')).join(' ');
    if(preserveTimedTokens){
      const lines=[''],lineWidthsPx=[0],timedWords=[];
      grp.forEach((src,index)=>{
        const text=String(src.word??src.text??'').normalize('NFC');
        const width=measureTextWidthPx(text,{fontFamily,fontSizePx,fontWeight})+16;
        let li=lines.length-1;
        if(lines[li]&&lineWidthsPx[li]+width>maxWidthPx&&lines.length<maxLines){lines.push('');lineWidthsPx.push(0);li++;}
        lines[li]+=(lines[li]?' ':'')+text;lineWidthsPx[li]+=width;
        const next=grp[index+1];
        timedWords.push({id:`${segId}-w${index}`,text,start:src.start,end:Math.max(src.start,next?Math.min(src.end,next.start):src.end),segmentId:segId,lineIndex:li,wordIndex:index,highlightState:'upcoming'});
      });
      if(lineWidthsPx.some(w=>w>maxWidthPx))throw Error('Timed karaoke tokens exceed the measured line budget; reduce words per group without splitting a timed token.');
      return {id:segId,start:grp[0].start,end:grp.at(-1).end,text:lines.join('\n'),lines,lineWidthsPx,karaokeMode,phraseWindowSize:Math.max(1,Math.min(5,phraseWindowSize)),words:timedWords};
    }
    const wrapped = wrapSubtitleText(rawText, {maxWidthPx, maxLines, fontFamily, fontSizePx, fontWeight});
    const linesTokens = wrapped.lines.map(l => l.split(' ').filter(Boolean));

    // Map each real timed word to its frozen (lineIndex, wordIndexInLine)
    let cursor = 0;
    const timedWords = [];
    for (let li = 0; li < linesTokens.length; li++) {
      for (let wi = 0; wi < linesTokens[li].length; wi++) {
        const src = grp[cursor];
        if (!src) continue;
        const nextSrc = grp[cursor + 1];
        const endClamped = nextSrc ? Math.min(src.end, nextSrc.start) : src.end;
        timedWords.push({
          id: `${segId}-w${cursor}`,
          text: linesTokens[li][wi],
          start: Number(src.start.toFixed(4)),
          end: Number(Math.max(src.start, endClamped).toFixed(4)),
          segmentId: segId,
          lineIndex: li,
          wordIndex: cursor,
          highlightState: 'upcoming',
        });
        cursor++;
      }
    }

    return {
      id: segId,
      start: Number(grp[0].start.toFixed(4)),
      end: Number(grp[grp.length - 1].end.toFixed(4)),
      text: wrapped.text,
      lines: wrapped.lines,
      lineWidthsPx: wrapped.lineWidthsPx,
      karaokeMode,
      phraseWindowSize: Math.max(1, Math.min(5, phraseWindowSize)),
      words: timedWords,
    };
  });

  return {alignmentPrecision: 'word-level', segments};
}

/**
 * Resolves active word index(es) at a given narration timestamp timeSec.
 * In default 'word' mode, guarantees AT MOST 1 active word at any frame (no multi-word overlap).
 */
export function resolveActiveWordAtTime(segment, timeSec) {
  if (!segment || !Array.isArray(segment.words) || segment.words.length === 0) {
    return {activeIndices: [], activeWord: null};
  }
  const words = segment.words;
  let activeIdx = -1;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const nextStart = i + 1 < words.length ? words[i + 1].start : segment.end + 0.001;
    if (timeSec >= w.start && timeSec < nextStart) {
      activeIdx = i;
      break;
    }
  }
  if (activeIdx < 0) return {activeIndices: [], activeWord: null};

  if (segment.karaokeMode === 'phrase') {
    const win = Math.max(1, Math.min(5, segment.phraseWindowSize ?? 2));
    const bucketStart = Math.floor(activeIdx / win) * win;
    const indices = [];
    for (let k = bucketStart; k < Math.min(words.length, bucketStart + win); k++) indices.push(k);
    return {activeIndices: indices, activeWord: words[activeIdx]};
  }

  return {activeIndices: [activeIdx], activeWord: words[activeIdx]};
}

/**
 * Validates word-synchronized karaoke segments for timing monotonicity, non-overlap,
 * audio bounds, active-word contrast (>= 4.5:1), and zero mid-word/mid-grapheme breaks.
 */
export function validateKaraokeTiming(segments, options = {}) {
  const {
    audioDurationSec = null,
    textColor = '#203239',
    highlightColor = '#006C65',
    highlightBgColor = '#F7D773',
    highlightBgAlpha = 0.78,
    plateColor = '#FFF9EB',
    plateAlpha = 0.94,
    backgroundColor = '#F5F0DF',
  } = options;

  const findings = [];
  if (!Array.isArray(segments) || segments.length === 0) {
    findings.push({code: 'KARAOKE_NO_SEGMENTS', severity: SEVERITY.MAJOR, message: 'No karaoke segments provided.'});
    return {status: 'FAIL', findings};
  }

  // 1. Verify active-word text contrast against composited yellow highlight pill over cream plate
  const bgParsed = parseColor(backgroundColor);
  const plateParsed = parseColor(plateColor);
  const effPlate = plateParsed ? compositeOver({...plateParsed, a: plateAlpha}, bgParsed) : bgParsed;
  const hiBgParsed = parseColor(highlightBgColor);
  const effHighlightBg = hiBgParsed ? compositeOver({...hiBgParsed, a: highlightBgAlpha}, effPlate) : effPlate;
  const activeContrast = computeContrastRatio(highlightColor, effHighlightBg);
  if (activeContrast === null || activeContrast < 4.5) {
    findings.push({
      code: 'KARAOKE_ACTIVE_CONTRAST_LOW',
      severity: SEVERITY.MAJOR,
      ratio: activeContrast,
      message: `Active karaoke word contrast ${activeContrast}:1 on highlight pill is below 4.5:1.`,
    });
  }

  const baseContrast = computeContrastRatio(textColor, effPlate);
  if (baseContrast === null || baseContrast < 4.5) {
    findings.push({
      code: 'KARAOKE_BASE_CONTRAST_LOW',
      severity: SEVERITY.CRITICAL,
      ratio: baseContrast,
      message: `Base subtitle contrast ${baseContrast}:1 is below 4.5:1.`,
    });
  }

  // 2. Verify monotonic non-overlapping word timestamps & audio bounds
  let prevSegEnd = 0;
  for (const seg of segments) {
    if (seg.start < prevSegEnd - 0.005) {
      findings.push({code: 'KARAOKE_SEGMENT_OVERLAP', severity: SEVERITY.MAJOR, segmentId: seg.id, message: `Segment ${seg.id} overlaps previous segment.`});
    }
    if (audioDurationSec !== null && seg.end > audioDurationSec + 0.05) {
      findings.push({code: 'KARAOKE_EXCEEDS_AUDIO', severity: SEVERITY.MAJOR, segmentId: seg.id, message: `Segment ${seg.id} end (${seg.end}s) exceeds audio duration (${audioDurationSec}s).`});
    }
    let prevWordEnd = -1;
    for (const w of seg.words ?? []) {
      if (w.end < w.start) {
        findings.push({code: 'KARAOKE_INVALID_WORD_RANGE', severity: SEVERITY.CRITICAL, wordId: w.id, message: `Word "${w.text}" has end < start.`});
      }
      if (w.start < prevWordEnd - 0.002) {
        findings.push({code: 'KARAOKE_MULTI_WORD_OVERLAP', severity: SEVERITY.MAJOR, wordId: w.id, message: `Word "${w.text}" overlaps previous word timestamp.`});
      }
      prevWordEnd = w.end;
    }
    const wrapRes = validateSubtitleLines(seg.text, (seg.words ?? []).map(w => w.text).join(' '), {maxWidthPx: 860, fontFamily: 'Times New Roman', fontSizePx: 46});
    for (const wf of wrapRes.findings) {
      if (wf.severity === SEVERITY.CRITICAL || wf.severity === SEVERITY.MAJOR) {
        findings.push({...wf, segmentId: seg.id});
      }
    }
    prevSegEnd = seg.end;
  }

  const hasBlocking = findings.some(f => f.severity === SEVERITY.CRITICAL || f.severity === SEVERITY.MAJOR);
  return {
    status: hasBlocking ? 'FAIL' : 'PASS',
    activeContrastRatio: activeContrast,
    baseContrastRatio: baseContrast,
    segmentCount: segments.length,
    findings,
  };
}

/** Validate frozen karaoke lines against the original aligned stream. */
export function auditFrozenCaptionIntegrity(cues, alignedWords) {
  if (!cues.length || !alignedWords.length) return {status:'NO_DATA',checkedWords:0,findings:[]};
  const findings = [];
  const words = cues.flatMap(cue=>cue.words);
  const ids = new Set();
  for (const [index,cue] of cues.entries()) {
    const id = cue.id ?? index;
    if (ids.has(id) || !Number.isFinite(cue.start) || !Number.isFinite(cue.end) || cue.end<=cue.start ||
        index>0 && cue.start<=cues[index-1].start) findings.push({code:'INVALID_CAPTION_CUE',id});
    ids.add(id);
    const reconstructed = cue.lines.map((_,line)=>cue.words.filter(w=>(w.lineIndex??0)===line).map(w=>w.word).join(' '));
    const ordered = cue.words.every((w,i)=>Number.isInteger(w.lineIndex??0) && (w.lineIndex??0)>=0 &&
      (w.lineIndex??0)<cue.lines.length && (i===0 || (w.lineIndex??0)>=(cue.words[i-1].lineIndex??0)));
    if (!ordered || reconstructed.some((line,i)=>line!==cue.lines[i] || /\uFFFD/.test(line))) findings.push({code:'CAPTION_LINE_INTEGRITY',id});
  }
  const normalize = word=>String(word).normalize('NFC');
  if (words.length!==alignedWords.length || words.some((w,i)=>!alignedWords[i] ||
      normalize(w.word)!==normalize(alignedWords[i].word) || w.start!==alignedWords[i].start || w.end!==alignedWords[i].end)) {
    findings.push({code:'CAPTION_ALIGNMENT_INTEGRITY',renderedWords:words.length,sourceWords:alignedWords.length});
  }
  return {status:findings.length?'FAIL':'PASS',checkedWords:words.length,findings};
}
