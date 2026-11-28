import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {assertLocal, configureVideoTemp, videoWorkspace} from './video-workspace.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const fromRoot = (...parts) => path.join(root, ...parts);
const venvPython = name => fromRoot('.toolchain', name, 'Scripts', 'python.exe');

function run(job, command, args, options = {}) {
  const result = spawnSync(command, args, {cwd: job.work, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 600_000, ...options});
  fs.appendFileSync(job.log, JSON.stringify({command, args, status: result.status, error: result.error?.message}) + '\n' + (result.stdout ?? '') + (result.stderr ?? '') + '\n');
  if (result.error || result.status !== 0) throw new Error(`Scene command failed: ${command}. See ${job.log}`, {cause: result.error});
  return result.stdout;
}

function prepare(slug, engine, entry) {
  const workspace = videoWorkspace(root, slug);
  const source = path.join(workspace.sourceDir, 'external', engine);
  const input = path.join(source, entry);
  assertLocal(workspace.base, input);
  if (!fs.statSync(input, {throwIfNoEntry: false})?.isFile()) throw new Error(`Missing scene source: ${input}`);
  configureVideoTemp(root, slug);
  const scratch = path.join(workspace.workDir, 'external', engine);
  const output = path.join(workspace.publicDir, 'toolchain', engine + '.mp4');
  for (const target of [scratch, output]) assertLocal(workspace.base, target);
  fs.mkdirSync(scratch, {recursive: true});
  fs.mkdirSync(path.dirname(output), {recursive: true});
  const work = fs.mkdtempSync(path.join(scratch, 'run-'));
  return {source, input, output, work, log: path.join(work, 'commands.log')};
}

function publish(job, raw) {
  const staged = path.join(job.work, 'silent.mp4');
  run(job, 'ffmpeg', ['-v', 'error', '-y', '-i', raw, '-map', '0:v:0', '-an', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', staged]);
  const probe = JSON.parse(run(job, 'ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', staged]));
  if (probe.streams.length !== 1 || probe.streams[0].codec_type !== 'video' || Number(probe.streams[0].duration) <= 0) {
    throw new Error(`Expected a nonempty silent video. See ${job.log}`);
  }
  fs.renameSync(staged, job.output);
  return {asset: job.output, log: job.log};
}

export function renderHyperframesScene(slug) {
  const job = prepare(slug, 'hyperframes', 'index.html');
  const cli = fromRoot('.toolchain', 'hyperframes', 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
  const raw = path.join(job.work, 'hyperframes.mp4');
  const env = {...process.env, HYPERFRAMES_NO_TELEMETRY: '1'};
  run(job, process.execPath, [cli, 'check', job.source], {env});
  run(job, process.execPath, [cli, 'render', job.source, '--output', raw, '--quality', 'draft', '--fps', '30', '--workers', '1', '--strict', '--no-best-effort'], {env});
  return publish(job, raw);
}

export function renderManimScene(slug) {
  const job = prepare(slug, 'manim', 'scene.py');
  run(job, venvPython('manim'), ['-m', 'manim', 'render', '--disable_caching', '--media_dir', job.work, '-r', '900,720', '--fps', '30', '--output_file', 'toolchain-manim', job.input, 'VideoScene']);
  const raw = path.join(job.work, 'videos', 'scene', '720p30', 'toolchain-manim.mp4');
  return publish(job, raw);
}

export function renderBlenderScene(slug) {
  const job = prepare(slug, 'blender', 'scene.py');
  const blender = process.env.TOOL_VIDEO_BLENDER_EXE || fromRoot('.toolchain', 'blender', 'blender-4.5.17-windows-x64', 'blender.exe');
  const asset = path.join(job.work, 'scene.blend');
  run(job, venvPython('blender-mcp'), [fromRoot('scripts', 'toolchain-blender-mcp.py'), blender, job.input, asset]);
  run(job, blender, ['--background', '--factory-startup', asset, '-o', path.join(job.work, 'frame-'), '-F', 'PNG', '-a']);
  const raw = path.join(job.work, 'blender.mp4');
  run(job, 'ffmpeg', ['-v', 'error', '-framerate', '30', '-start_number', '1', '-i', path.join(job.work, 'frame-%04d.png'), '-map', '0:v:0', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', raw]);
  return {...publish(job, raw), blend: asset};
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [slug, engine] = process.argv.slice(2);
  const render = new Map([['hyperframes', renderHyperframesScene], ['manim', renderManimScene], ['blender', renderBlenderScene]]).get(engine);
  if (!slug || !render) throw new Error('Usage: node scripts/toolchain-scene.mjs <slug> <hyperframes|manim|blender>');
  console.log(JSON.stringify(render(slug), null, 2));
}
