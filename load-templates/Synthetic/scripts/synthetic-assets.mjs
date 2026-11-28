import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {configureVideoTemp} from './video-workspace.mjs';
import {
  computeAssetHash,
  loadRegistry,
  saveRegistry,
  upsertAssetEntry,
  validateRasterAsset,
} from '../src/templates/creative/synthetic/assetRegistry.mjs';
import {
  buildSvgFromSpec,
  parseSafeSvgNodes,
  validateSvgAsset,
} from '../src/templates/creative/synthetic/assetGenerator.mjs';
import {searchSemanticAssets, CANONICAL_OBJECT_KINDS} from '../src/templates/creative/synthetic/semanticAssets.mjs';
import {auditVideoVisualsDir} from '../src/templates/creative/synthetic/componentSafety.mjs';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function getCombinedRegistryForVideo(videoBase) {
  const sharedRegistryPath = path.join(project, 'public/assets/synthetic/registry.json');
  const videoRegistryPath = path.join(videoBase, 'public/assets/generated/registry.json');
  const shared = loadRegistry(sharedRegistryPath).assets;
  const local = loadRegistry(videoRegistryPath).assets;
  const map = new Map();
  for (const item of [...shared, ...local]) map.set(item.id, item);
  return {shared, local, merged: [...map.values()], sharedRegistryPath, videoRegistryPath};
}

export function writeGeneratedAssetsModule(videoBase, registryEntries) {
  const entries = {};
  for (const entry of registryEntries) {
    if (entry.kind === 'svg' && entry.path) {
      const fullPath = path.join(videoBase, 'public', entry.path);
      const sharedPath = path.join(project, 'public', entry.path);
      const file = fs.existsSync(fullPath) ? fullPath : fs.existsSync(sharedPath) ? sharedPath : null;
      if (file) {
        const svg = fs.readFileSync(file, 'utf8');
        const parsed = parseSafeSvgNodes(svg);
        entries[entry.id] = {
          id: entry.id,
          name: entry.name,
          kind: 'svg',
          viewBox: parsed.viewBox,
          parts: parsed.parts,
          nodes: parsed.nodes,
        };
      }
    } else if (entry.kind === 'raster-image' && entry.path) {
      entries[entry.id] = {
        id: entry.id,
        name: entry.name,
        kind: 'raster-image',
        path: entry.path,
        width: entry.width,
        height: entry.height,
      };
    }
  }
  const outFile = path.join(videoBase, 'src/generatedAssets.ts');
  fs.mkdirSync(path.dirname(outFile), {recursive: true});
  const tsContent =
    `import type {GeneratedAssetMap} from '../../../src/templates/creative/synthetic';\n\n` +
    `export const generatedAssets: GeneratedAssetMap = ${JSON.stringify(entries, null, 2)};\n`;
  fs.writeFileSync(outFile, tsContent);
  return outFile;
}

export function collectPlanAssetQueries(base) {
  const planPath = fs.existsSync(path.join(base, 'config/chart-plan.json'))
    ? path.join(base, 'config/chart-plan.json')
    : fs.existsSync(path.join(base, 'config/chart-resolved.json'))
      ? path.join(base, 'config/chart-resolved.json')
      : null;
  const queries = [];
  if (!planPath) return queries;
  const plan = JSON.parse(fs.readFileSync(planPath, 'utf8').replace(/^\uFEFF/, ''));
  for (const scene of plan.scenes ?? []) {
    for (const v of scene.visuals ?? []) {
      for (const item of v.items ?? []) {
        const q = item.assetId || item.objectKind;
        if (q) queries.push({scene: scene.id, id: item.id, query: q, label: item.label});
      }
      for (const act of v.interactions ?? []) {
        if (act.toObjectKind) queries.push({scene: scene.id, id: act.from, query: act.toObjectKind, label: act.label ?? act.toObjectKind});
      }
      const walk = nodes => {
        for (const n of nodes ?? []) {
          if (n.kind === 'object' || n.kind === 'asset') {
            const q = n.assetId || n.objectKind;
            if (q) queries.push({scene: scene.id, id: n.id, query: q, label: n.text ?? q});
          }
          walk(n.children);
        }
      };
      walk(v.stage?.nodes);
    }
  }
  return queries;
}

export function detectAndSaveAssetNeeds(ws, slug, {log = false} = {}) {
  const queries = collectPlanAssetQueries(ws.base);
  const {merged} = getCombinedRegistryForVideo(ws.base);
  const missing = [];
  const resolved = [];
  for (const q of queries) {
    const res = searchSemanticAssets(q.query, {registryAssets: merged, context: q.label});
    if (res.missing) missing.push({...q, suggestion: res.creationSpec});
    else resolved.push({...q, matched: res.bestMatch});
  }
  const out = {
    slug,
    builtInCount: CANONICAL_OBJECT_KINDS.length,
    registryCount: merged.length,
    resolved,
    missing,
  };
  const hasPlan =
    fs.existsSync(path.join(ws.base, 'config/chart-plan.json')) ||
    fs.existsSync(path.join(ws.base, 'config/chart-resolved.json'));
  if (hasPlan || log) {
    fs.mkdirSync(path.join(ws.base, 'config'), {recursive: true});
    fs.writeFileSync(path.join(ws.base, 'config/asset-needs.json'), JSON.stringify(out, null, 2));
  }
  if (log) console.log(JSON.stringify(out, null, 2));
  return out;
}

export function runSyntheticAssetsCli(argv = process.argv.slice(2)) {
  const slug = argv[0];
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    throw Error(
      'Usage: node scripts/synthetic-assets.mjs <slug> [--detect | --create <spec.json> | --register-image <imgPath> --id <id> --name <name> --source <src> --license <lic> | --validate]',
    );
  }
  const ws = configureVideoTemp(project, slug);
  const generatedSvgDir = path.join(ws.publicDir, 'assets/generated');
  const generatedTsPath = path.join(ws.base, 'src/generatedAssets.ts');
  const mode = argv[1] ?? '--validate';

  if (mode === '--detect') {
    return detectAndSaveAssetNeeds(ws, slug, {log: true});
  }

  if (mode === '--create') {
    const specFile = argv[2];
    if (!specFile) throw Error('--create requires <spec.json>');
    const resolvedSpecFile = path.isAbsolute(specFile)
      ? specFile
      : fs.existsSync(path.resolve(project, specFile))
        ? path.resolve(project, specFile)
        : path.resolve(ws.base, specFile);
    const raw = JSON.parse(fs.readFileSync(resolvedSpecFile, 'utf8').replace(/^\uFEFF/, ''));
    const specs = Array.isArray(raw) ? raw : raw.assets ?? [raw];
    fs.mkdirSync(generatedSvgDir, {recursive: true});
    let {local, videoRegistryPath} = getCombinedRegistryForVideo(ws.base);

    const created = [];
    for (const spec of specs) {
      let svgContent;
      let viewBox;
      let parts;
      if (spec.svg) {
        const val = validateSvgAsset(spec.svg);
        if (!val.valid) throw Error(`SVG_INVALID (${spec.id}): ${val.issues.join('; ')}`);
        svgContent = spec.svg;
        viewBox = val.viewBox;
        parts = val.parts;
      } else {
        const built = buildSvgFromSpec(spec);
        svgContent = built.svg;
        viewBox = built.viewBox;
        parts = built.parts;
      }
      const relPath = `assets/generated/${spec.id}.svg`;
      const outSvgPath = path.join(ws.publicDir, relPath);
      fs.writeFileSync(outSvgPath, svgContent, 'utf8');
      const entry = {
        id: spec.id,
        name: spec.name ?? spec.id,
        description: spec.description ?? `Synthetic generated SVG asset (${spec.id})`,
        kind: 'svg',
        source: spec.source ?? 'synthetic-dynamic-svg-generator',
        license: spec.license ?? 'project-generated',
        width: viewBox[2],
        height: viewBox[3],
        viewBox,
        style: 'synthetic-illustrated-paper',
        animatable: true,
        parts,
        path: relPath,
        version: spec.version ?? '1.0.0',
        sha256: computeAssetHash(svgContent),
        tags: spec.tags ?? [spec.id],
        semanticRoles: spec.semanticRoles ?? ['object'],
        createdAt: new Date().toISOString(),
      };
      local = upsertAssetEntry(local, entry);
      created.push(entry);
    }
    saveRegistry(videoRegistryPath, local);
    writeGeneratedAssetsModule(ws.base, getCombinedRegistryForVideo(ws.base).merged);
    detectAndSaveAssetNeeds(ws, slug);
    const res = {created: created.map(c => c.id), registry: videoRegistryPath, module: generatedTsPath};
    console.log(JSON.stringify(res, null, 2));
    return res;
  }

  if (mode === '--register-image') {
    const imgArg = argv[2];
    if (!imgArg) throw Error('--register-image requires <imagePath>');
    const flag = name => {
      const idx = argv.indexOf(name);
      return idx >= 0 ? argv[idx + 1] : undefined;
    };
    const provider = flag('--provider');
    if (provider) {
      const fallbackInfo = {
        status: 'fallback-required',
        reason: `External image API provider (${provider}) requires explicit runtime credentials & user opt-in. Use SVG/React generator or supply a pre-generated local image path.`,
      };
      console.log(JSON.stringify(fallbackInfo));
      return fallbackInfo;
    }
    const id = flag('--id');
    const name = flag('--name') ?? id;
    const source = flag('--source') ?? 'local-user-asset';
    const license = flag('--license') ?? 'user-authorized';
    const description = flag('--description') ?? name;
    if (!id) throw Error('--id <asset-id> is required');
    const srcPath = path.isAbsolute(imgArg) ? imgArg : path.resolve(ws.base, imgArg);
    const check = validateRasterAsset(srcPath, {source, license});
    if (!check.valid) throw Error('RASTER_VALIDATION_FAILED: ' + check.issues.join('; '));

    fs.mkdirSync(generatedSvgDir, {recursive: true});
    const ext = path.extname(srcPath).toLowerCase();
    const relPath = `assets/generated/${id}${ext}`;
    const destPath = path.join(ws.publicDir, relPath);
    if (path.resolve(srcPath) !== path.resolve(destPath)) {
      fs.copyFileSync(srcPath, destPath);
    }
    let {local, videoRegistryPath} = getCombinedRegistryForVideo(ws.base);
    const entry = {
      id,
      name,
      description,
      kind: 'raster-image',
      source,
      license,
      width: check.width,
      height: check.height,
      style: 'illustrated-raster',
      animatable: false,
      parts: [],
      path: relPath,
      version: '1.0.0',
      sha256: check.sha256,
      tags: [id, ...String(name).toLowerCase().split(/\s+/)],
      semanticRoles: ['situation', 'illustration'],
      createdAt: new Date().toISOString(),
    };
    local = upsertAssetEntry(local, entry);
    saveRegistry(videoRegistryPath, local);
    writeGeneratedAssetsModule(ws.base, getCombinedRegistryForVideo(ws.base).merged);
    const out = {registered: entry.id, width: check.width, height: check.height, path: relPath};
    console.log(JSON.stringify(out, null, 2));
    return out;
  }

  if (mode === '--validate') {
    const {merged} = getCombinedRegistryForVideo(ws.base);
    const issues = [];
    let checkedAssets = 0;
    for (const entry of merged) {
      checkedAssets++;
      const localFile = entry.path ? path.join(ws.publicDir, entry.path) : null;
      const sharedFile = entry.path ? path.join(project, 'public', entry.path) : null;
      const actualFile = localFile && fs.existsSync(localFile) ? localFile : sharedFile && fs.existsSync(sharedFile) ? sharedFile : null;
      if (entry.kind === 'svg') {
        if (!actualFile) {
          issues.push(`ASSET_FILE_MISSING (${entry.id}): ${entry.path}`);
          continue;
        }
        const res = validateSvgAsset(fs.readFileSync(actualFile, 'utf8'));
        if (!res.valid) issues.push(`ASSET_SVG_INVALID (${entry.id}): ${res.issues.join('; ')}`);
      } else if (entry.kind === 'raster-image') {
        if (!actualFile) {
          issues.push(`ASSET_FILE_MISSING (${entry.id}): ${entry.path}`);
          continue;
        }
        const res = validateRasterAsset(actualFile, entry);
        if (!res.valid) issues.push(`ASSET_RASTER_INVALID (${entry.id}): ${res.issues.join('; ')}`);
      }
    }
    const componentSafety = auditVideoVisualsDir(ws.base);
    writeGeneratedAssetsModule(ws.base, merged);
    detectAndSaveAssetNeeds(ws, slug);
    const report = {
      status: issues.length ? 'failed' : 'passed',
      checkedAssets,
      componentFilesChecked: componentSafety.filesChecked,
      issues,
    };
    const qaFile = path.join(ws.workDir, 'qa/asset-audit.json');
    fs.mkdirSync(path.dirname(qaFile), {recursive: true});
    fs.writeFileSync(qaFile, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    if (issues.length) process.exitCode = 1;
    return report;
  }

  throw Error('Unknown mode: ' + mode);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runSyntheticAssetsCli();
}
