import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {copySharedAssets, isolatedVideoSharedSources, resolveIsolatedVideoImport, videoWorkspace} from './video-workspace.mjs';
import {verifyDocumentImageMap} from './import-document.mjs';
import {runProductionQualityGates} from './production-quality-gates.mjs';
import {loadWorkbenchProject, workbenchRenderProps} from './workbench-state.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rawArgs = process.argv.slice(2);
const [slug, mode = '--render', value] = rawArgs;
const concIdx = rawArgs.indexOf('--concurrency');
const requestedConcurrency = concIdx >= 0 && rawArgs[concIdx + 1] ? Number(rawArgs[concIdx + 1]) : null;
const defaultConcurrency = Math.max(2, Math.min(6, Math.floor((os.cpus()?.length ?? 4) / 2)));
const renderConcurrency = Number.isInteger(requestedConcurrency) && requestedConcurrency >= 1 ? requestedConcurrency : defaultConcurrency;
if (!slug || !['--render', '--still', '--check', '--studio', '--frames'].includes(mode)) throw new Error('Usage: node scripts/video.mjs <slug> [--render | --still <frame> | --frames <start-end> | --check | --studio] [--concurrency <n>]');
const ws = videoWorkspace(root, slug);
const sharedSources = isolatedVideoSharedSources(root, ws.base);
verifyDocumentImageMap(root, slug);
let entry = path.join(ws.sourceDir, 'Root.tsx');
if (!fs.existsSync(entry)) throw new Error(`Missing video entry: ${entry}. Generate this video inside its folder; do not use shared src/Root.tsx.`);
const configPath = path.join(ws.base, 'video.json');
if (!fs.existsSync(configPath)) throw new Error('Missing video.json (compositionId and sharedAssets required)');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
if (config.compositionId === 'ContinuousVideo' &&
    /^import ['"]\.\/ContinuousRoot['"];?$/.test(fs.readFileSync(entry,'utf8').trim())) {
  entry = path.join(ws.sourceDir, 'ContinuousRoot.tsx');
}

if (!Array.isArray(config.sharedAssets)) throw new Error('video.json must declare sharedAssets (use [] when none)');
copySharedAssets(root, slug, config.sharedAssets);
const temp = path.join(ws.workDir, 'temp');
fs.mkdirSync(temp, {recursive: true});
process.env.TMP = temp; process.env.TEMP = temp; process.env.TMPDIR = temp;
const workbench = loadWorkbenchProject(ws, config);
const inputProps = {slug, ...(config.inputProps ?? {}),
  ...workbenchRenderProps(workbench)};
const templateFile = path.join(ws.base, 'template.txt');
const resolvedTemplateId = config.templateId ?? (fs.existsSync(templateFile) ? fs.readFileSync(templateFile, 'utf8').replace(/^\uFEFF/, '').trim() : 'creative/synthetic');
const manifestPath = path.join(root,'config/template-capabilities',resolvedTemplateId.split('/').pop()+'.json');
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath,'utf8')) : {};
const textRenderProfile = manifest.qaCapabilities?.textRendering?.capture === 'png'
  ? {imageFormat: 'png', crf: 18, pixelFormat: 'yuv420p'}
  : {};


function logStage(stage, msg) {
  console.log(`[MP4:${stage}] ${msg}`);
}

function runPreflightGates() {
  const gateRes = runProductionQualityGates({
    projectRoot: root,
    videoDir: ws.base,
    slug,
    templateId: resolvedTemplateId,
    explicitMode: config.orchestrationMode ?? null,
    outputMode: 'mp4',
  });
  logStage(
    'GATES',
    `${gateRes.status} | template=${gateRes.trace.templateId} | mode=${gateRes.trace.resolvedMode} (${gateRes.trace.resolutionSource}) | cacheHit=${gateRes.cacheHit} | knowledgeIssues=${gateRes.trace.knowledgeLoaded?.relevantIssues ?? 0} | ${gateRes.trace.elapsedMs}ms`,
  );
  if (!gateRes.ok) {
    throw new Error(`PRODUCTION_QUALITY_GATES_FAILED: ${JSON.stringify(gateRes.blockingErrors)}`);
  }
  return gateRes;
}

/**
 * Fix 18 & 59: Final MP4 Decode, Resolution, FPS, Audio & Duration Validation.
 */
export function validateFinalMp4(mp4Path, expected = {}) {
  if (!fs.existsSync(mp4Path)) return {ok: false, errors: [`Missing MP4 output: ${mp4Path}`]};
  const size = fs.statSync(mp4Path).size;
  if (size < 10240) return {ok: false, errors: [`MP4 file suspiciously small (${size} bytes)`]};
  const probe = spawnSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate',
    '-of', 'json',
    mp4Path,
  ], {encoding: 'utf8', windowsHide: true});
  if (probe.error || probe.status !== 0) {
    return {ok: false, errors: [`ffprobe decode failed: ${probe.stderr || probe.error?.message}`]};
  }
  const meta = JSON.parse(probe.stdout || '{}');
  const vStream = (meta.streams ?? []).find(s => s.codec_type === 'video');
  const aStream = (meta.streams ?? []).find(s => s.codec_type === 'audio');
  const durationSec = Number(meta.format?.duration ?? 0);
  const errors = [];
  if (!vStream) errors.push('No video stream found in final MP4');
  if (expected.width && vStream?.width !== expected.width) errors.push(`Width mismatch: ${vStream?.width} !== ${expected.width}`);
  if (expected.height && vStream?.height !== expected.height) errors.push(`Height mismatch: ${vStream?.height} !== ${expected.height}`);
  if (expected.requireAudio !== false && !aStream) errors.push('No audio stream found in final MP4');
  if (expected.minDurationSec && durationSec + 0.25 < expected.minDurationSec) {
    errors.push(`MP4 duration (${durationSec.toFixed(2)}s) shorter than expected (${expected.minDurationSec.toFixed(2)}s)`);
  }
  return {
    ok: errors.length === 0,
    sizeBytes: size,
    durationSec: Number(durationSec.toFixed(3)),
    width: vStream?.width ?? null,
    height: vStream?.height ?? null,
    videoCodec: vStream?.codec_name ?? null,
    audioCodec: aStream?.codec_name ?? null,
    rFrameRate: vStream?.r_frame_rate ?? null,
    errors,
  };
}

if (mode === '--check') {
  const t0 = performance.now();
  const tsconfig = path.join(ws.base, 'tsconfig.json');
  const relativeRoot = path.relative(ws.base, root).split(path.sep).join('/');
  fs.writeFileSync(tsconfig, JSON.stringify({
    extends: relativeRoot + '/tsconfig.json',
    compilerOptions: {
      rootDir: relativeRoot,
      ...(sharedSources && {rootDirs: [sharedSources.virtual, sharedSources.actual]}),
      noEmit: true,
      allowImportingTsExtensions: true,
    },
    include: ['src/**/*'],
    exclude: ['.work', 'output', 'public'],
  }, null, 2));
  const result = spawnSync(process.execPath, [path.join(root, 'node_modules/typescript/bin/tsc'), '--project', tsconfig, '--noEmit'], {cwd: root, stdio: 'inherit', env: process.env});
  logStage('PRECHECK', `tsc ${result.status === 0 ? 'PASS' : 'FAIL'} in ${((performance.now() - t0) / 1000).toFixed(2)}s`);
  if ((result.status ?? 1) !== 0) process.exit(result.status ?? 1);
  runPreflightGates();
  process.exit(0);
}
if (mode === '--studio') {
  const result = spawnSync(process.execPath, [path.join(root, 'node_modules/@remotion/cli/remotion-cli.js'), 'studio', entry, '--public-dir', ws.publicDir, '--bundle-cache=false'], {cwd: root, stdio: 'inherit', env: process.env});
  process.exit(result.status ?? 1);
}

const tPipelineStart = performance.now();
if (mode === '--render') {
  runPreflightGates();
}
const {bundle} = await import('@remotion/bundler');
const {selectComposition, renderMedia, renderStill} = await import('@remotion/renderer');
const browser = spawnSync(process.execPath, [path.join(root, 'scripts/render-browser.mjs')], {
  cwd: root, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', timeout: 300_000,
});
if (browser.error || browser.status !== 0 || !browser.stdout.trim()) {
  throw Error(`Could not prepare the Remotion browser: ${browser.error?.code ?? browser.status}`);
}
const browserExecutable = browser.stdout.trim();
const bundleDir = path.join(ws.workDir, 'bundle');

logStage('BUNDLE', `Bundling ${slug} (${config.compositionId ?? 'Video'})...`);
const tBundleStart = performance.now();
const serveUrl = await bundle({
  entryPoint: entry,
  outDir: bundleDir,
  publicDir: ws.publicDir,
  enableCaching: false,
  ...(sharedSources && {webpackOverride: config => ({
    ...config,
    plugins: [...(config.plugins ?? []), {
      apply(compiler) {
        compiler.hooks.normalModuleFactory.tap('IsolatedVideoSharedSources', factory => {
          factory.hooks.beforeResolve.tap('IsolatedVideoSharedSources', data => {
            const mapped = resolveIsolatedVideoImport(sharedSources, ws.sourceDir, data.context, data.request);
            if (mapped) data.request = mapped;
          });
        });
      },
    }],
  })}),
});
const composition = await selectComposition({serveUrl, id: config.compositionId ?? 'Video', inputProps, browserExecutable});
if (workbench && (composition.width !== workbench.width || composition.height !== workbench.height ||
    composition.fps !== workbench.fps || composition.durationInFrames !== workbench.frames)) {
  throw Error('Workbench and composition dimensions or timing do not match');
}
const bundleSec = Number(((performance.now() - tBundleStart) / 1000).toFixed(2));
logStage('BUNDLE', `Ready in ${bundleSec}s (${composition.width}x${composition.height} @ ${composition.fps}fps, ${composition.durationInFrames} frames)`);

if (mode === '--render' && manifest.qaCapabilities?.textRendering?.inventory) {
  const {verifyVideoTypography} = await import('./dom-layout-verify.mjs');
  const typography = await verifyVideoTypography({projectRoot:root,base:ws.base,composition,profile:textRenderProfile});
  logStage('TEXT_QA', `${typography.status} | ${typography.checkedTextObjects} objects | ${typography.sampledFrames} frames | font=${typography.fontStatus}`);
  if (typography.status === 'FAIL') throw Error('TEXT_RENDERING_QA_FAILED: see .work/text-rendering-qa.json');
}
const qaDir = path.join(ws.workDir, 'qa');
if (fs.existsSync(qaDir) && fs.lstatSync(qaDir).isSymbolicLink()) throw new Error('QA directory must not be a junction/symlink');
if (mode === '--still') {
  const frame = Number(value);
  if (!Number.isInteger(frame) || frame < 0 || frame >= composition.durationInFrames) throw new Error('Invalid still frame');
  fs.mkdirSync(qaDir, {recursive: true});
  const output = path.join(qaDir, `review-${frame}.png`);
  await renderStill({serveUrl, composition, inputProps, browserExecutable, frame, output, imageFormat: 'png'});
  console.log(output);
} else {
  let frameRange;
  if (mode === '--frames') {
    const match = /^(\d+)-(\d+)$/.exec(value ?? '');
    if (!match) throw new Error('Expected --frames <start-end>');
    frameRange = [Number(match[1]), Number(match[2])];
    if (frameRange[0] > frameRange[1] || frameRange[1] >= composition.durationInFrames) throw new Error('Invalid frame range');
  }
  if (frameRange) fs.mkdirSync(qaDir, {recursive: true});
  const outputLocation = frameRange ? path.join(qaDir, `review-${value}.mp4`) : path.join(ws.outputDir, 'video.mp4');
  const audioFile = path.join(ws.base, 'audio.txt');
  const rawAudioMode = fs.existsSync(audioFile) ? fs.readFileSync(audioFile, 'utf8').replace(/^\uFEFF/, '').trim() : 'voice-only';
  if (rawAudioMode !== 'voice-only' && rawAudioMode !== '') {
    throw new Error(`SFX_AND_BGM_PERMANENTLY_REMOVED: audio.txt="${rawAudioMode}" is no longer supported. Production pipeline is strictly narration-only (voice-only). Remove SFX/BGM and set audio.txt to voice-only.`);
  }
  const audioMode = 'voice-only';
  const mainOnly = true;
  const silentVisual = path.join(ws.workDir, 'main-mp3-only-visual.mp4');
  const mainAudio = path.join(ws.publicDir, 'voice.mp3');
  const hasMainAudio = fs.existsSync(mainAudio);
  if (!hasMainAudio) throw new Error('Main MP3 missing: public/voice.mp3');

  const totalFrames = frameRange ? (frameRange[1] - frameRange[0] + 1) : composition.durationInFrames;
  let lastLoggedPct = -1;
  const tRenderStart = performance.now();
  logStage('RENDER', `Rendering ${totalFrames} frames (audioMode=${audioMode}, concurrency=${renderConcurrency})...`);

  await renderMedia({
    serveUrl,
    browserExecutable,
    composition,
    inputProps,
    outputLocation: mainOnly ? silentVisual : outputLocation,
    codec: 'h264',
    ...textRenderProfile,
    frameRange,
    concurrency: renderConcurrency,
    muted: mainOnly,
    onProgress: ({renderedFrames, progress}) => {
      // Never report 100% until audio mux & final MP4 validation complete (cap visual stage at 90%)
      const visualPct = Math.min(90, Math.floor((progress ?? 0) * 90));
      if (visualPct >= lastLoggedPct + 15 || renderedFrames === totalFrames) {
        lastLoggedPct = visualPct;
        const elapsed = ((performance.now() - tRenderStart) / 1000).toFixed(1);
        logStage('RENDER', `frames=${renderedFrames}/${totalFrames} (${visualPct}% overall) elapsed=${elapsed}s`);
      }
    },
  });
  const renderSec = Number(((performance.now() - tRenderStart) / 1000).toFixed(2));

  let muxSec = 0;
  if (mainOnly) {
    const tMuxStart = performance.now();
    logStage('AUDIO_MUX', 'Attaching main approved MP3 (voice-only, silent visuals)...');
    const start = frameRange ? frameRange[0] / composition.fps : 0;
    const duration = totalFrames / composition.fps;
    const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', silentVisual, '-ss', String(start), '-i', mainAudio,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-af', 'apad', '-t', String(duration), outputLocation], {cwd: root, stdio: 'inherit', env: process.env});
    if (result.error || result.status !== 0) throw new Error('Failed to attach the main MP3: ' + (result.error?.message ?? result.status));
    fs.unlinkSync(silentVisual);
    muxSec = Number(((performance.now() - tMuxStart) / 1000).toFixed(2));
    logStage('AUDIO_MUX', `Completed in ${muxSec}s (95% overall)`);
  }

  const tVerifyStart = performance.now();
  const validation = validateFinalMp4(outputLocation, {
    width: composition.width,
    height: composition.height,
    requireAudio: mainOnly,
    minDurationSec: (totalFrames / composition.fps) * 0.95,
  });
  const verifySec = Number(((performance.now() - tVerifyStart) / 1000).toFixed(2));
  if (!validation.ok) {
    throw new Error('FINAL_MP4_VALIDATION_FAILED: ' + validation.errors.join('; '));
  }

  const totalSec = Number(((performance.now() - tPipelineStart) / 1000).toFixed(2));
  const timingSummary = {
    slug,
    outputPath: outputLocation,
    textRenderProfile,
    bundleSec,
    renderSec,
    muxSec,
    verifySec,
    totalSec,
    validation,
  };
  fs.writeFileSync(path.join(ws.workDir, 'mp4-render-timing.json'), JSON.stringify(timingSummary, null, 2));
  logStage('COMPLETE', `100% PASS | ${validation.width}x${validation.height} | ${validation.durationSec}s | ${(validation.sizeBytes / 1048576).toFixed(2)} MB | total=${totalSec}s (bundle=${bundleSec}s, render=${renderSec}s, mux=${muxSec}s, verify=${verifySec}s)`);

  // Remove owned QA only after the final render succeeds; preserve failed-run evidence.
  if (!frameRange && fs.existsSync(qaDir)) {
    const resolvedQA = fs.realpathSync(qaDir);
    if (resolvedQA !== path.resolve(qaDir) || !resolvedQA.startsWith(path.resolve(ws.base) + path.sep)) throw new Error('Unsafe QA cleanup path');
    fs.rmSync(resolvedQA, {recursive: true, force: true});
  }
  console.log(outputLocation);
}
