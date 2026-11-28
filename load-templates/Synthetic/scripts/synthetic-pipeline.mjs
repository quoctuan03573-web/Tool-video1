import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {configureVideoTemp} from './video-workspace.mjs';
import {runSyntheticAssetsCli} from './synthetic-assets.mjs';
import {buildQaReport} from './synthetic-qa-report.mjs';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const slug = args[0];
if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
  throw Error('Usage: node scripts/synthetic-pipeline.mjs <slug> [--full-mp4] [--silent-demo] [--no-repair]');
}

const fullMp4 = args.includes('--full-mp4');
const silentDemo = args.includes('--silent-demo');
const noRepair = args.includes('--no-repair');
const ws = configureVideoTemp(project, slug);

function runNode(scriptRel, scriptArgs, allowFail = false) {
  const res = spawnSync('node', [path.join(project, scriptRel), ...scriptArgs], {
    cwd: project,
    stdio: 'inherit',
    windowsHide: true,
  });
  if (!allowFail && res.status !== 0) {
    throw Error(`${scriptRel} failed with exit code ${res.status}`);
  }
  return res.status ?? 1;
}

function runPython(scriptRel, scriptArgs) {
  const res = spawnSync('python', ['-B', path.join(project, scriptRel), ...scriptArgs], {
    cwd: project,
    stdio: 'inherit',
    windowsHide: true,
    env: {...process.env, TMP: path.join(ws.workDir, 'temp'), TEMP: path.join(ws.workDir, 'temp'), TMPDIR: path.join(ws.workDir, 'temp')},
  });
  if (res.status !== 0) {
    throw Error(`${scriptRel} failed with exit code ${res.status}`);
  }
}

console.log(`[Synthetic 2.0 Pipeline] Starting end-to-end production for ${slug}`);

// 1. Validate Asset Registry & custom visuals sandbox safety
runSyntheticAssetsCli([slug, '--validate']);

// 2. Prepare / resolve plan, subtitles, rhythm, root & capcut config
runNode('scripts/synthetic.mjs', [slug, '--force']);

// 3. Verify 4-layer layout, warm paper, transitions & motion (with optional bounded auto-repair)
const verifyStatus = runNode('scripts/synthetic-verify.mjs', [slug], !noRepair);
if (verifyStatus !== 0 && !noRepair) {
  console.log('[Synthetic 2.0 Pipeline] Verification flagged issues — launching bounded Auto-Repair...');
  runNode('scripts/synthetic-repair.mjs', [slug]);
}

// 4. Remove stale MP4s before fresh CapCut render so capcut-render succeeds cleanly
const renderedDir = path.join(ws.publicDir, 'rendered');
if (fs.existsSync(renderedDir)) {
  for (const file of fs.readdirSync(renderedDir)) {
    if (file.endsWith('.mp4')) fs.unlinkSync(path.join(renderedDir, file));
  }
}
runNode('scripts/capcut-render.mjs', [slug]);

// 5. Optional stitched final MP4 render (SyntheticFullVideo)
if (fullMp4) {
  const require = createRequire(path.join(project, 'package.json'));
  const {bundle} = require('@remotion/bundler');
  const {selectComposition, renderMedia} = require('@remotion/renderer');
  const browserExecutable =
    process.env.CHROME_EXECUTABLE ??
    ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(
      f => fs.existsSync(f),
    );
  const serveUrl = await bundle({
    entryPoint: path.join(ws.base, 'src/ChartRoot.tsx'),
    outDir: path.join(ws.workDir, 'full-mp4-bundle'),
    publicDir: ws.publicDir,
    enableCaching: false,
  });
  const comp = await selectComposition({serveUrl, id: 'SyntheticFullVideo', inputProps: {}, browserExecutable});
  fs.mkdirSync(ws.outputDir, {recursive: true});
  await renderMedia({
    serveUrl,
    composition: comp,
    inputProps: {},
    outputLocation: path.join(ws.outputDir, 'video.mp4'),
    codec: 'h264',
    browserExecutable,
    concurrency: 2,
  });
  console.log('Full stitched MP4 rendered:', path.join(ws.outputDir, 'video.mp4'));
}

// 6. Real H.264 MP4 frame audit via ffmpeg
runPython('scripts/synthetic-frame-audit.py', [ws.base, '--mp4']);

// 7. Build final 6-dimension QA report
const {outFile} = buildQaReport(ws.base);
console.log('QA Report:', outFile);

// 8. Export editable CapCut draft & junction into videos/CapCut Drafts/
const discovery = path.join(project, 'videos/CapCut Drafts', slug);
try {
  const stat = fs.lstatSync(discovery);
  if (stat.isSymbolicLink() && path.resolve(fs.realpathSync(discovery)) === path.resolve(ws.base)) {
    fs.rmdirSync(discovery);
  }
} catch {
  /* No pre-existing CapCut discovery junction */
}
for (const draftFile of ['draft_content.json', 'draft_meta_info.json']) {
  const target = path.join(ws.base, draftFile);
  if (fs.existsSync(target) && fs.lstatSync(target).isFile()) {
    fs.unlinkSync(target);
  }
}
const capcutArgs = [slug];
if (silentDemo || !fs.existsSync(path.join(ws.base, 'public/voice.mp3'))) {
  capcutArgs.push('--silent-demo');
}
runPython('scripts/capcut-draft.py', capcutArgs);

console.log(`[Synthetic 2.0 Pipeline] Complete for ${slug}`);

