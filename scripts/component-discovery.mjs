import fs from 'node:fs';
import path from 'node:path';

export const COMPONENT_INDEX = 'engineering-knowledge/capability-index.json';

const normalize = value => (' ' + String(value ?? '')
  .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd')
  .replace(/[^a-z0-9]+/g, ' ').trim() + ' ');

function localFile(project, relative, directory) {
  if (typeof relative !== 'string' || !relative.startsWith(directory + '/')) return null;
  const root = path.resolve(project, directory);
  const file = path.resolve(project, relative);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return null;
  if (!fs.realpathSync(file).startsWith(fs.realpathSync(root) + path.sep)) return null;
  return fs.statSync(file).isFile() ? file : null;
}

function entries(project) {
  const file = path.join(project, COMPONENT_INDEX);
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')).shared?.components ?? [];
}

function isRunnable(project, entry) {
  if (entry.status !== 'local-runtime' || entry.audio !== 'silent' || !/^[A-Za-z_$][\w$]*$/.test(entry.exportName)) return false;
  const file = localFile(project, entry.module, entry.kind === 'tool' ? 'scripts' : 'src');
  if (!file) return false;
  const name = entry.exportName.replace(/\$/g, '\\$');
  return new RegExp(`\\bexport\\s+(?:async\\s+)?(?:const|function|class)\\s+${name}(?![\\w$])`).test(fs.readFileSync(file, 'utf8'));
}

export function localComponentSources(project) {
  return [...new Set(entries(project)
    .map(entry => localFile(project, entry.module, entry.kind === 'tool' ? 'scripts' : 'src')).filter(Boolean))];
}

export function findLocalComponents(project, intent, aspectRatio = '9:16') {
  const text = normalize(intent);
  return entries(project).flatMap(entry => {
    if (!entry.aspectRatios?.includes(aspectRatio) || !entry.matchGroups?.length) return [];
    const matches = entry.matchGroups.map(group => group.filter(phrase => text.includes(normalize(phrase))));
    if (matches.some(group => !group.length) || !isRunnable(project, entry)) return [];
    // Score the most specific phrase per group; overlapping aliases should not inflate rank.
    const specificity = matches.reduce((score, group) =>
      score + Math.max(...group.map(phrase => normalize(phrase).trim().split(' ').length)), 0);
    return [{
      specificity,
      id: entry.id, purpose: entry.purpose, status: entry.status,
      ...(entry.kind === 'tool' && {kind: entry.kind}),
      aspectRatio, matchedPhrases: matches.flat(),
    }];
  }).sort((a, b) => b.specificity - a.specificity || a.id.localeCompare(b.id)).slice(0, 3)
    .map(({specificity, ...candidate}) => candidate);
}

export function loadLocalComponent(project, id) {
  const entry = entries(project).find(component => component.id === id);
  if (!entry || !isRunnable(project, entry)) throw Error(`Unknown or unavailable local component: ${id}`);
  const guide = localFile(project, entry.guide, 'docs');
  if (!guide) throw Error(`Missing local component guide: ${id}`);
  const {matchGroups, ...component} = entry;
  return {component, document: {path: entry.guide, text: fs.readFileSync(guide, 'utf8')}};
}
