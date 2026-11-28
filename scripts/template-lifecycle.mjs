import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import ts from 'typescript';

export const hashFile = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
export function inside(root, relative) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative) || /^[A-Za-z]:/.test(relative) || relative.split(/[\\/]/).includes('..')) throw new Error(`Unsafe path: ${relative}`);
  const target = path.resolve(root, relative);
  if (!target.startsWith(path.resolve(root) + path.sep)) throw new Error(`Path escapes project: ${relative}`);
  let current = root;
  for (const part of path.relative(root, target).split(path.sep)) {
    current = path.join(current, part);
    if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) throw new Error(`Linked path is not allowed: ${relative}`);
  }
  return target;
}
export function filesUnder(directory) {
  if (!fs.existsSync(directory)) return [];
  if (fs.lstatSync(directory).isSymbolicLink()) return [];
  if (fs.statSync(directory).isFile()) return [directory];
  return fs.readdirSync(directory).flatMap((name) => filesUnder(path.join(directory, name)));
}
export function registryEntries(source) {
  const ast = ts.createSourceFile('registry.ts', source, ts.ScriptTarget.Latest, true);
  let array;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(ast) === 'TEMPLATE_REGISTRY') {
      let init = node.initializer;
      while (init && (ts.isAsExpression(init) || ts.isSatisfiesExpression(init))) init = init.expression;
      if (init && ts.isArrayLiteralExpression(init)) array = init;
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  if (!array) throw new Error('Could not parse TEMPLATE_REGISTRY.');
  return array.elements.map((node) => {
    if (!ts.isObjectLiteralExpression(node)) throw new Error('Registry entries must be object literals.');
    const fields = {};
    for (const prop of node.properties) {
      if (ts.isPropertyAssignment(prop) && ts.isStringLiteralLike(prop.initializer)) fields[prop.name.getText(ast).replace(/['"]/g, '')] = prop.initializer.text;
    }
    if (!fields.id) throw new Error('Registry entry is missing a literal id.');
    let end = node.end;
    while (/\s/.test(source[end] ?? '') && end < source.length) end++;
    if (source[end] === ',') end++;
    else end = node.end;
    return {...fields, start: node.getStart(ast), end};
  });
}

// Conservative dependency detection includes generated source and documentation.
export function references(root, file, target) {
  const text = fs.readFileSync(file, 'utf8');
  const rel = path.relative(root, target).replaceAll('\\', '/');
  if (text.includes(rel) || text.includes(rel.replace(/^public\//, ''))) return true;
  if (!/\.[cm]?[jt]sx?$/.test(file)) return false;
  const imports = ts.preProcessFile(text, true, true).importedFiles;
  return imports.some(({fileName}) => {
    if (!fileName.startsWith('.')) return false;
    const base = path.resolve(path.dirname(file), fileName);
    return [base, ...['.ts', '.tsx', '.js', '.mjs', '.json', '/index.ts', '/index.tsx', '/index.js'].map((ext) => base + ext)].includes(target);
  });
}
