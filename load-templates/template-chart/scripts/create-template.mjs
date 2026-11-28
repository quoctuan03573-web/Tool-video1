import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  SPEC_SCHEMA_VERSION,
  FACTORY_VERSION,
  validateTemplateSpec,
  evaluateSpecCapabilities,
  runTemplateFactory,
  evaluateReadyGates,
  updateFactoryLifecycleState,
} from './template-factory.mjs';
import {listRegisteredBehaviors} from './shared-template-contract.mjs';
import {findLocalComponents} from './component-discovery.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const CREATE_TEMPLATE_VERSION = '1.0.0';

function slugifyName(raw) {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function titleizeSlug(slug) {
  return String(slug)
    .split('-')
    .filter(Boolean)
    .map(w => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

function extractLabeledField(text, labels) {
  for (const label of labels) {
    const re = new RegExp(`(?:^|\\n)\\s*(?:[-*]\\s*)?${label}\\s*[:：]\\s*(.+?)(?=\\n|$)`, 'i');
    const m = text.match(re);
    if (m && m[1].trim()) return m[1].trim();
  }
  return null;
}

function inferPalette(colorHint, styleHint) {
  const src = `${colorHint ?? ''} ${styleHint ?? ''}`.toLowerCase();
  if (/kem|ivory|teal|vàng|gold|amber/.test(src)) {
    return {
      bg: '#FAF6EE',
      surface: '#FFFFFF',
      primary: '#0F766E',
      accent: '#D97706',
      text: '#132A2E',
      muted: '#526A6E',
      description: colorHint || 'Warm cream canvas with teal primary and gold accent',
    };
  }
  if (/organic|sage|xanh rêu|đất|terracotta|forest|flowing|mềm mại/.test(src)) {
    return {
      bg: '#F4F1EA',
      surface: '#EAE5DA',
      primary: '#2D5A4C',
      accent: '#C86D51',
      secondary: '#6B8E78',
      text: '#1B2D26',
      muted: '#596B63',
      description: colorHint || 'Soft warm ivory with deep forest sage and terracotta organic accents',
    };
  }
  if (/tối|dark|navy|indigo|cyber|neon|không gian|spatial/.test(src)) {
    return {
      bg: '#0B1220',
      surface: '#152238',
      primary: '#38BDF8',
      accent: '#F59E0B',
      text: '#F1F5F9',
      muted: '#94A3B8',
      description: colorHint || 'Deep dark canvas with luminous cyan and amber accents',
    };
  }
  if (/tối giản|minimal|science|khoa học|clean|trắng|white/.test(src)) {
    return {
      bg: '#F8FAFC',
      surface: '#FFFFFF',
      primary: '#1E3A5F',
      accent: '#2563EB',
      text: '#0F172A',
      muted: '#475569',
      description: colorHint || 'Clean scientific off-white with slate navy and cobalt accent',
    };
  }
  return {
    bg: '#F6F4EF',
    surface: '#FFFFFF',
    primary: '#1F4E5F',
    accent: '#D96B43',
    text: '#1C252C',
    muted: '#5E6C76',
    description: colorHint || 'Balanced editorial light palette with deep slate-teal and coral accent',
  };
}

function inferCapabilitiesFromText(text) {
  const lower = String(text ?? '').toLowerCase();
  const desired = new Set([
    'motion-behaviors',
    'static-preflight',
    'contract-verify',
    'dom-layout-verify',
    'scene-asset-cache',
    'qa-evidence-cache',
    'cross-stage-qa-handoff',
    'audio-timeline-sync',
    'capcut-hybrid-export',
    'capcut-native-text',
    'custom-svg',
    'custom-react',
  ]);
  if (/parallax|chiều sâu|depth|layered/.test(lower)) desired.add('2d-parallax-depth');
  if (/true\s*3d|webgl|three\.?js|3d\s*engine|3d thật/.test(lower)) desired.add('true-3d-webgl-engine');
  if (/true\s*fluid|fluid simulation|mô phỏng chất lỏng thật/.test(lower)) desired.add('true-fluid-simulation');
  if (/custom\s*shader|glsl|fragment shader/.test(lower)) desired.add('custom-webgl-shader');
  if (/particle physics|hệ hạt vật lý/.test(lower)) desired.add('advanced-particle-physics');
  if (/xuất mp4 hoàn chỉnh|full mp4 direct/.test(lower)) desired.add('full-mp4-direct-publish');
  return [...desired];
}

/**
 * Converts a natural-language user prompt (Vietnamese or English) into a versioned
 * Template Specification (specVersion: "1.0.0") compatible with scripts/template-factory.mjs.
 */
export function parseNaturalLanguageToSpec(rawInput, overrides = {}) {
  const t0 = performance.now();
  const text = String(rawInput ?? '').replace(/\r\n/g, '\n').trim();

  const rawName =
    overrides.slug ??
    overrides.name ??
    extractLabeledField(text, ['tên', 'ten', 'name', 'slug', 'template']) ??
    'custom-creative-template';

  // Preserve explicit path-traversal inputs so Factory security validation catches them explicitly
  const slug = /\.\.|[\\/]/.test(String(rawName)) ? String(rawName).trim() : slugifyName(rawName);
  const displayName =
    overrides.displayName ??
    extractLabeledField(text, ['tên hiển thị', 'displayName', 'title']) ??
    titleizeSlug(slug || 'custom-creative-template');

  const style =
    overrides.visualDirection ??
    extractLabeledField(text, ['phong cách', 'style', 'visual', 'visualDirection', 'mục đích', 'purpose']) ??
    (text.length > 20 ? text.slice(0, 220) : 'Modern visual storytelling with custom SVG and React motion');

  const motion =
    overrides.motionCharacteristics ??
    extractLabeledField(text, ['chuyển động', 'motion', 'animation', 'hiệu ứng']) ??
    'Continuous narration-synced motion with smooth easing and clean object transitions';

  const colors =
    overrides.colorHint ??
    extractLabeledField(text, ['màu sắc', 'màu', 'color', 'colors', 'palette']) ??
    '';

  const typographyRaw =
    overrides.typographyHint ??
    extractLabeledField(text, ['typography', 'font', 'chữ']) ??
    'Be Vietnam Pro (clean Vietnamese diacritics, clear hierarchy)';

  const storytelling =
    overrides.storytellingStyle ??
    extractLabeledField(text, ['kể chuyện', 'storytelling', 'bố cục', 'layout']) ??
    'Visual-first object storytelling with concise headlines and narration-driven progression';

  const desiredCapabilities = overrides.desiredCapabilities ?? inferCapabilitiesFromText(text);
  const liveBehaviors = listRegisteredBehaviors();

  const spec = {
    specVersion: SPEC_SCHEMA_VERSION,
    slug,
    templateId: `creative/${slug}`,
    templateVersion: overrides.templateVersion ?? '1.0.0',
    displayName,
    description: `${style}. ${storytelling}`.slice(0, 320),
    creativePreferences: {
      visualDirection: style,
      storytellingStyle: storytelling,
      colorPalette: inferPalette(colors, style),
      typography: {
        heading: /serif|editorial/i.test(typographyRaw) ? 'Merriweather' : 'Be Vietnam Pro',
        body: 'Be Vietnam Pro',
        mono: 'JetBrains Mono',
        notes: typographyRaw,
      },
      backgroundStyle: /tối|dark|navy/i.test(`${colors} ${style}`)
        ? 'layered-dark-radial'
        : /organic|flowing|soft/i.test(`${colors} ${style}`)
          ? 'soft-organic-layered-canvas'
          : 'clean-structured-surface',
      motionCharacteristics: {
        pacing: motion,
        transitions: /organic|fluid|flowing/i.test(`${style} ${motion}`)
          ? ['organic-morph-glide', 'soft-veil-crossfade']
          : ['smooth-focus-pan', 'layered-crossfade'],
        continuousMotion: true,
      },
    },
    technicalCapabilities: {
      renderTargetKind: overrides.renderTargetKind ?? 'react-dom',
      supportedRenderTargets: overrides.supportedRenderTargets ?? ['remotion-video', 'capcut-draft'],
      desiredCapabilities,
      motionBehaviors: overrides.motionBehaviors ?? liveBehaviors,
      qaProfile: overrides.qaProfile ?? 'standard',
      cachePreferences: {
        defaultMode: 'off',
      },
      capcutExportPreferences: {
        nativeTitles: true,
        nativeTheoryBlocks: false,
        nativeKaraokeCaptions: true,
        nativeKeyframes: true,
        paperBackgroundLayer: false,
      },
      voice: {
        geminiVoice: overrides.geminiVoice ?? 'Achird',
      },
    },
    sourcePrompt: text,
  };

  return {
    spec,
    parseDurationMs: Number((performance.now() - t0).toFixed(3)),
  };
}

/**
 * Checks whether a new template specification has a genuinely distinct visual/motion identity
 * compared to existing registered templates (does NOT hard-block intentional variants).
 */
export function assessTemplateDifferentiation(spec, projectRoot = DEFAULT_ROOT) {
  const capDir = path.join(projectRoot, 'config/template-capabilities');
  const existing = [];
  if (fs.existsSync(capDir)) {
    for (const f of fs.readdirSync(capDir).filter(x => x.endsWith('.json'))) {
      try {
        existing.push(JSON.parse(fs.readFileSync(path.join(capDir, f), 'utf8')));
      } catch {
        // ignore unreadable files
      }
    }
  }

  const warnings = [];
  const bg = String(spec.creativePreferences?.colorPalette?.bg ?? '').toLowerCase();
  const transitions = new Set(spec.creativePreferences?.motionCharacteristics?.transitions ?? []);

  for (const ex of existing) {
    if (ex.templateId === spec.templateId) continue;
    const exTransitions = new Set(ex.transitions ?? []);
    const sharedTrans = [...transitions].filter(t => exTransitions.has(t));
    if (ex.theme?.bg && String(ex.theme.bg).toLowerCase() === bg && sharedTrans.length === transitions.size && transitions.size > 0) {
      warnings.push({
        comparedTo: ex.templateId,
        code: 'SIMILAR_VISUAL_BASELINE',
        message: `Shares background "${bg}" and identical transitions with ${ex.templateId}. Confirm whether an intentional variant is desired.`,
      });
    }
  }

  return {
    distinct: warnings.length === 0,
    comparedCount: existing.length,
    warnings,
  };
}

/**
 * Main /create-template deterministic orchestrator.
 * Delegates all scaffolding, validation, registration, and rollback to scripts/template-factory.mjs.
 */
export async function runCreateTemplateWorkflow(options = {}) {
  const t0 = performance.now();
  const projectRoot = options.projectRoot ?? DEFAULT_ROOT;
  const mode = options.mode ?? 'dry-run'; // 'dry-run' | 'create' | 'resume' | 'promote' | 'status'

  if (mode === 'status') {
    const slug = options.slug;
    const statePath = path.join(projectRoot, `src/templates/creative/${slug}/.factory-state.json`);
    if (!fs.existsSync(statePath)) {
      return {ok: false, mode: 'status', error: `No factory state found for "${slug}"`};
    }
    const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    return {ok: true, mode: 'status', slug, state};
  }

  if (mode === 'promote') {
    const res = updateFactoryLifecycleState(projectRoot, options.slug, options.evidence ?? {});
    return {ok: true, mode: 'promote', slug: options.slug, ...res, durationMs: Number((performance.now() - t0).toFixed(3))};
  }

  if (mode === 'resume') {
    const slug = options.slug;
    const statePath = path.join(projectRoot, `src/templates/creative/${slug}/.factory-state.json`);
    if (!fs.existsSync(statePath)) {
      return {ok: false, mode: 'resume', error: `Cannot resume "${slug}": .factory-state.json not found. Use --create for new templates.`};
    }
    const current = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    const evalRes = evaluateReadyGates(projectRoot, slug, options.evidence ?? {});
    return {
      ok: true,
      mode: 'resume',
      slug,
      previousState: current.lifecycleState,
      currentEvaluation: evalRes,
      nextSteps: evalRes.failedGates.map(g => `Satisfy gate: ${g}`),
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  let spec = options.spec;
  let parseDurationMs = 0;
  if (!spec && options.promptText) {
    const parsed = parseNaturalLanguageToSpec(options.promptText, options.overrides ?? {});
    spec = parsed.spec;
    parseDurationMs = parsed.parseDurationMs;
    const candidates = findLocalComponents(projectRoot, options.promptText);
    if (candidates.length) spec.localComponentCandidates = candidates;
  }

  const validation = validateTemplateSpec(spec);
  if (!validation.valid) {
    return {
      ok: false,
      mode,
      lifecycleState: 'FAILED',
      errors: validation.errors,
      parseDurationMs,
      durationMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  const capabilityEvaluation = evaluateSpecCapabilities(spec);
  const differentiation = assessTemplateDifferentiation(spec, projectRoot);
  const factoryResult = await runTemplateFactory(spec, projectRoot, {
    dryRun: mode !== 'create',
    register: options.register ?? true,
    simulateRegistrationFailure: options.simulateRegistrationFailure ?? false,
  });

  const progress = [
    `Specification validated (${spec.templateId}, schema v${SPEC_SCHEMA_VERSION})`,
    `Capabilities resolved (${capabilityEvaluation.available.length} available, ${capabilityEvaluation.unsupported.length} unsupported)`,
    mode === 'create'
      ? (factoryResult.ok ? `Bootstrap & registration completed (${factoryResult.createdFiles?.length ?? 0} files, state=${factoryResult.lifecycleState})` : `Creation failed (rolledBack=${Boolean(factoryResult.rolledBack)})`)
      : `Dry-run completed (${factoryResult.filesToCreate?.length ?? 0} planned files, 0 files written)`,
  ];

  return {
    ok: factoryResult.ok,
    commandVersion: CREATE_TEMPLATE_VERSION,
    factoryVersion: FACTORY_VERSION,
    mode,
    spec,
    parseDurationMs,
    capabilityEvaluation,
    differentiation,
    factoryResult,
    progress,
    nextRequiredSteps: mode === 'create' && factoryResult.ok
      ? [
          `Implement custom visual component under src/templates/creative/${spec.slug}/`,
          `Create a new-content test video under videos/<slug>/ using template ${spec.templateId}`,
          `Run Contract Verify with Actual DOM QA: node scripts/contract-verify.mjs <video-slug> --qa-cache on --dom-mode actual`,
          `Render with Scene Asset Cache & export editable CapCut Draft: python -B scripts/capcut-draft.py <video-slug>`,
          `Promote lifecycle gates via scripts/create-template.mjs --promote ${spec.slug}`,
        ]
      : [],
    durationMs: Number((performance.now() - t0).toFixed(3)),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const getArg = flag => {
    const idx = args.indexOf(flag);
    return idx >= 0 ? args[idx + 1] : null;
  };

  const statusSlug = getArg('--status');
  const resumeSlug = getArg('--resume');
  const promoteSlug = getArg('--promote');

  let res;
  if (statusSlug) {
    res = await runCreateTemplateWorkflow({mode: 'status', slug: statusSlug});
  } else if (resumeSlug) {
    res = await runCreateTemplateWorkflow({mode: 'resume', slug: resumeSlug});
  } else if (promoteSlug) {
    const evPath = getArg('--evidence');
    const evidence = evPath ? JSON.parse(fs.readFileSync(path.resolve(evPath), 'utf8').replace(/^\uFEFF/, '')) : {};
    res = await runCreateTemplateWorkflow({mode: 'promote', slug: promoteSlug, evidence});
  } else {
    const specFile = getArg('--spec');
    const fromTextFile = getArg('--from-file');
    const fromText = getArg('--from-text');
    const mode = args.includes('--create') ? 'create' : 'dry-run';

    let spec = null;
    let promptText = null;
    if (specFile) {
      spec = JSON.parse(fs.readFileSync(path.resolve(specFile), 'utf8').replace(/^\uFEFF/, ''));
    } else if (fromTextFile) {
      promptText = fs.readFileSync(path.resolve(fromTextFile), 'utf8').replace(/^\uFEFF/, '');
    } else if (fromText) {
      promptText = fromText;
    } else {
      console.error('Usage: node scripts/create-template.mjs (--from-text "<desc>" | --from-file <txt> | --spec <json>) [--dry-run | --create] | --resume <slug> | --status <slug> | --promote <slug> --evidence <json>');
      process.exit(1);
    }

    res = await runCreateTemplateWorkflow({mode, spec, promptText});
  }

  console.log(JSON.stringify(res, null, 2));
  if (!res.ok) process.exit(1);
}

