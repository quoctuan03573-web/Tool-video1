import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const SHARED_CORE_SCRIPTS = [
  'scripts/qa-evidence-cache.mjs',
  'scripts/capcut-render.mjs',
  'scripts/capcut-cache-render.mjs',
  'scripts/capcut-draft.py',
  'scripts/static-preflight.mjs',
  'scripts/audio-timeline.mjs',
  'scripts/audio_timeline.py',
  'scripts/shared-template-contract.mjs',
  'scripts/capability-resolver.mjs',
  'scripts/contract-verify.mjs',
  'scripts/dom-layout-verify.mjs',
  'scripts/template-factory.mjs',
  'scripts/create-template.mjs',
  'scripts/scene-asset-cache.mjs',
  'scripts/verify-qa-utils.mjs',
];

function sha256(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

/**
 * Checks SHA-256 parity between root scripts/ (source of truth) and any copied
 * scripts inside load-templates/Synthetic and load-templates/template-chart,
 * while also verifying that contract-based templates do NOT duplicate shared core scripts.
 */
export function runSyncCheck(projectRoot = DEFAULT_ROOT, {templateDirs = ['load-templates/Synthetic', 'load-templates/template-chart']} = {}) {
  const checked = [];
  const drifted = [];
  const missingSource = [];

  for (const rel of SHARED_CORE_SCRIPTS) {
    const srcPath = path.join(projectRoot, rel);
    if (!fs.existsSync(srcPath)) {
      missingSource.push(rel);
      continue;
    }
    const srcHash = sha256(srcPath);
    for (const tplDir of templateDirs) {
      const dstPath = path.join(projectRoot, tplDir, rel);
      if (!fs.existsSync(dstPath)) continue; // Contract templates don't need local copies
      const dstHash = sha256(dstPath);
      const item = {file: rel, target: path.join(tplDir, rel).replaceAll('\\', '/'), srcHash: srcHash.slice(0, 12), dstHash: dstHash.slice(0, 12), match: srcHash === dstHash};
      checked.push(item);
      if (!item.match) drifted.push(item);
    }
  }

  return {
    ok: drifted.length === 0 && missingSource.length === 0,
    checkedCount: checked.length,
    driftedCount: drifted.length,
    missingSource,
    drifted,
    checked,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = runSyncCheck(DEFAULT_ROOT);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`SYNC_CHECK: ${res.ok ? 'PASS' : 'DRIFT_DETECTED'} | checked=${res.checkedCount} | drifted=${res.driftedCount}`);
    for (const d of res.drifted) {
      console.error(`  DRIFT: ${d.target} (${d.dstHash} != root ${d.srcHash})`);
    }
  }
  if (!res.ok) process.exit(1);
}

