import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const result = spawnSync(process.execPath, ['scripts/sync-templates.mjs', '--package', 'template-chart'], {cwd: project, stdio: 'inherit'});
process.exit(result.status ?? 1);
