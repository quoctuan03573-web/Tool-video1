import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {
  SUBTITLE_PRESETS,
  resolveAdaptiveSubtitlePolicy,
  buildKaraokeSubtitleTrack,
  resolveActiveWordAtTime,
  validateKaraokeTiming,
} from './subtitle-quality-guard.mjs';
import {validateFinalCapCutDraft} from './shared-template-contract.mjs';
import {evaluateReadyGates, runTemplateFactory} from './template-factory.mjs';
import {runSyncCheck} from './sync-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(path.join(ROOT, 'package.json'));
const esbuild = req('esbuild');
const playwright = req('playwright');

const EVIDENCE_DIR = path.join(ROOT, 'reports/academic-karaoke-subtitle/evidence');
fs.mkdirSync(EVIDENCE_DIR, {recursive: true});

const chromePath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(p => fs.existsSync(p));

test('1. Word-level Karaoke Timing, Contrast (>=4.5:1), Segment Fallback & Phrase Mode', () => {
  const words = [
    {word: 'Hệ', start: 0.0, end: 0.25},
    {word: 'số', start: 0.25, end: 0.48},
    {word: 'xác', start: 0.48, end: 0.72},
    {word: 'định', start: 0.72, end: 0.96},
    {word: 'phương', start: 0.96, end: 1.24},
    {word: 'sai', start: 1.24, end: 1.52},
  ];
  const track = buildKaraokeSubtitleTrack(words, {fontFamily: 'Times New Roman', fontSizePx: 46, karaokeMode: 'word'});
  assert.equal(track.alignmentPrecision, 'word-level');
  assert.equal(track.segments.length, 1);
  const seg = track.segments[0];

  // Exactly 1 active word per timestamp, advancing in exact spoken order
  assert.equal(resolveActiveWordAtTime(seg, 0.10).activeWord.text, 'Hệ');
  assert.equal(resolveActiveWordAtTime(seg, 0.10).activeIndices.length, 1);
  assert.equal(resolveActiveWordAtTime(seg, 0.35).activeWord.text, 'số');
  assert.equal(resolveActiveWordAtTime(seg, 0.60).activeWord.text, 'xác');
  assert.equal(resolveActiveWordAtTime(seg, 0.85).activeWord.text, 'định');
  assert.equal(resolveActiveWordAtTime(seg, 1.10).activeWord.text, 'phương');
  assert.equal(resolveActiveWordAtTime(seg, 1.40).activeWord.text, 'sai');

  // Contrast & timing validation PASSES (base >= 12.6:1, active #006C65 on #F7D773@0.78 over #FFF9EB >= 4.75:1)
  const val = validateKaraokeTiming(track.segments, {audioDurationSec: 2.0});
  assert.equal(val.status, 'PASS', JSON.stringify(val.findings));
  assert.ok(val.baseContrastRatio >= 11.5);
  assert.ok(val.activeContrastRatio >= 4.5, `Expected active contrast >= 4.5, got ${val.activeContrastRatio}`);

  // Missing word timestamps -> explicit segment-fallback (NEVER fabricates fake word sync!)
  const fallback = buildKaraokeSubtitleTrack([{word: 'Hệ số'}]);
  assert.equal(fallback.alignmentPrecision, 'segment-fallback');

  // Phrase mode (1-5 words) supported cleanly
  const phraseTrack = buildKaraokeSubtitleTrack(words, {karaokeMode: 'phrase', phraseWindowSize: 2});
  const pRes = resolveActiveWordAtTime(phraseTrack.segments[0], 0.10);
  assert.deepEqual(pRes.activeIndices, [0, 1]);

  // Negative test: overlapping word timestamps caught as FAIL
  const badSeg = [{
    id: 'bad-1', start: 0, end: 1.0, text: 'Hệ số', lines: ['Hệ số'],
    words: [
      {id: 'w0', text: 'Hệ', start: 0.0, end: 0.6, lineIndex: 0, wordIndex: 0},
      {id: 'w1', text: 'số', start: 0.4, end: 0.9, lineIndex: 0, wordIndex: 1},
    ],
  }];
  const badVal = validateKaraokeTiming(badSeg, {audioDurationSec: 1.0});
  assert.equal(badVal.status, 'FAIL');
  assert.ok(badVal.findings.some(f => f.code === 'KARAOKE_MULTI_WORD_OVERLAP'));
});

test('2. Real Chromium Verification: Times New Roman, 0px Layout Shift, 1-Line & 2-Line Highlight, 4 Mandatory Scenes', async () => {
  const remotionShim = {
    name: 'remotion-shim',
    setup(build) {
      build.onResolve({filter: /^remotion$/}, () => ({path: 'remotion-shim', namespace: 'shim'}));
      build.onLoad({filter: /.*/, namespace: 'shim'}, () => ({
        contents: `
          import React from 'react';
          export const __S__ = { frame: 180, fps: 30, width: 1080, height: 1920, durationInFrames: 360 };
          export const useCurrentFrame = () => __S__.frame;
          export const useVideoConfig = () => ({ fps: __S__.fps, width: __S__.width, height: __S__.height, durationInFrames: __S__.durationInFrames });
          export const AbsoluteFill = ({style, children, ...rest}) => React.createElement('div', {style: {position: 'absolute', inset: 0, width: '100%', height: '100%', ...style}, ...rest}, children);
          export const interpolate = (input, inputRange, outputRange, opts = {}) => {
            let v = input;
            if ((opts.extrapolateLeft ?? 'extend') === 'clamp' && v < inputRange[0]) v = inputRange[0];
            if ((opts.extrapolateRight ?? 'extend') === 'clamp' && v > inputRange[inputRange.length - 1]) v = inputRange[inputRange.length - 1];
            for (let i = 0; i < inputRange.length - 1; i++) {
              const x0 = inputRange[i], x1 = inputRange[i + 1];
              if ((v >= x0 && v <= x1) || i === inputRange.length - 2) {
                const t = x1 === x0 ? 0 : (v - x0) / (x1 - x0);
                return outputRange[i] + t * (outputRange[i + 1] - outputRange[i]);
              }
            }
            return outputRange[0];
          };
          export const spring = () => 1;
        `,
        loader: 'js',
        resolveDir: ROOT,
      }));
    },
  };

  const entryCode = `
    import React from 'react';
    import {createRoot} from 'react-dom/client';
    import {__S__} from 'remotion';
    import {ResearchModelIntroFlowScene} from './src/templates/creative/research-model-intro-flow/ResearchModelIntroFlowScene';
    const root = createRoot(document.getElementById('app'));
    window.__RENDER_KARAOKE__ = async (scene, karaokeSegment, timeSec) => {
      __S__.frame = 220;
      root.render(React.createElement(ResearchModelIntroFlowScene, {scene, sceneIndex: 1, totalScenes: 5, karaokeSegment, globalTimeSec: timeSec}));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const sub = document.querySelector('[data-qa-id="academic-karaoke-subtitle"]');
      const stage = document.querySelector('[data-qa-id$="-stage"]');
      const ticker = document.querySelector('[data-qa-id$="-ticker"]');
      const cs = window.getComputedStyle(sub);
      const subRect = sub.getBoundingClientRect();
      const stageRect = stage ? stage.getBoundingClientRect() : null;
      const tickerRect = ticker ? ticker.getBoundingClientRect() : null;
      const wordEls = Array.from(sub.querySelectorAll('[data-qa-word-index]')).map(el => {
        const wcs = window.getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return {
          idx: Number(el.getAttribute('data-qa-word-index')),
          active: el.getAttribute('data-qa-word-active') === 'true',
          text: el.textContent,
          color: wcs.color,
          bg: wcs.backgroundColor,
          left: Math.round(r.left),
          top: Math.round(r.top),
          width: Math.round(r.width),
          height: Math.round(r.height),
        };
      });
      return {
        fontFamily: cs.fontFamily,
        fontWeight: cs.fontWeight,
        color: cs.color,
        activeCount: Number(sub.getAttribute('data-active-count')),
        activeWordText: sub.getAttribute('data-active-word-text'),
        subRect: {x: Math.round(subRect.left), y: Math.round(subRect.top), w: Math.round(subRect.width), h: Math.round(subRect.height)},
        stageBottom: stageRect ? Math.round(stageRect.bottom) : 0,
        tickerBottom: tickerRect ? Math.round(tickerRect.bottom) : 0,
        words: wordEls,
      };
    };
  `;

  const built = await esbuild.build({
    stdin: {contents: entryCode, resolveDir: ROOT, loader: 'tsx'},
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic',
    plugins: [remotionShim], define: {'process.env.NODE_ENV': '"production"'}, logLevel: 'silent',
  });

  const spssPlan = JSON.parse(fs.readFileSync(path.join(ROOT, 'videos/2026-11-23-rmif-spss-quality-fix/config/pilot-plan.json'), 'utf8'));
  const plsPlan = JSON.parse(fs.readFileSync(path.join(ROOT, 'videos/2026-11-23-rmif-smartpls-quality-fix/config/pilot-plan.json'), 'utf8'));

  // 1-line karaoke segment ("Hệ số xác định phương sai")
  const seg1 = buildKaraokeSubtitleTrack([
    {word: 'Hệ', start: 0.0, end: 0.3},
    {word: 'số', start: 0.3, end: 0.6},
    {word: 'xác', start: 0.6, end: 0.9},
    {word: 'định', start: 0.9, end: 1.2},
    {word: 'phương', start: 1.2, end: 1.5},
    {word: 'sai', start: 1.5, end: 1.8},
  ], {fontFamily: 'Times New Roman', fontSizePx: 46}).segments[0];

  // 2-line karaoke segment ("Biến trung gian là / Niềm tin thương hiệu")
  const seg2 = buildKaraokeSubtitleTrack([
    {word: 'Biến', start: 0.0, end: 0.3},
    {word: 'trung', start: 0.3, end: 0.6},
    {word: 'gian', start: 0.6, end: 0.9},
    {word: 'là', start: 0.9, end: 1.2},
    {word: 'Niềm', start: 1.2, end: 1.5},
    {word: 'tin', start: 1.5, end: 1.8},
    {word: 'thương', start: 1.8, end: 2.1},
    {word: 'hiệu', start: 2.1, end: 2.4},
  ], {fontFamily: 'Times New Roman', fontSizePx: 46, maxWidthPx: 620, maxWordsPerSegment: 8}).segments[0];

  const browser = await playwright.chromium.launch({headless: true, executablePath: chromePath, args: ['--no-sandbox', '--disable-gpu']});
  try {
    const page = await browser.newPage({viewport: {width: 1080, height: 1920}});
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0;padding:0;}html,body,#app{width:1080px;height:1920px;overflow:hidden;}</style></head><body><div id="app"></div></body></html>`);
    await page.addScriptTag({content: built.outputFiles[0].text});

    // Step through "Hệ" (0.15s), "số" (0.45s), "xác" (0.75s) — assert ZERO layout shift & exact colors!
    const sceneIntroModel = plsPlan.scenes[1]; // mediation model build
    const r0 = await page.evaluate(({sc, seg, t}) => window.__RENDER_KARAOKE__(sc, seg, t), {sc: sceneIntroModel, seg: seg1, t: 0.15});
    await page.screenshot({path: path.join(EVIDENCE_DIR, 'karaoke_01_word_he.png')});
    const r1 = await page.evaluate(({sc, seg, t}) => window.__RENDER_KARAOKE__(sc, seg, t), {sc: sceneIntroModel, seg: seg1, t: 0.45});
    await page.screenshot({path: path.join(EVIDENCE_DIR, 'karaoke_02_word_so.png')});
    const r2 = await page.evaluate(({sc, seg, t}) => window.__RENDER_KARAOKE__(sc, seg, t), {sc: sceneIntroModel, seg: seg1, t: 0.75});
    await page.screenshot({path: path.join(EVIDENCE_DIR, 'karaoke_03_word_xac.png')});

    // Assert Times New Roman is actually used, dark navy default, teal active, 1 active word, 0 overlap
    assert.ok(r0.fontFamily.toLowerCase().includes('times new roman'), `Expected Times New Roman, got ${r0.fontFamily}`);
    assert.equal(r0.color, 'rgb(32, 50, 57)');
    assert.equal(r0.activeCount, 1);
    assert.equal(r0.activeWordText, 'Hệ');
    assert.equal(r0.words[0].color, 'rgb(0, 108, 101)');
    assert.equal(r0.words[1].color, 'rgb(32, 50, 57)');
    assert.equal(r1.activeWordText, 'số');
    assert.equal(r2.activeWordText, 'xác');
    assert.ok(r0.subRect.y > r0.stageBottom + 100, 'Subtitle must not overlap model stage');
    assert.ok(r0.subRect.y > r0.tickerBottom + 40, 'Subtitle must not overlap ticker');

    // Assert ZERO layout shift across all words when active word moves from 0 -> 1 -> 2!
    for (let i = 0; i < r0.words.length; i++) {
      assert.equal(r1.words[i].left, r0.words[i].left, `Word ${i} shifted horizontally on highlight change`);
      assert.equal(r1.words[i].top, r0.words[i].top, `Word ${i} shifted vertically on highlight change`);
      assert.equal(r2.words[i].left, r0.words[i].left, `Word ${i} shifted horizontally on highlight change 2`);
      assert.equal(r2.words[i].top, r0.words[i].top, `Word ${i} shifted vertically on highlight change 2`);
    }

    // 2-line karaoke check + capture all 4 mandatory scene types!
    // Scene A: Multi-variable model (3 IV -> 1 DV) with 2-line karaoke on line 2 word ("thương")
    const rMulti = await page.evaluate(({sc, seg, t}) => window.__RENDER_KARAOKE__(sc, seg, t), {sc: spssPlan.scenes[1], seg: seg2, t: 1.95});
    await page.screenshot({path: path.join(EVIDENCE_DIR, 'karaoke_04_two_line_multi_iv.png')});
    assert.equal(rMulti.activeCount, 1);
    assert.equal(rMulti.activeWordText, 'thương');
    assert.equal(rMulti.words[6].active, true);
    assert.ok(rMulti.subRect.y > rMulti.stageBottom + 100);

    // Scene B: SPSS analysis scene
    await page.evaluate(({sc, seg, t}) => window.__RENDER_KARAOKE__(sc, seg, t), {sc: spssPlan.scenes[3], seg: seg1, t: 1.05});
    await page.screenshot({path: path.join(EVIDENCE_DIR, 'karaoke_05_spss_analysis.png')});

    // Scene C: SmartPLS estimated result scene
    await page.evaluate(({sc, seg, t}) => window.__RENDER_KARAOKE__(sc, seg, t), {sc: plsPlan.scenes[4], seg: seg2, t: 2.25});
    await page.screenshot({path: path.join(EVIDENCE_DIR, 'karaoke_06_smartpls_result.png')});
  } finally {
    await browser.close();
  }
});

test('3. Real CapCut Draft Native Editability, Times New Roman Font & Per-Word Karaoke Parity', () => {
  for (const slug of ['2026-11-23-rmif-spss-karaoke', '2026-11-23-rmif-smartpls-karaoke']) {
    const dir = path.join(ROOT, 'videos', slug);
    const val = validateFinalCapCutDraft(dir);
    assert.equal(val.valid, true, `${slug}: ${JSON.stringify(val.issues)}`);
    assert.equal(val.subtitleAudit.status, 'PASS');

    const dc = JSON.parse(fs.readFileSync(path.join(dir, 'draft_content.json'), 'utf8'));
    const texts = dc.materials.texts.filter(t => t.type === 'text');
    assert.ok(texts.length >= 100, `Expected word-level karaoke TextSegments (>=100), got ${texts.length}`);

    // Verify Times New Roman Bold font & per-word teal active color (#006C65) + dark navy (#203239)
    let activeTealHits = 0;
    let navyBaseHits = 0;
    for (const mat of texts) {
      assert.equal(mat.font_name, 'Times New Roman');
      assert.equal(mat.background_color, '#FFF9EB');
      const parsed = JSON.parse(mat.content);
      assert.ok(Array.isArray(parsed.styles) && parsed.styles.length >= 1);
      for (const st of parsed.styles) {
        const rgb = st.fill?.content?.solid?.color;
        if (!rgb) continue;
        if (Math.abs(rgb[0] - 0) < 0.02 && Math.abs(rgb[1] - 108 / 255) < 0.02 && Math.abs(rgb[2] - 101 / 255) < 0.02) activeTealHits++;
        if (Math.abs(rgb[0] - 32 / 255) < 0.02 && Math.abs(rgb[1] - 50 / 255) < 0.02 && Math.abs(rgb[2] - 57 / 255) < 0.02) navyBaseHits++;
      }
    }
    assert.ok(activeTealHits >= 100, `Expected >=100 active teal word spans in ${slug}, got ${activeTealHits}`);
    assert.ok(navyBaseHits >= 200, `Expected >=200 dark navy base word spans in ${slug}, got ${navyBaseHits}`);
  }
});

test('4. Template Factory academic-karaoke Preset, User Overrides, Dark Non-Interference & READY Gates', async () => {
  // Light academic template gets academic-karaoke by default
  const lightPolicy = resolveAdaptiveSubtitlePolicy('#F5F0DF', {academicDefault: true});
  assert.equal(lightPolicy.preset, 'academic-karaoke');
  assert.equal(lightPolicy.fontFamily, 'Times New Roman');
  assert.equal(lightPolicy.textColor, '#203239');
  assert.equal(lightPolicy.highlightColor, '#006C65');
  assert.equal(lightPolicy.highlightBgColor, '#F7D773');
  assert.equal(lightPolicy.karaokeMode, 'word');

  // User override works
  const customPolicy = resolveAdaptiveSubtitlePolicy('#F5F0DF', {academicDefault: true, fontFamily: 'Georgia', karaokeMode: 'phrase'});
  assert.equal(customPolicy.fontFamily, 'Georgia');
  assert.equal(customPolicy.karaokeMode, 'phrase');

  // Dark template is NOT forced into Times New Roman
  const darkPolicy = resolveAdaptiveSubtitlePolicy('#0F172A');
  assert.equal(darkPolicy.backgroundTone, 'DARK_BACKGROUND');
  assert.notEqual(darkPolicy.fontFamily, 'Times New Roman');

  // READY gate blocks when karaokeTimingPass / contrast / wrapping fail
  const baseEv = {
    specValid: true, adapterLoaded: true, visualImplementationComplete: true, newContentVerified: true,
    staticPreflightPass: true, visualQaPass: true, noBlockingErrors: true, cacheAndInvalidationVerified: true,
    audioTimelineValid: true, capcutDraftValidated: true, regressionTestsPass: true,
  };
  assert.equal(evaluateReadyGates(ROOT, 'research-model-intro-flow', {...baseEv, karaokeTimingPass: false}).technicallyReady, false);
  assert.equal(evaluateReadyGates(ROOT, 'research-model-intro-flow', {...baseEv, subtitleReadabilityPass: false}).technicallyReady, false);
  assert.equal(evaluateReadyGates(ROOT, 'research-model-intro-flow', {...baseEv, subtitleWrappingPass: false}).technicallyReady, false);
  assert.equal(evaluateReadyGates(ROOT, 'research-model-intro-flow', baseEv).technicallyReady, true);

  // Sync check passes cleanly
  assert.equal(runSyncCheck(ROOT).ok, true);
});

