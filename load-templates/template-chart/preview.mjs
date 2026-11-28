import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const result = spawnSync(process.execPath, ['scripts/template-chart-preview.mjs', ...process.argv.slice(2)], {cwd: project, stdio: 'inherit'});
process.exit(result.status ?? 1);
