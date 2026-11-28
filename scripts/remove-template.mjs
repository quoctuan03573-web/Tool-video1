#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {filesUnder, hashFile, inside, references, registryEntries} from './template-lifecycle.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  let id;
  let dryRun = false;
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dry-run') dryRun = true;
    else if (args[i] === '--template' && !id) id = args[++i];
    else if (args[i].startsWith('--template=') && !id) id = args[i].slice(11);
    else throw new Error(`Unknown/repeated argument: ${args[i]}`);
  }
  if (!id || !/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(id)) throw new Error('Usage: node scripts/remove-template.mjs --template <template-id> [--dry-run]');
  const registryPath = inside(root, 'src/templates/registry.ts');
  const original = fs.readFileSync(registryPath, 'utf8');
  const entries = registryEntries(original);
  const selected = entries.filter((entry) => entry.id === id);
  if (selected.length !== 1) throw new Error(selected.length ? `Duplicate template ID: ${id}` : `Template not registered: ${id}`);
  const entry = selected[0];
  const statePath = inside(root, '.template-sync-state.json');
  const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {synced: {}};
  state.synced ??= {};
  const records = Object.values(state.synced);
  const own = records.filter((record) => record.templateId === id);
  const otherOwned = new Set(records.filter((record) => record.templateId !== id).flatMap((record) => (record.installedFiles ?? []).map((file) => file.path)));
  const candidates = new Map();
  // Old packages and built-ins have no file ledger: only infer their dedicated source/doc.
  const sourcePrefix = `src/templates/${id}/`;
  const infer = [...filesUnder(inside(root, `src/templates/${id}`))];
  if (entry.specDocPath && !entries.some((other) => other.id !== id && other.specDocPath === entry.specDocPath)) {
    if (entry.specDocPath.startsWith('docs/templates/')) infer.push(...filesUnder(inside(root, entry.specDocPath)));
  }
  for (const file of infer) candidates.set(file, {path: path.relative(root, file).replaceAll('\\', '/')});
  for (const record of own) for (const item of record.installedFiles ?? []) {
    if (item.created && (item.path.startsWith(sourcePrefix) || item.path === entry.specDocPath || item.path.startsWith('public/assets/'))) candidates.set(inside(root, item.path), item);
  }
  const retained = [];
  for (const [file, item] of candidates) {
    if (!fs.existsSync(file)) {candidates.delete(file); continue;}
    inside(root, item.path);
    if (otherOwned.has(item.path) || (item.sha256 && item.sha256 !== hashFile(file))) {
      candidates.delete(file); retained.push({path: item.path, reason: 'shared ownership or modified since installation'});
    }
  }
  // Video source now lives under videos/<slug>/src. Do not scan huge media or
  // bundle caches, but preserve reusable components referenced by saved videos.
  const videoRoots = fs.existsSync(inside(root, 'videos')) ? fs.readdirSync(inside(root, 'videos'), {withFileTypes: true}).filter((item) => item.isDirectory() && !item.isSymbolicLink()).map((item) => `videos/${item.name}/src`) : [];
  const readers = ['src', 'docs', 'scripts', 'examples', 'public/assets', ...videoRoots].flatMap((dir) => filesUnder(inside(root, dir))).filter((file) => /\.(tsx?|jsx?|mjs|md|json)$/.test(file) && file !== registryPath);
  // Iterate until references from retained files no longer add more retained dependencies.
  let changed;
  do {
    changed = false;
    for (const [file, item] of candidates) {
      const usedBy = readers.find((reader) => reader !== file && !candidates.has(reader) && references(root, reader, file));
      const usedByRegistry = entries.some((other) => other.id !== id && [other.specDocPath, other.assetManifestPath, other.defaultBgMusic && `public/${other.defaultBgMusic}`].includes(item.path));
      if (usedBy || usedByRegistry) {
        candidates.delete(file); retained.push({path: item.path, reason: usedBy ? `referenced by ${path.relative(root, usedBy)}` : 'referenced by another registry entry'}); changed = true;
      }
    }
  } while (changed);
  const plan = {templateId: id, dryRun, removeFiles: [...candidates.values()].map((item) => item.path), retainFiles: retained};
  if (dryRun) {console.log(JSON.stringify(plan, null, 2)); process.exit(0);}
  // Backup everything that will change before any removal. Never touch generated videos.
  const backupRel = `.template-removal-backups/${Date.now()}-${id.replaceAll('/', '-')}`;
  const backup = inside(root, backupRel);
  fs.mkdirSync(backup, {recursive: true});
  for (const file of [registryPath, ...(fs.existsSync(statePath) ? [statePath] : []), ...candidates.keys()]) {
    const dest = inside(backup, path.relative(root, file));
    fs.mkdirSync(path.dirname(dest), {recursive: true}); fs.copyFileSync(file, dest);
  }
  fs.writeFileSync(path.join(backup, 'plan.json'), JSON.stringify(plan, null, 2));
  try {
    fs.writeFileSync(registryPath, original.slice(0, entry.start) + original.slice(entry.end));
    for (const file of candidates.keys()) fs.unlinkSync(file);
    for (const [key, record] of Object.entries(state.synced)) if (record.templateId === id) delete state.synced[key];
    state.removedTemplates ??= {};
    state.removedTemplates[id] = {removedAt: new Date().toISOString(), backup: backupRel};
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n');
  } catch (error) {
    for (const file of [registryPath, ...candidates.keys()]) fs.copyFileSync(inside(backup, path.relative(root, file)), file);
    if (fs.existsSync(path.join(backup, '.template-sync-state.json'))) fs.copyFileSync(path.join(backup, '.template-sync-state.json'), statePath);
    throw error;
  }
  console.log(JSON.stringify({...plan, backup: backupRel}, null, 2));
  console.log(`Removed template: ${id}. Shared files, dependencies, env keys, packages and videos are preserved.`);
} catch (error) {
  console.error(error.message); process.exitCode = 1;
}
