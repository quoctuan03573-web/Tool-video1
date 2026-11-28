import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ENGINEERING_KNOWLEDGE_VERSION = '1.0.0';
const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function readText(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '') : '';
}

function normalizeTemplateId(templateId = '') {
  const s = String(templateId).trim().toLowerCase();
  if (!s) return 'unknown';
  if (s === 'synthetic') return 'creative/synthetic';
  if (s === 'template-chart' || s === 'chart') return 'creative/template-chart';
  if (s === 'research-model-intro-flow') return 'creative/research-model-intro-flow';
  return s;
}

function guidanceSlug(templateId) {
  const norm = normalizeTemplateId(templateId);
  if (norm === 'creative/synthetic') return 'synthetic';
  if (norm === 'creative/template-chart') return 'chart';
  if (norm === 'creative/research-model-intro-flow') return 'research-model';
  return norm.replace(/^creative\//, '');
}

/**
 * Loads a compact, template- and capability-filtered engineering brief.
 * Never loads full historical reports or irrelevant template rules.
 */
export function loadKnowledgeBrief(options = {}) {
  const {
    templateId = 'creative/synthetic',
    orchestrationMode = 'continuous-canvas',
    capabilities = [],
    projectRoot = DEFAULT_ROOT,
  } = options;

  const ekDir = path.join(projectRoot, 'engineering-knowledge');
  const normId = normalizeTemplateId(templateId);
  const slug = guidanceSlug(normId);
  const capSet = new Set([
    ...capabilities.map(c => String(c).toLowerCase()),
    String(orchestrationMode).toLowerCase(),
    normId,
  ]);

  const registry = readJson(path.join(ekDir, 'known-issues.json'));
  const capIndex = readJson(path.join(ekDir, 'capability-index.json'));
  const guidancePath = path.join(ekDir, 'template-guidance', `${slug}.md`);
  const templateGuidance = fs.existsSync(guidancePath) ? readText(guidancePath) : null;
  const preferencesText = readText(path.join(ekDir, 'user-production-preferences.md'));
  const invariantsText = readText(path.join(ekDir, 'production-invariants.md'));

  const relevantIssues = (registry.issues ?? []).filter(issue => {
    if (issue.status === 'superseded' || issue.status === 'deprecated') return false;
    const scopes = String(issue.scope ?? 'global').split(',').map(s => s.trim().toLowerCase());
    if (scopes.includes('global')) {
      if (orchestrationMode === 'scene-based' && (issue.applicableCapabilities ?? []).every(c => c === 'continuous-canvas')) {
        return false;
      }
      return true;
    }
    if (scopes.includes(normId) || scopes.includes(String(orchestrationMode).toLowerCase())) return true;
    return (issue.applicableCapabilities ?? []).some(c => capSet.has(String(c).toLowerCase()));
  });

  const excludedTemplateGuidance = Object.keys(capIndex.templates ?? {}).filter(id => id !== normId);
  const templateCapabilityEntry = capIndex.templates?.[normId] ?? null;

  const compactIssues = relevantIssues.map(i => ({
    id: i.id,
    gate: i.runtimeGate,
    rule: i.preventionRule,
  }));

  const brief = {
    version: ENGINEERING_KNOWLEDGE_VERSION,
    templateId: normId,
    orchestrationMode,
    motionDirection:
      normId === 'creative/synthetic' || normId === 'creative/template-chart'
        ? 'high-activity-action-driven-motion-graphics'
        : 'template-owned',
    loadedSources: [
      'engineering-knowledge/production-invariants.md (ref)',
      'engineering-knowledge/user-production-preferences.md (ref)',
      'engineering-knowledge/known-issues.json (compact-filtered)',
      'engineering-knowledge/capability-index.json (filtered)',
      ...(templateGuidance ? [`engineering-knowledge/template-guidance/${slug}.md`] : []),
    ],
    excludedTemplates: excludedTemplateGuidance,
    historicalReportsLoaded: false,
    templateCapabilityEntry,
    templateGuidance,
    relevantIssueCount: compactIssues.length,
    relevantIssues: compactIssues,
    activeRulePrecedence: [
      'explicit-user-request',
      'saved-project-config',
      'global-technical-invariants',
      'user-production-preferences',
      'template-specific-guidance',
    ],
    contextBytes:
      Buffer.byteLength(templateGuidance ?? '', 'utf8') +
      Buffer.byteLength(JSON.stringify(compactIssues), 'utf8') +
      Buffer.byteLength(JSON.stringify(templateCapabilityEntry ?? {}), 'utf8'),
  };

  return brief;
}

/**
 * Detects contradictions among active rules/preferences.
 */
export function detectKnowledgeContradictions(rulesOrRoot = DEFAULT_ROOT) {
  const contradictions = [];

  if (Array.isArray(rulesOrRoot)) {
    const activeByKey = new Map();
    for (const rule of rulesOrRoot) {
      if ((rule.status ?? 'active') !== 'active') continue;
      const key = rule.policyKey ?? rule.key;
      if (!key) continue;
      if (activeByKey.has(key) && activeByKey.get(key).value !== rule.value) {
        contradictions.push({
          code: 'CONTRADICTORY_ACTIVE_RULES',
          policyKey: key,
          values: [activeByKey.get(key).value, rule.value],
          message: `Conflicting active values for "${key}": ${activeByKey.get(key).value} vs ${rule.value}`,
        });
      } else {
        activeByKey.set(key, rule);
      }
    }
    return {ok: contradictions.length === 0, contradictions};
  }

  const projectRoot = typeof rulesOrRoot === 'string' ? rulesOrRoot : DEFAULT_ROOT;
  const prefsPath = path.join(projectRoot, 'engineering-knowledge/user-production-preferences.md');
  const text = readText(prefsPath);
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const m = /^\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|/.exec(line);
    if (m) rows.push({policyKey: m[1], value: m[2], status: m[3]});
  }
  return detectKnowledgeContradictions(rows);
}

/**
 * Self-updating Known Issue Registry helper: validates schema, prevents duplicates,
 * and returns updated registry (dryRun=true by default unless write=true).
 */
export function recordKnownIssue(entry, options = {}) {
  const {projectRoot = DEFAULT_ROOT, write = false} = options;
  const regPath = path.join(projectRoot, 'engineering-knowledge/known-issues.json');
  const registry = readJson(regPath);
  const issues = Array.isArray(registry.issues) ? [...registry.issues] : [];

  const required = ['id', 'title', 'severity', 'scope', 'status', 'rootCause', 'preventionRule', 'regressionTestRef'];
  const missing = required.filter(k => !entry?.[k]);
  if (missing.length > 0) {
    return {ok: false, error: `Missing required known-issue fields: ${missing.join(', ')}`};
  }

  const normTitle = String(entry.title).trim().toLowerCase();
  const duplicate = issues.find(
    i => i.id === entry.id || String(i.title).trim().toLowerCase() === normTitle,
  );
  if (duplicate) {
    return {
      ok: false,
      duplicate: true,
      existingId: duplicate.id,
      error: `Duplicate known issue detected (${duplicate.id}: ${duplicate.title}). Update the existing entry instead of duplicating.`,
    };
  }

  issues.push(entry);
  const updated = {...registry, lastUpdated: new Date().toISOString().slice(0, 10), issues};
  if (write) {
    fs.writeFileSync(regPath, JSON.stringify(updated, null, 2) + '\n', 'utf8');
  }
  return {ok: true, duplicate: false, addedId: entry.id, totalIssues: issues.length};
}

/**
 * Returns capability-matched quality gates and relevant known issues for `/create-template`
 * without imposing Synthetic, Chart, or Research Model visual styles on new templates.
 */
export function getTemplateFactoryInheritedGates(spec = {}, projectRoot = DEFAULT_ROOT) {
  const orchMode =
    spec.technicalCapabilities?.visualOrchestration?.mode ??
    spec.visualOrchestration?.mode ??
    'scene-based';
  const caps = new Set([
    ...(spec.technicalCapabilities?.desiredCapabilities ?? []),
    orchMode,
    'editorial-typography',
    'geometry-qa',
    'mp4-pipeline',
  ]);
  const corpus = JSON.stringify(spec).toLowerCase();
  if (/chart|data|table|stat|metric/.test(corpus)) caps.add('data-integrity');
  if (/svg|custom|illustr/.test(corpus)) caps.add('custom-svg');
  if (/karaoke|subtitle|caption/.test(corpus)) caps.add('karaoke-subtitle');

  const gates = [
    {id: 'preflight-gate', required: true, reason: 'Global technical invariant: schema, Root.tsx & TypeScript preflight'},
    {id: 'canonical-timeline-qa', required: true, reason: 'Global technical invariant: canonical 1x clock, real narration alignment, no global compression or percentage phase guessing'},
    {id: 'audio-policy-qa', required: true, reason: 'Global technical invariant: narration-only default, block unauthorized SFX/BGM'},
    {id: 'template-identity-guard', required: true, reason: 'Global technical invariant: prevent copying another template fixed wrapper'},
    {id: 'title-qa', required: true, reason: 'Global technical invariant: choreographed opening title, semantic wrapping, zero clipping, no auto first-word accent, no false NO_DATA pass'},
    {id: 'text-rendering-qa', required: true, reason: 'Sample actual HTML/SVG text, font faces and karaoke transitions; missing evidence cannot promote a template'},
    {id: 'text-containment-qa', required: true, reason: 'Global technical invariant: text must fit cleanly inside nodes, badges, and callouts with balanced padding throughout motion'},
    {id: 'stable-layout-qa', required: true, reason: 'Global technical invariant: frozen post-build card bounds, zero idle oscillation/subpixel jitter, zero fontSize reflow'},
    {id: 'geometry-qa', required: true, reason: 'Global technical invariant: swept bounds & zero unintended collisions'},
    {id: 'final-mp4-acceptance', required: true, reason: 'Global technical invariant: ffprobe decode, audio & duration verification'},
  ];

  if (orchMode === 'continuous-canvas') {
    gates.push({id: 'continuous-canvas-bypass-guard', required: true, reason: 'Capability-matched: enforce overlapping handoffs & global clock'});
    gates.push({id: 'motion-qa', required: true, reason: 'Capability-matched: multi-beat narration coverage & primary motion check'});
    gates.push({id: 'active-motion-qa', required: true, reason: 'Capability-matched: action-based motion graphics, no full-plate crossfade or 1-frame teleport'});
  }
  if (caps.has('karaoke-subtitle')) {
    gates.push({id: 'subtitle-qa', required: true, reason: 'Capability-matched: WCAG contrast & balanced Vietnamese wrapping'});
  }
  if (caps.has('data-integrity')) {
    gates.push({id: 'data-integrity-guard', required: true, reason: 'Capability-matched: statistical accuracy & source provenance'});
  }

  const brief = loadKnowledgeBrief({
    templateId: spec.templateId ?? `creative/${spec.slug ?? 'new-template'}`,
    orchestrationMode: orchMode,
    capabilities: [...caps],
    projectRoot,
  });

  return {
    templateId: spec.templateId ?? `creative/${spec.slug ?? 'new-template'}`,
    orchestrationMode: orchMode,
    inheritedStyleImposed: false,
    inheritedGates: gates,
    relevantIssues: brief.relevantIssues,
  };
}

// CLI entry: `node scripts/engineering-knowledge.mjs --template creative/synthetic --mode continuous-canvas`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const getArg = (flag, fallback) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
  };
  const templateId = getArg('--template', 'creative/synthetic');
  const orchestrationMode = getArg('--mode', 'continuous-canvas');
  const brief = loadKnowledgeBrief({templateId, orchestrationMode});
  const check = detectKnowledgeContradictions(DEFAULT_ROOT);
  console.log(JSON.stringify({brief, contradictions: check}, null, 2));
}

