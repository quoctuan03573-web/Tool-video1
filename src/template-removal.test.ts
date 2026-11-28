import {afterEach, describe, expect, it} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const roots: string[] = [];
const project = process.cwd();
function write(root: string, name: string, content: string) {
  const dest = path.join(root, name);
  fs.mkdirSync(path.dirname(dest), {recursive: true}); fs.writeFileSync(dest, content);
}
function fixture() {
  const root = fs.mkdtempSync(path.join(project, '.template-test-')); roots.push(root);
  for (const name of ['remove-template.mjs', 'sync-templates.mjs', 'template-lifecycle.mjs']) write(root, `scripts/${name}`, fs.readFileSync(path.join(project, 'scripts', name), 'utf8'));
  write(root, 'package.json', JSON.stringify({type: 'module', dependencies: {react: '^18.0.0', remotion: '4.0.451'}}));
  write(root, 'src/templates/registry.ts', 'export const TEMPLATE_REGISTRY = [];');
  return root;
}
function run(root: string, script: string, ...args: string[]) {
  return spawnSync(process.execPath, [path.join(root, 'scripts', script + '.mjs'), ...args], {cwd: root, encoding: 'utf8'});
}
function install(root: string, id = 'future/new-paper') {
  const folder = `load-templates/new-package`;
  const source = `src/templates/${id}`;
  const doc = `docs/templates/${id}.md`;
  write(root, `${folder}/${source}/index.ts`, 'export const example = 1;');
  write(root, `${folder}/${doc}`, '# Example');
  write(root, `${folder}/public/assets/private-drawing.svg`, '<svg/>');
  write(root, `${folder}/template-package.json`, JSON.stringify({packageId: 'new-package', version: '1.0.0', templateId: id, registryEntry: {id, name: 'New', behavior: 'creative', category: 'future', description: 'New', aspectRatio: '9:16', assetManifestPath: null, specDocPath: doc}, files: [source, doc, 'public/assets/private-drawing.svg'], dependencies: {npm: {}}}));
  const result = run(root, 'sync-templates', '--package', 'new-package', '--skip-install');
  expect(result.status, result.stderr).toBe(0);
}
afterEach(() => {
  for (const root of roots.splice(0)) {
    if (!root.startsWith(project + path.sep + '.template-test-')) throw new Error('Unsafe fixture cleanup');
    fs.rmSync(root, {recursive: true, force: true});
  }
});
describe('template removal CLI', () => {
  it('removes a future package, backs it up, skips bulk sync and allows explicit reinstall', () => {
    const root = fixture(); install(root);
    const result = run(root, 'remove-template', '--template', 'future/new-paper');
    expect(result.status, result.stderr).toBe(0);
    expect(fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8')).not.toContain('future/new-paper');
    expect(fs.existsSync(path.join(root, 'src/templates/future/new-paper/index.ts'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'public/assets/private-drawing.svg'))).toBe(false);
    const state = JSON.parse(fs.readFileSync(path.join(root, '.template-sync-state.json'), 'utf8'));
    expect(fs.existsSync(path.join(root, state.removedTemplates['future/new-paper'].backup, 'src/templates/future/new-paper/index.ts'))).toBe(true);
    expect(run(root, 'sync-templates', '--skip-install').stdout).toContain('Removed template skipped');
    expect(fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8')).not.toContain('future/new-paper');
    expect(run(root, 'sync-templates', '--package', 'new-package', '--skip-install').status).toBe(0);
    expect(fs.existsSync(path.join(root, 'public/assets/private-drawing.svg'))).toBe(true);
  });
  it('preserves generated-video imports and transitive dependencies', () => {
    const root = fixture(); install(root);
    write(root, 'src/templates/future/new-paper/index.ts', "export {part} from './part';");
    write(root, 'src/templates/future/new-paper/part.ts', 'export const part = 1;');
    write(root, 'videos/saved-video/src/VideoContent.tsx', "import {part} from '../../../src/templates/future/new-paper';");
    expect(run(root, 'remove-template', '--template', 'future/new-paper').status).toBe(0);
    expect(fs.existsSync(path.join(root, 'src/templates/future/new-paper/part.ts'))).toBe(true);
  });
  it('supports built-ins with single quotes, comments and a shared spec document', () => {
    const root = fixture();
    write(root, 'src/templates/registry.ts', "export const TEMPLATE_REGISTRY = [/* { comment } */ {id:'built/in', specDocPath:'docs/templates/shared.md'}, {id:'another/one', specDocPath:'docs/templates/shared.md'}];");
    write(root, 'docs/templates/shared.md', '# shared');
    write(root, 'src/templates/built/in/index.ts', 'export const x = 1;');
    expect(run(root, 'remove-template', '--template', 'built/in').status).toBe(0);
    expect(fs.existsSync(path.join(root, 'src/templates/built/in/index.ts'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'docs/templates/shared.md'))).toBe(true);
    expect(fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8')).toContain("another/one");
  });
  it('dry-run, unknown IDs and traversal do not mutate files', () => {
    const root = fixture(); install(root);
    const before = fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8');
    expect(run(root, 'remove-template', '--template', 'future/new-paper', '--dry-run').status).toBe(0);
    expect(run(root, 'remove-template', '--template', 'missing/item').status).toBe(1);
    expect(run(root, 'remove-template', '--template', '../outside').status).toBe(1);
    expect(fs.readFileSync(path.join(root, 'src/templates/registry.ts'), 'utf8')).toBe(before);
    expect(fs.existsSync(path.join(root, '.template-removal-backups'))).toBe(false);
  });
  it('preserves modified assets and assets owned by another package', () => {
    const root = fixture(); install(root);
    write(root, 'public/assets/private-drawing.svg', '<svg>changed</svg>');
    expect(run(root, 'remove-template', '--template', 'future/new-paper').status).toBe(0);
    expect(fs.readFileSync(path.join(root, 'public/assets/private-drawing.svg'), 'utf8')).toBe('<svg>changed</svg>');
    const second = fixture(); install(second);
    const file = path.join(second, '.template-sync-state.json');
    const state = JSON.parse(fs.readFileSync(file, 'utf8'));
    state.synced['another@1'] = {templateId: 'another/one', installedFiles: [{path: 'public/assets/private-drawing.svg'}]};
    fs.writeFileSync(file, JSON.stringify(state));
    expect(run(second, 'remove-template', '--template', 'future/new-paper').status).toBe(0);
    expect(fs.existsSync(path.join(second, 'public/assets/private-drawing.svg'))).toBe(true);
  });
});
