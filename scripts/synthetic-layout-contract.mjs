import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function layoutRuntimeFiles(project, videoBase) {
  const folder = 'src/templates/creative/synthetic';
  const files = fs
    .readdirSync(path.join(project, folder))
    .filter(n => /\.(tsx?|mjs|mts)$/.test(n))
    .map(n => folder + '/' + n);
  if (fs.existsSync(path.join(project, 'package-lock.json'))) files.push('package-lock.json');
  for (const relative of [
    'scripts/template-chart-source-contract.mjs',
    'scripts/synthetic-layout-contract.mjs',
    'scripts/synthetic-verify.mjs',
    'scripts/verify-qa-utils.mjs',
    'scripts/qa-evidence-cache.mjs',
    'src/motion/filter-reflow.mjs','src/motion/behaviors.mjs','scripts/scene-asset-cache.mjs',
    'scripts/synthetic-assets.mjs',
    'scripts/synthetic-frame-audit.py',
    'scripts/capcut-render.mjs','scripts/capcut-cache-render.mjs','scripts/capcut-clip-validation.mjs','scripts/capcut-cache-validation.py',
    'scripts/capcut-native-motion.py','scripts/capcut-native-prepare.mjs','scripts/capcut-native-capture.tsx','scripts/capcut-draft.py',
  ]) {
    if (fs.existsSync(path.join(project, relative))) files.push(relative);
  }
  if (videoBase) {
    const collect = (dir, accept, skipRendered = false) => {
      if (!fs.existsSync(dir)) return;
      for (const name of fs.readdirSync(dir)) {
        const file = path.join(dir, name);
        const stat = fs.lstatSync(file);
        if (stat.isSymbolicLink()) throw Error('QA dependencies must be local files: ' + file);
        if (stat.isDirectory()) {
          if (!skipRendered || name !== 'rendered') collect(file, accept, skipRendered);
        } else if (accept(file)) {
          files.push(path.relative(project, file).replaceAll('\\', '/'));
        }
      }
    };
    collect(path.join(videoBase, 'src'), file => /\.(tsx?|mjs|json)$/.test(file));
    const nativePaper = path.join(videoBase, 'public/paper-background.png');
    collect(path.join(videoBase, 'public'), file => file !== nativePaper && /\.(svg|png|jpe?g|webp)$/i.test(file), true);
    for (const relative of [
      'config/source-facts.json',
      'config/chart-subtitles.json',
      'public/timeline.json',
      'public/assets/generated/registry.json',
      'config/chart-preparation.json',
      'script/script.json',
    ]) {
      const file = path.join(videoBase, relative);
      if (fs.existsSync(file)) files.push(path.relative(project, file).replaceAll('\\', '/'));
    }
  }
  return Object.fromEntries(
    files.sort().map(relative => [
      relative,
      crypto.createHash('sha256').update(fs.readFileSync(path.join(project, relative))).digest('hex'),
    ]),
  );
}

export function planFingerprint(plan) {
  return crypto.createHash('sha256').update(JSON.stringify(plan)).digest('hex');
}
