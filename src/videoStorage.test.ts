import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {afterEach, expect, it} from 'vitest';
// @ts-expect-error tool module is JavaScript
import {initializeVideo, copySharedAssets, videoWorkspace} from '../scripts/video-workspace.mjs';
const roots: string[] = [];
function fixture() { const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-tool-test-')); roots.push(root); return root; }
afterEach(() => { for (const root of roots.splice(0)) fs.rmSync(root, {recursive: true, force: true}); });
it('deleting one video removes its source/media/work but preserves other videos and shared tools', () => {
  const root = fixture(); const a = initializeVideo(root, 'video-a'); const b = initializeVideo(root, 'video-b');
  for (const dir of [a.sourceDir, a.publicDir, a.workDir, a.outputDir, b.publicDir]) fs.writeFileSync(path.join(dir, 'owned.txt'), dir);
  fs.mkdirSync(path.join(root, 'scripts')); fs.writeFileSync(path.join(root, 'scripts', 'tool.mjs'), 'tool');
  fs.rmSync(a.base, {recursive: true});
  expect(fs.existsSync(a.base)).toBe(false); expect(fs.existsSync(path.join(b.publicDir, 'owned.txt'))).toBe(true);
  expect(fs.readFileSync(path.join(root, 'scripts', 'tool.mjs'), 'utf8')).toBe('tool');
  expect(fs.existsSync(path.join(root, 'public', 'video-a'))).toBe(false);
});
it('copies only selected assets, preserving frozen copies across shared asset updates', () => {
  const root = fixture(); fs.mkdirSync(path.join(root, 'public', 'assets'), {recursive: true});
  fs.writeFileSync(path.join(root, 'public', 'assets', 'selected.wav'), 'original');
  fs.writeFileSync(path.join(root, 'public', 'assets', 'unused.wav'), 'unused');
  const ws = copySharedAssets(root, 'video-a', ['assets/selected.wav']);
  fs.writeFileSync(path.join(root, 'public', 'assets', 'selected.wav'), 'changed');
  copySharedAssets(root, 'video-a', ['assets/selected.wav']);
  expect(fs.readFileSync(path.join(ws.publicDir, 'assets/selected.wav'), 'utf8')).toBe('original');
  expect(fs.existsSync(path.join(ws.publicDir, 'assets/unused.wav'))).toBe(false);
});
it('rejects traversal and Windows reserved names instead of writing outside video storage', () => {
  const root = fixture();
  for (const slug of ['../other', 'a/b', 'C:\\other', 'con', 'a b']) expect(() => videoWorkspace(root, slug)).toThrow();
  expect(() => copySharedAssets(root, 'video-a', ['../outside'])).toThrow();
});
