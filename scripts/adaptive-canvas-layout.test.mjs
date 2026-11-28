/**
 * Regression test suite for Adaptive Continuous Canvas & Dynamic Space Utilization.
 * Verifies:
 *  AC01 - Expanded primary space when supporting content is absent (reclaims vertical space)
 *  AC02 - Dynamic space reclamation & supporting region reservation when supporting content exists
 *  AC03 - Smooth continuous interpolation between layout states (no teleport / NaN / jump)
 *  AC04 - Uniform 1:1 SVG aspect ratio & zero non-uniform stretching (no preserveAspectRatio="none")
 *  AC05 - Strict title and subtitle safe-area protection
 *  AC06 - Backward compatibility with explicit fixed-region mode & Synthetic sceneLayout export
 *  AC07 - Narration-only audio policy preserved & compact engineering knowledge brief (< 14KB)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSync} from 'esbuild';
import {loadKnowledgeBrief} from './engineering-knowledge.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// Bundle AdaptiveLayout.tsx in memory via esbuild so Node can execute it directly without tsx
const compiled = buildSync({
  entryPoints: [path.join(ROOT, 'src/templates/shared/AdaptiveLayout.tsx')],
  bundle: true,
  format: 'esm',
  write: false,
});
const modUrl = `data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`;
const {
  computeAdaptiveContentRegion,
  interpolateLayoutRegion,
  buildAdaptiveSvgProps,
} = await import(modUrl);

const results = [];
function run(id, name, fn) {
  try {
    fn();
    results.push({id, name, status: 'PASS'});
    console.log(`[PASS] ${id}: ${name}`);
  } catch (err) {
    results.push({id, name, status: 'FAIL', error: err.message});
    console.error(`[FAIL] ${id}: ${name} -> ${err.message}`);
  }
}

run('AC01', 'Primary visual expands into full available vertical space when supporting content is absent', () => {
  const full = computeAdaptiveContentRegion({
    canvasWidth: 1080,
    canvasHeight: 1920,
    horizontalMargin: 64,
    titleBottomY: 232,
    subtitleTopY: 1524,
    hasSupportingContent: false,
  });
  assert.equal(full.mode, 'adaptive');
  assert.equal(full.primaryRegion.height, 1292);
  assert.equal(full.supportingRegion, null);
  assert.ok(full.reclaimedHeightPx >= 450, `Expected >=450px reclaimed, got ${full.reclaimedHeightPx}`);
  assert.equal(full.utilizationRatio, 1);
});

run('AC02', 'Supporting content reserves bounded region and releases space smoothly when absent', () => {
  const withSupport = computeAdaptiveContentRegion({
    titleBottomY: 232,
    subtitleTopY: 1524,
    hasSupportingContent: true,
    supportingHeight: 140,
    sectionGap: 28,
  });
  assert.ok(withSupport.supportingRegion !== null);
  assert.equal(withSupport.supportingRegion.height, 140);
  assert.equal(withSupport.primaryRegion.height, 1292 - 140 - 28);
  assert.equal(
    withSupport.supportingRegion.y + withSupport.supportingRegion.height,
    1524,
  );
});

run('AC03', 'interpolateLayoutRegion smoothly transitions primary region without teleports', () => {
  const a = computeAdaptiveContentRegion({hasSupportingContent: false}).primaryRegion;
  const b = computeAdaptiveContentRegion({hasSupportingContent: true, supportingHeight: 160}).primaryRegion;
  const mid = interpolateLayoutRegion(a, b, 0.5);
  assert.ok(mid.height < a.height && mid.height > b.height, 'Midpoint height must lie strictly between states');
  const start = interpolateLayoutRegion(a, b, 0);
  const end = interpolateLayoutRegion(a, b, 1);
  assert.equal(start.height, a.height);
  assert.equal(end.height, b.height);
});

run('AC04', 'buildAdaptiveSvgProps enforces uniform 1:1 viewBox and forbids non-uniform stretching', () => {
  const plan = computeAdaptiveContentRegion({titleBottomY: 232, subtitleTopY: 1524, horizontalMargin: 64});
  const svgProps = buildAdaptiveSvgProps(plan.contentRegion);
  assert.equal(svgProps.viewBox, '0 0 952 1292');
  assert.equal(svgProps.preserveAspectRatio, 'xMidYMid meet');
  assert.notEqual(svgProps.preserveAspectRatio, 'none');

  // Verify adaptive acceptance video has zero preserveAspectRatio="none" and zero synth-baseline
  const adaptiveSrc = fs.readFileSync(
    path.join(ROOT, 'videos/2026-11-26-50-mau-hay-500-mau-adaptive/src/Video.tsx'),
    'utf8',
  );
  assert.ok(!adaptiveSrc.includes('preserveAspectRatio="none"'), 'Must not stretch SVG');
  assert.ok(!adaptiveSrc.includes('synth-baseline'), 'Must remove useless horizontal divider');
});

run('AC05', 'Title and subtitle safe areas are strictly protected', () => {
  const plan = computeAdaptiveContentRegion({titleBottomY: 232, subtitleTopY: 1524});
  assert.ok(plan.contentRegion.y >= 232, 'Must not intrude into title area');
  assert.ok(
    plan.contentRegion.y + plan.contentRegion.height <= 1524,
    'Must not intrude into subtitle safe area',
  );
});

run('AC06', 'Fixed-region compatibility mode preserved for templates opting into fixed height', () => {
  const fixed = computeAdaptiveContentRegion({
    mode: 'fixed',
    fixedHeight: 820,
    titleBottomY: 232,
    subtitleTopY: 1524,
  });
  assert.equal(fixed.mode, 'fixed');
  assert.equal(fixed.contentRegion.height, 820);
  assert.ok(fixed.contentRegion.y > 232, 'Fixed region should center cleanly within safe vertical span');

  // Verify Synthetic index.ts re-exports AdaptiveLayout helpers
  const synthIndex = fs.readFileSync(path.join(ROOT, 'src/templates/creative/synthetic/index.ts'), 'utf8');
  assert.ok(synthIndex.includes('computeAdaptiveContentRegion'));
  assert.ok(synthIndex.includes('interpolateLayoutRegion'));
});

run('AC07', 'Narration-only audio policy preserved and compact knowledge brief stays under 14KB', () => {
  const audioTxt = fs.readFileSync(
    path.join(ROOT, 'videos/2026-11-26-50-mau-hay-500-mau-adaptive/audio.txt'),
    'utf8',
  ).trim();
  assert.equal(audioTxt, 'voice-only');

  const brief = loadKnowledgeBrief({templateId: 'creative/synthetic', mode: 'continuous-canvas'});
  const bytes = Buffer.byteLength(JSON.stringify(brief), 'utf8');
  assert.ok(bytes < 14000, `Expected compact knowledge brief < 14000 bytes, got ${bytes}`);
  assert.ok(
    brief.relevantIssues.some(i => i.id === 'KI-055'),
    'Knowledge brief must include KI-055 adaptive layout invariant',
  );
});

const failed = results.filter(r => r.status === 'FAIL');
console.log(`\nADAPTIVE_CANVAS_TESTS: ${results.length - failed.length}/${results.length} PASS`);
if (failed.length > 0) process.exit(1);

