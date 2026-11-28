import fs from 'node:fs';
import path from 'node:path';

export function assertLocal(base, target) {
  if (target !== base && !path.resolve(target).startsWith(base + path.sep)) throw new Error('Path outside video folder');
  let cursor = target;
  while (cursor !== base) {
    if (fs.existsSync(cursor) && fs.lstatSync(cursor).isSymbolicLink()) throw new Error('Video storage must not contain junctions/symlinks');
    cursor = path.dirname(cursor);
  }
}

export function videoWorkspace(root, slug) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(slug)) throw new Error('Invalid video slug');
  // Explicit test processes use an isolated tree; production paths remain unchanged.
  const videosRoot = process.env.VIDEO_TEST_RUN === '1' ? path.resolve(root, '.test-work', 'videos') : path.resolve(root, 'videos');
  const base = path.resolve(videosRoot, slug);
  const checkedFolders = process.env.VIDEO_TEST_RUN === '1' ? [path.resolve(root, '.test-work'), videosRoot, base] : [videosRoot, base];
  for (const folder of checkedFolders) {
    if (fs.existsSync(folder) && fs.lstatSync(folder).isSymbolicLink()) throw new Error('Video folders must not be junctions/symlinks');
  }
  return {base, publicDir: path.join(base, 'public'), sourceDir: path.join(base, 'src'), outputDir: path.join(base, 'output'), workDir: path.join(base, '.work')};
}

export function isolatedVideoSharedSources(root, base) {
  const testRoot = path.join(root, '.test-work');
  if (path.dirname(base) !== path.join(testRoot, 'videos')) return null;
  // A copied video's production-relative shared imports land one level too deep.
  return {virtual: path.join(testRoot, 'src'), actual: path.join(root, 'src')};
}

export function resolveIsolatedVideoImport(sharedSources, sourceDir, importerDir, request) {
  if (!sharedSources || !importerDir || !request.startsWith('../')) return;
  if (importerDir !== sourceDir && !importerDir.startsWith(sourceDir + path.sep)) return;
  const candidate = path.resolve(importerDir, request);
  if (!candidate.startsWith(sharedSources.virtual + path.sep)) return;
  return path.join(sharedSources.actual, path.relative(sharedSources.virtual, candidate));
}

export function initializeVideo(root, slug) {
  const ws = videoWorkspace(root, slug);
  for (const directory of [ws.base, ws.publicDir, ws.sourceDir, ws.outputDir, ws.workDir, path.join(ws.base, 'script')]) { assertLocal(ws.base, directory); fs.mkdirSync(directory, {recursive: true}); }
  return ws;
}

export function configureVideoTemp(root, slug) {
  const ws = initializeVideo(root, slug);
  const temp = path.join(ws.workDir, 'temp');
  assertLocal(ws.base, temp);
  fs.mkdirSync(temp, {recursive: true});
  process.env.TMP = temp; process.env.TEMP = temp; process.env.TMPDIR = temp;
  return ws;
}

export function copySharedAssets(root, slug, assets) {
  const ws = initializeVideo(root, slug);
  for (const relative of assets) {
    if (typeof relative !== 'string' || relative.includes('\\') || relative.split('/').some(p => !p || p === '.' || p === '..') || path.isAbsolute(relative)) throw new Error('Invalid shared asset path');
    const source = path.resolve(root, 'public', relative);
    const destination = path.join(ws.publicDir, relative);
    assertLocal(ws.base, destination);
    const real = fs.realpathSync(source);
    const sharedRoot = fs.realpathSync(path.join(root, 'public'));
    if (!real.startsWith(sharedRoot + path.sep) || !fs.statSync(real).isFile()) throw new Error('Shared assets must be files inside project public/');
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    if (!fs.existsSync(destination)) fs.copyFileSync(source, destination);
  }
  return ws;
}
