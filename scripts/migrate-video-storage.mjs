// One-time migration of legacy project data. Moves rather than deletes media.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {initializeVideo} from './video-workspace.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const active = process.argv[2];
if (!active) throw new Error('Usage: node scripts/migrate-video-storage.mjs <active-slug>');
const ws = initializeVideo(root, active);
function move(source, destination) {
  for (const target of [source, destination]) {
    if (!path.resolve(target).startsWith(root + path.sep)) throw new Error('Migration path outside project');
  }
  if (!fs.existsSync(source)) return;
  if (fs.lstatSync(source).isSymbolicLink()) throw new Error(`Refusing to move junction ${source}`);
  if (fs.existsSync(destination)) throw new Error(`Destination already exists: ${destination}`);
  fs.mkdirSync(path.dirname(destination), {recursive: true});
  fs.renameSync(source, destination);
  console.log(`${path.relative(root, source)} -> ${path.relative(root, destination)}`);
}
for (const item of fs.readdirSync(path.join(root, 'public'), {withFileTypes: true})) {
  if (item.isDirectory() && /^\d{4}-\d{2}-\d{2}-/.test(item.name)) {
    const target = initializeVideo(root, item.name);
    // initialize creates an empty public dir; move children with conflict checks.
    const source = path.join(root, 'public', item.name);
    for (const child of fs.readdirSync(source)) move(path.join(source, child), path.join(target.publicDir, child));
    fs.rmdirSync(source); // empty only, never recursive
  }
}
for (const name of ['Root.tsx', 'Video.tsx', 'VideoContent.tsx', 'approvedScript.json', 'spec.json']) move(path.join(root, 'src', name), path.join(ws.sourceDir, name));
move(path.join(root, 'src', 'scenes'), path.join(ws.sourceDir, 'scenes'));
function updateImports(directory) {
  for (const item of fs.readdirSync(directory, {withFileTypes: true})) {
    const file = path.join(directory, item.name);
    if (item.isDirectory()) updateImports(file);
    else if (/\.tsx?$/.test(item.name)) {
      const depth = path.relative(ws.sourceDir, directory).split(path.sep).filter(Boolean).length;
      const prefix = '../'.repeat(3 + depth) + 'src/templates/';
      let text = fs.readFileSync(file, 'utf8').replace(/(['"])(?:\.\/|\.\.\/)templates\//g, `$1${prefix}`);
      text = text.replace('staticFile(`${slug}/voice.mp3`)', "staticFile('voice.mp3')");
      fs.writeFileSync(file, text);
    }
  }
}
updateImports(ws.sourceDir);
// Historical scratch data has no reliable per-video ownership: preserve in a
// clearly named archive inside videos instead of guessing or discarding it.
const archive = initializeVideo(root, 'legacy-workspace-review');
for (const name of ['tmp', 'out', 'package-check-HhhcMW']) {
  try { move(path.join(root, name), path.join(archive.base, name)); }
  catch (error) {
    if (error.code !== 'EPERM') throw error;
    console.warn(`Locked historical fixture left in place: ${name}. ${error.code}`);
  }
}
fs.writeFileSync(path.join(archive.base, 'README.md'), 'Historical scratch files and old exports moved from project tmp/out. Ownership is uncertain; inspect before deleting. These are not required by the new workflow.\n');
fs.writeFileSync(path.join(root, 'src', 'Root.tsx'), "// Shared tool entry; video code belongs in videos/<slug>/src/Root.tsx.\nthrow new Error('Select a video: npm run studio -- <slug> or npm run render -- <slug>');\nexport {};\n");
fs.writeFileSync(path.join(ws.base, 'video.json'), JSON.stringify({storageVersion: 2, compositionId: 'Video', sharedAssets: ['assets/illustrated-paper-clean/writing-hand-reference.png']}, null, 2));
