import {spawnSync} from 'node:child_process';
import fs from 'node:fs';

/**
 * Proportional font-aware text width estimator (matches src/templates/shared/TextContainment.tsx).
 * Calibrated for Times New Roman, Segoe UI, Vietnamese diacritics, digits, and arrows (→).
 */
export function estimateTextWidthPx(text, {fontSize = 30, fontFamily = 'Times New Roman', fontWeight = 700} = {}) {
  const isBold = Number(fontWeight ?? 400) >= 600 || fontWeight === 'bold';
  const isSerif = /times|georgia|serif/i.test(fontFamily);
  const weightFactor = isBold ? 1.07 : 1.0;
  const familyFactor = isSerif ? 1.02 : 1.04;

  let units = 0;
  for (const ch of String(text ?? '')) {
    if (ch === ' ') units += 0.28;
    else if (/[ilIjt1.,:;!'|íìỉĩị]/.test(ch)) units += 0.34;
    else if (/[f r\-–()]/.test(ch)) units += 0.42;
    else if (/[mwMWÆŒĐĂÂÔƠƯ]/.test(ch)) units += 0.84;
    else if (/[→←↔⇒—%]/.test(ch)) units += 0.96;
    else if (/[A-ZÀÁẢÃẠÈÉẺẼẸÌÍỈĨỊÒÓỎÕỌÙÚỦŨỤỲÝỶỸỴ]/.test(ch)) units += 0.72;
    else if (/[0-9]/.test(ch)) units += 0.56;
    else units += 0.54;
  }
  return Math.ceil(units * fontSize * weightFactor * familyFactor * 1.06);
}

/**
 * Static Analytical SVG Text-to-Container Containment QA.
 * Detects hardcoded `<rect width="W" .../>` followed closely by `<text fontSize="S">literal</text>`
 * where the estimated rendered text width + minimum horizontal padding exceeds container width W.
 * Catches both user-reported bugs ("Bộ dữ liệu khảo sát" in width=260, "Tăng liên tục: 42 → 84 điểm" in width=290)
 * BEFORE full render.
 */
export function auditSvgTextContainment(sourceCode = '') {
  if (!sourceCode || typeof sourceCode !== 'string') {
    return {passed: false, status: 'NO_DATA', checkedPairs: 0, findings: [{severity: 'WARNING', code: 'CONTAINMENT_NO_DATA'}]};
  }

  const findings = [];
  let checkedPairs = 0;

  // 1. Inspect paired <rect ... width="W" .../> followed by <text ... fontSize="S" ...>literal</text>
  const pairRegex = /<rect\b([^>]*?)\bwidth=\{?["']?(\d+(?:\.\d+)?)["']?\}?([^>]*?)\/>\s*<text\b([^>]*?)>([^<{][^<]*)<\/text>/g;
  let match;
  while ((match = pairRegex.exec(sourceCode)) !== null) {
    const rectAttrs = `${match[1]} ${match[3]}`;
    const width = Number(match[2]);
    const textAttrs = match[4];
    const rawLabel = match[5].replace(/\s+/g, ' ').trim();
    if (!rawLabel || !Number.isFinite(width) || width <= 0) continue;

    // Skip full-stage backdrops or table shells
    if (width >= 600) continue;

    const fsMatch = /\bfontSize=\{?["']?(\d+(?:\.\d+)?)["']?\}?/.exec(textAttrs);
    const fontSize = fsMatch ? Number(fsMatch[1]) : 28;
    const fwMatch = /\bfontWeight=\{?["']?(\w+)["']?\}?/.exec(textAttrs);
    const fontWeight = fwMatch ? fwMatch[1] : 700;
    const ffMatch = /\bfontFamily=["']([^"']+)["']/.exec(textAttrs);
    const fontFamily = ffMatch ? ffMatch[1] : 'Times New Roman';
    const swMatch = /\bstrokeWidth=\{?["']?(\d+(?:\.\d+)?)["']?\}?/.exec(rectAttrs);
    const strokeWidth = swMatch ? Number(swMatch[1]) : 3;

    const estW = estimateTextWidthPx(rawLabel, {fontSize, fontFamily, fontWeight});
    const minPadX = 12;
    const availableInnerW = width - strokeWidth * 2;
    checkedPairs++;

    if (estW + minPadX > availableInnerW) {
      const overflowPx = Math.ceil(estW + minPadX - availableInnerW);
      findings.push({
        severity: 'ERROR',
        code: estW > availableInnerW ? 'SVG_TEXT_CONTAINER_OVERFLOW' : 'SVG_TEXT_INSUFFICIENT_PADDING',
        label: rawLabel,
        containerWidth: width,
        estimatedTextWidth: estW,
        overflowPx,
        fontSize,
        message: `SVG text "${rawLabel}" (est ${estW}px @ ${fontSize}px) exceeds container width ${width}px by ~${overflowPx}px.`,
      });
    }
  }

  // 2. Count FittedSvgBox usages (auto-contained by construction)
  const fittedMatches = sourceCode.match(/<FittedSvgBox\b/g) ?? [];
  checkedPairs += fittedMatches.length;

  const hasErrors = findings.some(f => f.severity === 'ERROR');
  return {
    passed: !hasErrors,
    status: hasErrors ? 'FAIL' : 'PASS',
    checkedPairs,
    findings,
  };
}

/**
 * Runtime DOM/SVG Containment QA over sampled Chromium frames.
 * Checks paired container box vs text box in viewport coordinates across motion states.
 */
export function auditDomContainmentPairs(pairs = [], {minPaddingPx = 4} = {}) {
  if (!Array.isArray(pairs) || pairs.length === 0) {
    return {passed: false, status: 'NO_DATA', checkedPairs: 0, findings: [{severity: 'WARNING', code: 'DOM_CONTAINMENT_NO_DATA'}]};
  }
  const findings = [];
  for (const p of pairs) {
    const t = p.textBox;
    const c = p.containerBox;
    if (!t || !c) continue;
    const padLeft = t.x - c.x;
    const padRight = (c.x + c.width) - (t.x + t.width);
    const padTop = t.y - c.y;
    const padBottom = (c.y + c.height) - (t.y + t.height);
    const minSide = Math.min(padLeft, padRight, padTop, padBottom);
    if (minSide < -1) {
      findings.push({
        severity: 'ERROR',
        code: 'RUNTIME_TEXT_OVERFLOW',
        label: p.label ?? '',
        role: p.role ?? 'unknown',
        frame: p.frame ?? null,
        overflowPx: Number(Math.abs(minSide).toFixed(1)),
        padding: {
          left: Number(padLeft.toFixed(1)),
          right: Number(padRight.toFixed(1)),
          top: Number(padTop.toFixed(1)),
          bottom: Number(padBottom.toFixed(1)),
        },
        message: `Text "${p.label}" overflows ${p.role ?? 'container'} by ${Math.abs(minSide).toFixed(1)}px at frame ${p.frame}.`,
      });
    } else if (minSide < minPaddingPx) {
      findings.push({
        severity: 'WARNING',
        code: 'RUNTIME_TIGHT_PADDING',
        label: p.label ?? '',
        role: p.role ?? 'unknown',
        frame: p.frame ?? null,
        minPaddingPx: Number(minSide.toFixed(1)),
        message: `Text "${p.label}" has tight padding (${minSide.toFixed(1)}px < ${minPaddingPx}px) at frame ${p.frame}.`,
      });
    }
  }
  const hasErrors = findings.some(f => f.severity === 'ERROR');
  return {
    passed: !hasErrors,
    status: hasErrors ? 'FAIL' : 'PASS',
    checkedPairs: pairs.length,
    findings,
  };
}

/**
 * Full-Video MP4 Primary Motion Coverage & Static-Window Analyzer.
 * Decodes actual rendered MP4 at 2 fps (180x320 gray8) via ffmpeg, masks out bottom subtitle zone
 * (y > 76%) and top edge margin (y < 12%), and measures frame-to-frame primary visual activity.
 */
export function analyzeMp4MotionCoverage(mp4Path, {sampleFps = 2, stallThresholdSec = 3.5, activityPixelThreshold = 0.0012} = {}) {
  if (!mp4Path || !fs.existsSync(mp4Path)) {
    return {ok: false, status: 'NO_DATA', reason: `Missing MP4: ${mp4Path}`};
  }
  const w = 180;
  const h = 320;
  const frameSize = w * h;
  const yStart = Math.floor(h * 0.12);
  const yEnd = Math.floor(h * 0.76);
  const regionPixels = w * (yEnd - yStart);

  const res = spawnSync(
    'ffmpeg',
    [
      '-v', 'error',
      '-i', mp4Path,
      '-vf', `fps=${sampleFps},scale=${w}:${h},format=gray`,
      '-f', 'rawvideo',
      'pipe:1',
    ],
    {maxBuffer: 256 * 1024 * 1024, windowsHide: true},
  );
  if (res.error || res.status !== 0) {
    return {ok: false, status: 'FAIL', reason: `ffmpeg decode failed: ${res.stderr?.toString() || res.error?.message}`};
  }

  const buf = res.stdout;
  const numFrames = Math.floor(buf.length / frameSize);
  if (numFrames < 2) {
    return {ok: false, status: 'NO_DATA', reason: 'Insufficient decoded frames'};
  }

  const dt = 1 / sampleFps;
  let activeIntervals = 0;
  let totalDiffSum = 0;
  const stallWindows = [];
  let stallStart = null;

  for (let f = 1; f < numFrames; f++) {
    const prevOff = (f - 1) * frameSize;
    const currOff = f * frameSize;
    let changed = 0;
    for (let y = yStart; y < yEnd; y++) {
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const diff = Math.abs(buf[currOff + rowOff + x] - buf[prevOff + rowOff + x]);
        if (diff >= 6) changed++;
      }
    }
    const ratio = changed / regionPixels;
    totalDiffSum += ratio;
    const isActive = ratio >= activityPixelThreshold;
    if (isActive) {
      activeIntervals++;
      if (stallStart !== null) {
        const dur = (f - 1) * dt - stallStart;
        if (dur >= stallThresholdSec) {
          stallWindows.push({startSec: Number(stallStart.toFixed(2)), endSec: Number(((f - 1) * dt).toFixed(2)), durationSec: Number(dur.toFixed(2))});
        }
        stallStart = null;
      }
    } else if (stallStart === null) {
      stallStart = (f - 1) * dt;
    }
  }
  if (stallStart !== null) {
    const endSec = (numFrames - 1) * dt;
    const dur = endSec - stallStart;
    if (dur >= stallThresholdSec) {
      stallWindows.push({startSec: Number(stallStart.toFixed(2)), endSec: Number(endSec.toFixed(2)), durationSec: Number(dur.toFixed(2))});
    }
  }

  const totalIntervals = numFrames - 1;
  const activeRatio = activeIntervals / totalIntervals;
  const maxStallSec = stallWindows.length ? Math.max(...stallWindows.map(s => s.durationSec)) : 0;

  return {
    ok: true,
    status: activeRatio >= 0.7 ? 'PASS' : 'WARNING',
    sampledFrames: numFrames,
    durationSec: Number((numFrames * dt).toFixed(2)),
    primaryActiveRatio: Number((activeRatio * 100).toFixed(1)),
    meanChangedPixelRatio: Number(((totalDiffSum / totalIntervals) * 100).toFixed(3)),
    maxStallSec,
    stallWindowCount: stallWindows.length,
    stallWindows: stallWindows.slice(0, 12),
  };
}

