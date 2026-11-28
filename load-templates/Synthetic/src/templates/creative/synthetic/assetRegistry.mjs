import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function computeAssetHash(content) {
  return crypto.createHash('sha256').update(content).digest('hex');
}

export function loadRegistry(registryPath) {
  if (!registryPath || !fs.existsSync(registryPath)) {
    return {schemaVersion: 2, assets: []};
  }
  const raw = JSON.parse(fs.readFileSync(registryPath, 'utf8').replace(/^\uFEFF/, ''));
  const assets = Array.isArray(raw?.assets) ? raw.assets : [];
  return {schemaVersion: 2, assets};
}

export function saveRegistry(registryPath, registry) {
  fs.mkdirSync(path.dirname(registryPath), {recursive: true});
  const payload = {
    schemaVersion: 2,
    assets: Array.isArray(registry?.assets) ? registry.assets : registry,
  };
  fs.writeFileSync(registryPath, JSON.stringify(payload, null, 2));
  return payload;
}

export function upsertAssetEntry(entries, entry) {
  if (!entry?.id) throw Error('ASSET_METADATA_INVALID: asset entry requires id.');
  if (!entry?.name || !entry?.kind || !entry?.source || !entry?.license) {
    throw Error(`ASSET_METADATA_INVALID (${entry.id}): requires name, kind, source, license.`);
  }
  const list = Array.isArray(entries) ? [...entries] : [];
  const byId = list.findIndex(item => item.id === entry.id);
  const byHash = entry.sha256 ? list.findIndex(item => item.sha256 === entry.sha256 && item.kind === entry.kind) : -1;
  const idx = byId >= 0 ? byId : byHash;
  const normalized = {
    version: '1.0.0',
    animatable: entry.kind !== 'raster-image',
    parts: [],
    tags: [],
    semanticRoles: [],
    style: 'synthetic-illustrated-paper',
    ...entry,
  };
  if (idx >= 0) {
    list[idx] = {...list[idx], ...normalized};
  } else {
    list.push(normalized);
  }
  return list;
}

export function findAssetById(entries, id) {
  return (entries ?? []).find(item => item.id === id) ?? null;
}

function readPngDimensions(buf) {
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return {width: buf.readUInt32BE(16), height: buf.readUInt32BE(20)};
}

function readJpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) break;
    const marker = buf[offset + 1];
    const len = buf.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7)};
    }
    if (len < 2) break;
    offset += 2 + len;
  }
  return null;
}

function readWebpDimensions(buf) {
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X' && buf.length >= 30) {
    const w = 1 + buf.readUIntLE(24, 3);
    const h = 1 + buf.readUIntLE(27, 3);
    return {width: w, height: h};
  }
  if (chunk === 'VP8 ' && buf.length >= 30) {
    return {width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff};
  }
  if (chunk === 'VP8L' && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    return {width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1};
  }
  return null;
}

export function validateRasterAsset(filePath, metadata = {}) {
  const issues = [];
  if (!filePath || !fs.existsSync(filePath)) {
    return {valid: false, issues: ['RASTER_FILE_MISSING: ' + filePath], width: 0, height: 0};
  }
  const ext = path.extname(filePath).toLowerCase();
  if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    issues.push('RASTER_UNSUPPORTED_FORMAT: ' + ext);
  }
  const buf = fs.readFileSync(filePath);
  const dims = readPngDimensions(buf) ?? readJpegDimensions(buf) ?? readWebpDimensions(buf);
  if (!dims || dims.width < 128 || dims.height < 128) {
    issues.push(`RASTER_LOW_RESOLUTION: ${dims ? `${dims.width}x${dims.height}` : 'unreadable'}, require >= 128x128.`);
  }
  if (!metadata.source?.trim() || !metadata.license?.trim()) {
    issues.push('RASTER_PROVENANCE_REQUIRED: source and license must be declared.');
  }
  return {
    valid: issues.length === 0,
    issues,
    width: dims?.width ?? 0,
    height: dims?.height ?? 0,
    sha256: computeAssetHash(buf),
  };
}

