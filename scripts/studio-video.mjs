import path from 'node:path';
import {fileURLToPath} from 'node:url';
const slug = process.argv[2];
if (!slug) throw new Error('Usage: npm run studio -- <slug>');
process.argv = [process.argv[0], path.join(path.dirname(fileURLToPath(import.meta.url)), 'video.mjs'), slug, '--studio'];
await import('./video.mjs');
