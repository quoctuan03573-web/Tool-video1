#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {hashFile} from './template-lifecycle.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOAD_DIR = path.join(ROOT, 'load-templates');
const STATE_PATH = path.join(ROOT, '.template-sync-state.json');
const REGISTRY_PATH = path.join(ROOT, 'src/templates/registry.ts');
const PACKAGE_JSON_PATH = path.join(ROOT, 'package.json');
const ENV_EXAMPLE_PATH = path.join(ROOT, '.env.example');
const ENV_PATH = path.join(ROOT, '.env');

const usage = `Usage: node scripts/sync-templates.mjs [--package <package-folder>] [--skip-install]

Examples:
  node scripts/sync-templates.mjs
  node scripts/sync-templates.mjs --package news-real-estate-luxury-editorial`;

function parseArgs(argv) {
  const args = {skipInstall: false};

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === '--skip-install') {
      args.skipInstall = true;
      continue;
    }

    if (arg === '--package') {
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`Missing value for --package.\n${usage}`);
      }

      args.package = value;
      index += 1;
      continue;
    }

    if (arg.startsWith('--package=')) {
      args.package = arg.slice('--package='.length);
      continue;
    }

    throw new Error(`Unknown argument: ${arg}\n${usage}`);
  }

  return args;
}

function readJson(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) {
    return fallback;
  }

  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function assertRelativePath(value, label) {
  if (!value || path.isAbsolute(value) || value.split(/[\\/]+/).includes('..')) {
    throw new Error(`${label} must be a safe relative path: ${value}`);
  }
}

function resolveInside(root, relativePath, label) {
  assertRelativePath(relativePath, label);
  const resolved = path.resolve(root, relativePath);
  const rootWithSep = `${path.resolve(root)}${path.sep}`;

  if (resolved !== path.resolve(root) && !resolved.startsWith(rootWithSep)) {
    throw new Error(`${label} escapes ${root}: ${relativePath}`);
  }

  return resolved;
}

function fileHashKey(filePath) {
  return fs.readFileSync(filePath).toString('base64');
}

function copyFileIdempotent(sourcePath, destPath, counters) {
  fs.mkdirSync(path.dirname(destPath), {recursive: true});

  if (fs.existsSync(destPath)) {
    if (fileHashKey(sourcePath) !== fileHashKey(destPath)) {
      throw new Error(`File conflict: ${path.relative(ROOT, destPath)} already exists with different contents.`);
    }

    counters.skippedFiles += 1;
    counters.installedFiles.push({path: path.relative(ROOT, destPath).replaceAll('\\', '/'), created: false, sha256: hashFile(destPath)});
    return;
  }

  fs.copyFileSync(sourcePath, destPath);
  counters.installedFiles.push({path: path.relative(ROOT, destPath).replaceAll('\\', '/'), created: true, sha256: hashFile(destPath)});
  counters.copiedFiles += 1;
}

function copyPathIdempotent(packageDir, fileEntry, counters) {
  const sourceRel = typeof fileEntry === 'string' ? fileEntry : fileEntry.from;
  const destRel = typeof fileEntry === 'string' ? fileEntry : fileEntry.to;

  const sourcePath = resolveInside(packageDir, sourceRel, 'file.from');
  const destPath = resolveInside(ROOT, destRel, 'file.to');

  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Package file not found: ${path.relative(packageDir, sourcePath)}`);
  }

  const stat = fs.statSync(sourcePath);

  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(sourcePath, {withFileTypes: true})) {
      copyPathIdempotent(
        packageDir,
        {
          from: path.join(sourceRel, entry.name),
          to: path.join(destRel, entry.name),
        },
        counters,
      );
    }

    return;
  }

  copyFileIdempotent(sourcePath, destPath, counters);
}

function normalizeDependencyMap(dependencies) {
  if (!dependencies) {
    return {};
  }

  if (Array.isArray(dependencies.npm)) {
    return Object.fromEntries(dependencies.npm.map((name) => [name, 'latest']));
  }

  return dependencies.npm ?? {};
}

function installMissingDependencies(pkg, args, counters) {
  const wanted = normalizeDependencyMap(pkg.dependencies);
  const packageJson = readJson(PACKAGE_JSON_PATH, {});
  const installed = {
    ...(packageJson.dependencies ?? {}),
    ...(packageJson.devDependencies ?? {}),
  };
  const missing = Object.entries(wanted)
    .filter(([name]) => installed[name] === undefined);

  if (missing.length === 0) {
    return;
  }

  if (args.skipInstall) {
    console.log(`Skipped npm install for missing dependencies: ${missing.map(([name]) => name).join(', ')}`);
    return;
  }

  const installArgs = [
    'install',
    ...missing.map(([name, version]) => version && version !== 'latest' ? `${name}@${version}` : name),
  ];
  const result = spawnSync('npm', installArgs, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: 'pipe',
  });

  if (result.status !== 0) {
    throw new Error(
      `npm install failed for template dependencies.\nCommand: npm ${installArgs.join(' ')}\n${result.stderr || result.stdout}`,
    );
  }

  counters.installedDependencies += missing.length;
  console.log(result.stdout.trim());
}

function envKeyExists(source, key) {
  return new RegExp(`^\\s*${key}\\s*=`, 'm').test(source);
}

function addEnvKeys(envEntries, counters) {
  if (!Array.isArray(envEntries) || envEntries.length === 0) {
    return;
  }

  const normalized = envEntries
    .map((entry) => typeof entry === 'string' ? {key: entry} : entry)
    .filter((entry) => entry?.key);

  for (const targetPath of [ENV_EXAMPLE_PATH, ENV_PATH]) {
    let source = fs.existsSync(targetPath) ? fs.readFileSync(targetPath, 'utf8') : '';
    let changed = false;

    for (const entry of normalized) {
      const key = entry.key.trim();

      if (!/^[A-Z_][A-Z0-9_]*$/.test(key)) {
        throw new Error(`Invalid env key in package manifest: ${key}`);
      }

      if (envKeyExists(source, key)) {
        continue;
      }

      const description = entry.description ? `# ${entry.description}\n` : '';
      const value = targetPath === ENV_EXAMPLE_PATH ? (entry.defaultValue ?? '') : '';
      const prefix = source.length > 0 && !source.endsWith('\n') ? '\n' : '';
      source += `${prefix}${description}${key}=${value}\n`;
      changed = true;
      counters.addedEnvKeys += 1;
    }

    if (changed) {
      fs.writeFileSync(targetPath, source);
    }
  }
}

function findMatchingBrace(source, openIndex) {
  let depth = 0;
  let quote = null;
  let escape = false;

  for (let index = openIndex; index < source.length; index += 1) {
    const char = source[index];

    if (quote) {
      if (escape) {
        escape = false;
      } else if (char === '\\') {
        escape = true;
      } else if (char === quote) {
        quote = null;
      }

      continue;
    }

    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      continue;
    }

    if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;

      if (depth === 0) {
        return index;
      }
    }
  }

  throw new Error('Could not parse registry entry braces.');
}

function extractRegistryEntries(source) {
  const entries = [];
  const arrayStart = source.indexOf('export const TEMPLATE_REGISTRY');
  const arrayOpen = source.indexOf('[', arrayStart);
  const arrayClose = source.indexOf('];', arrayOpen);

  if (arrayStart === -1 || arrayOpen === -1 || arrayClose === -1) {
    throw new Error('Could not find TEMPLATE_REGISTRY array bounds.');
  }

  let index = arrayOpen;

  while (index < arrayClose) {
    const open = source.indexOf('{', index);

    if (open === -1 || open > arrayClose) {
      break;
    }

    const close = findMatchingBrace(source, open);
    const text = source.slice(open, close + 1);
    const id = text.match(/\bid:\s*"([^"]+)"/)?.[1];

    if (id) {
      entries.push({id, text, start: open, end: close + 1});
    }

    index = close + 1;
  }

  return {entries, arrayClose};
}

function registryEntryToText(pkg) {
  if (pkg.registryEntryText) {
    return pkg.registryEntryText.trim();
  }

  if (!pkg.registryEntry) {
    throw new Error(`Package ${pkg.packageId} is missing registryEntry or registryEntryText.`);
  }

  const entry = pkg.registryEntry;
  const lines = [
    '{',
    `    id: ${JSON.stringify(entry.id)},`,
    `    behavior: ${JSON.stringify(entry.behavior)},`,
    `    name: ${JSON.stringify(entry.name)},`,
    `    category: ${JSON.stringify(entry.category)},`,
    `    description: ${JSON.stringify(entry.description)},`,
    `    aspectRatio: ${JSON.stringify(entry.aspectRatio)},`,
    `    assetManifestPath: ${entry.assetManifestPath === null ? 'null' : JSON.stringify(entry.assetManifestPath)},`,
  ];

  if (entry.defaultBgMusic !== undefined) {
    lines.push(`    defaultBgMusic: ${entry.defaultBgMusic === null ? 'null' : JSON.stringify(entry.defaultBgMusic)},`);
  }

  lines.push(`    specDocPath: ${JSON.stringify(entry.specDocPath)},`);

  if (entry.voice) {
    lines.push('    voice: {');
    if (entry.voice.elevenLabsVoiceId) {
      lines.push(`      elevenLabsVoiceId: ${JSON.stringify(entry.voice.elevenLabsVoiceId)},`);
    }
    if (entry.voice.geminiVoice) {
      lines.push(`      geminiVoice: ${JSON.stringify(entry.voice.geminiVoice)},`);
    }
    lines.push('    },');
  }

  lines.push('  }');
  return lines.join('\n');
}

function addRegistryEntry(pkg, counters) {
  const source = fs.readFileSync(REGISTRY_PATH, 'utf8');
  const {entries, arrayClose} = extractRegistryEntries(source);
  const templateId = pkg.templateId ?? pkg.registryEntry?.id;
  const existing = entries.find((entry) => entry.id === templateId);
  const entryText = registryEntryToText(pkg);

  if (existing) {
    if (existing.text.trim() !== entryText.trim()) {
      throw new Error(`Registry conflict: template ${templateId} already exists with different metadata.`);
    }

    counters.skippedRegistry += 1;
    return;
  }

  const insertText = `\n  ${entryText.replace(/\n/g, '\n  ')},`;
  const updated = `${source.slice(0, arrayClose)}${insertText}\n${source.slice(arrayClose)}`;
  fs.writeFileSync(REGISTRY_PATH, updated);
  counters.addedRegistry += 1;
}

function itemIdentity(item) {
  if (item && typeof item === 'object') {
    if (item.id !== undefined) return `id:${item.id}`;
    if (item.path !== undefined) return `path:${item.path}`;
    if (item.name !== undefined) return `name:${item.name}`;
  }

  return JSON.stringify(item);
}

function mergeManifest(packageDir, manifestEntry, counters) {
  const sourceRel = typeof manifestEntry === 'string' ? manifestEntry : manifestEntry.from;
  const destRel = typeof manifestEntry === 'string' ? manifestEntry : manifestEntry.to;
  const sourcePath = resolveInside(packageDir, sourceRel, 'manifest.from');
  const destPath = resolveInside(ROOT, destRel, 'manifest.to');

  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Package manifest not found: ${path.relative(packageDir, sourcePath)}`);
  }

  const sourceManifest = readJson(sourcePath, {});
  const targetManifest = readJson(destPath, {});

  for (const [key, value] of Object.entries(sourceManifest)) {
    if (Array.isArray(value)) {
      const current = Array.isArray(targetManifest[key]) ? targetManifest[key] : [];
      const currentByIdentity = new Map(current.map((item) => [itemIdentity(item), item]));

      for (const item of value) {
        const identity = itemIdentity(item);
        const existing = currentByIdentity.get(identity);

        if (!existing) {
          current.push(item);
          counters.addedManifestItems += 1;
          continue;
        }

        if (JSON.stringify(existing) !== JSON.stringify(item)) {
          throw new Error(`Manifest conflict in ${destRel}: ${key} item ${identity} differs.`);
        }

        counters.skippedManifestItems += 1;
      }

      targetManifest[key] = current;
    } else if (targetManifest[key] === undefined) {
      targetManifest[key] = value;
    } else if (JSON.stringify(targetManifest[key]) !== JSON.stringify(value) && key !== 'note') {
      throw new Error(`Manifest conflict in ${destRel}: top-level key ${key} differs.`);
    }
  }

  fs.mkdirSync(path.dirname(destPath), {recursive: true});
  writeJson(destPath, targetManifest);
}

function discoverPackageDirs(directory) {
  if (fs.existsSync(path.join(directory, 'template-package.json'))) {
    return [directory];
  }

  return fs.readdirSync(directory, {withFileTypes: true})
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .flatMap((entry) => discoverPackageDirs(path.join(directory, entry.name)));
}

function listPackages(args) {
  if (!fs.existsSync(LOAD_DIR)) {
    fs.mkdirSync(LOAD_DIR, {recursive: true});
  }

  const dirs = discoverPackageDirs(LOAD_DIR);

  if (args.package) {
    const wanted = resolveInside(LOAD_DIR, args.package, '--package');

    return dirs.filter((dir) => {
      const relative = path.relative(LOAD_DIR, dir);
      const topLevelFolder = relative.split(path.sep)[0];
      const pkg = readJson(path.join(dir, 'template-package.json'), {});

      return dir === wanted
        || path.basename(dir) === args.package
        || topLevelFolder === args.package
        || pkg.packageId === args.package;
    });
  }

  return dirs;
}

function syncPackage(packageDir, pkg, args, counters) {
  const state = readJson(STATE_PATH, {synced: {}});
  const stateKey = `${pkg.packageId}@${pkg.version}`;
  const templateId = pkg.templateId ?? pkg.registryEntry?.id;
  if (state.removedTemplates?.[templateId] && !args.package) {
    console.log(`Removed template skipped: ${templateId}. Use --package ${pkg.packageId} to reinstall explicitly.`);
    counters.skippedPackages += 1;
    return;
  }

  if (state.synced[stateKey]) {
    counters.skippedPackages += 1;
    console.log(`Already synced: ${stateKey}`);
    return;
  }

  installMissingDependencies(pkg, args, counters);
  counters.installedFiles = [];

  for (const fileEntry of pkg.files ?? []) {
    const manifestPaths = new Set((pkg.assets?.manifests ?? []).map((entry) => (
      typeof entry === 'string' ? entry : entry.from
    )));
    const sourceRel = typeof fileEntry === 'string' ? fileEntry : fileEntry.from;

    if (manifestPaths.has(sourceRel)) {
      continue;
    }

    copyPathIdempotent(packageDir, fileEntry, counters);
  }

  for (const manifestEntry of pkg.assets?.manifests ?? []) {
    mergeManifest(packageDir, manifestEntry, counters);
  }

  addRegistryEntry(pkg, counters);
  addEnvKeys(pkg.env, counters);

  state.synced[stateKey] = {
    packageId: pkg.packageId,
    version: pkg.version,
    templateId: pkg.templateId ?? pkg.registryEntry?.id,
    syncedAt: new Date().toISOString(),
    installedFiles: counters.installedFiles,
  };
  if (state.removedTemplates) delete state.removedTemplates[templateId];
  writeJson(STATE_PATH, state);

  counters.syncedPackages += 1;
  console.log(`Synced: ${stateKey}`);
}

try {
  const args = parseArgs(process.argv.slice(2));
  const packageDirs = listPackages(args);

  if (args.package && packageDirs.length === 0) {
    throw new Error(`Template package not found in load-templates/: ${args.package}`);
  }

  if (packageDirs.length === 0) {
    console.log('No template packages found in load-templates/.');
    process.exit(0);
  }

  const counters = {
    syncedPackages: 0,
    skippedPackages: 0,
    copiedFiles: 0,
    skippedFiles: 0,
    addedManifestItems: 0,
    skippedManifestItems: 0,
    addedRegistry: 0,
    skippedRegistry: 0,
    addedEnvKeys: 0,
    installedDependencies: 0,
    installedFiles: [],
  };

  for (const packageDir of packageDirs) {
    const manifestPath = path.join(packageDir, 'template-package.json');

    if (!fs.existsSync(manifestPath)) {
      console.log(`Skipping ${path.basename(packageDir)}: missing template-package.json`);
      continue;
    }

    const pkg = readJson(manifestPath);

    if (!pkg.packageId || !pkg.version || !(pkg.templateId ?? pkg.registryEntry?.id)) {
      throw new Error(`Invalid template package manifest: ${path.relative(ROOT, manifestPath)}`);
    }

    syncPackage(packageDir, pkg, args, counters);
  }

  if (counters.syncedPackages === 0 && counters.skippedPackages > 0) {
    console.log('All template packages are already synced.');
  }

  console.log(`packages synced: ${counters.syncedPackages}`);
  console.log(`files copied: ${counters.copiedFiles}`);
  console.log(`manifest items added: ${counters.addedManifestItems}`);
  console.log(`registry entries added: ${counters.addedRegistry}`);
  console.log(`env keys added: ${counters.addedEnvKeys}`);
  console.log(`dependencies installed: ${counters.installedDependencies}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
