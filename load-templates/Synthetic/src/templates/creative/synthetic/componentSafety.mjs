import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_EXTERNAL_IMPORTS = new Set(['react', 'remotion', 'lucide-react']);

function isAllowedImport(specifier) {
  if (ALLOWED_EXTERNAL_IMPORTS.has(specifier)) return true;
  if (specifier === './index' || specifier === '../src/visuals' || specifier.startsWith('./') || specifier.startsWith('../')) {
    // Allow synthetic template imports and local video helper modules, forbid escaping into scripts or external node modules
    if (specifier.includes('/scripts/') || specifier.includes('\\scripts\\')) return false;
    return true;
  }
  return false;
}

const FORBIDDEN_PATTERNS = [
  {name: 'fetch()', regex: /\bfetch\s*\(/},
  {name: 'XMLHttpRequest', regex: /\bXMLHttpRequest\b/},
  {name: 'WebSocket', regex: /\bWebSocket\b/},
  {name: 'eval()', regex: /\beval\s*\(/},
  {name: 'new Function()', regex: /\bnew\s+Function\s*\(/},
  {name: 'Date.now()', regex: /\bDate\s*\.\s*now\s*\(/},
  {name: 'new Date()', regex: /\bnew\s+Date\s*\(/},
  {name: 'Math.random()', regex: /\bMath\s*\.\s*random\s*\(/},
  {name: 'performance.now()', regex: /\bperformance\s*\.\s*now\s*\(/},
  {name: 'setTimeout()', regex: /\bsetTimeout\s*\(/},
  {name: 'setInterval()', regex: /\bsetInterval\s*\(/},
  {name: 'requestAnimationFrame()', regex: /\brequestAnimationFrame\s*\(/},
  {name: 'dangerouslySetInnerHTML', regex: /\bdangerouslySetInnerHTML\b/},
  {name: 'window.open', regex: /\bwindow\s*\.\s*open\b/},
  {name: 'document.cookie', regex: /\bdocument\s*\.\s*cookie\b/},
  {name: 'localStorage', regex: /\blocalStorage\b/},
  {name: 'process.env', regex: /\bprocess\s*\.\s*env\b/},
  {name: 'require()', regex: /\brequire\s*\(/},
];

export function auditCustomComponentSource(sourceCode, fileName = 'custom-visual.tsx') {
  const issues = [];
  const src = String(sourceCode ?? '');
  if (!src.trim()) {
    return {safe: false, issues: [`EMPTY_COMPONENT_SOURCE (${fileName})`]};
  }
  if (Buffer.byteLength(src, 'utf8') > 256 * 1024) {
    issues.push(`COMPONENT_SIZE_LIMIT (${fileName}): exceeds 256KB`);
  }

  // Strip single-line and block comments before checking calls (preserve string checking cleanly)
  const stripped = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  const importRe = /^\s*import\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/gm;
  let m;
  while ((m = importRe.exec(stripped))) {
    const spec = m[1];
    if (!isAllowedImport(spec)) {
      issues.push(`FORBIDDEN_IMPORT (${fileName}): import "${spec}" is not in Synthetic sandbox whitelist`);
    }
  }

  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.regex.test(stripped)) {
      issues.push(`FORBIDDEN_API (${fileName}): "${rule.name}" violates deterministic sandbox safety`);
    }
  }

  if (!/\bexport\s+(?:const|function|default)\b/.test(stripped)) {
    issues.push(`MISSING_EXPORT (${fileName}): component file must export customVisuals or a React component`);
  }

  return {
    safe: issues.length === 0,
    issues,
  };
}

export function auditVideoVisualsDir(videoBase) {
  const visualsDir = path.join(videoBase, 'src', 'visuals');
  if (!fs.existsSync(visualsDir)) {
    return {safe: true, filesChecked: 0, issues: []};
  }
  const files = fs
    .readdirSync(visualsDir, {withFileTypes: true})
    .filter(e => e.isFile() && /\.(tsx?|mjs|js)$/.test(e.name))
    .map(e => path.join(visualsDir, e.name));
  const issues = [];
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8');
    const res = auditCustomComponentSource(code, path.relative(videoBase, file).replaceAll('\\', '/'));
    if (!res.safe) issues.push(...res.issues);
  }
  if (issues.length) {
    throw Error('UNSAFE_CUSTOM_COMPONENT: ' + issues.join(' | '));
  }
  return {safe: true, filesChecked: files.length, issues: []};
}

