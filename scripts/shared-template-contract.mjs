import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {behaviorRegistry} from '../src/motion/behaviors.mjs';
import {createSyntheticAdapter} from './template-adapters/synthetic-adapter.mjs';
import {createTemplateChartAdapter} from './template-adapters/template-chart-adapter.mjs';
import {validateCapCutDraftSubtitles} from './subtitle-quality-guard.mjs';

export const SHARED_CONTRACT_VERSION = '1.0.0';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const REQUIRED_MANIFEST_FIELDS = [
  'manifestVersion',
  'contractVersion',
  'templateId',
  'templateVersion',
  'supportedOutputModes',
  'availableMotionBehaviors',
  'supportedRenderTargets',
  'supportedCapCutNativeCapabilities',
  'themeTokenReferences',
  'fontRequirements',
  'assetRequirements',
  'qaCapabilities',
  'cacheCapabilities',
  'exportAdapter',
];

const REQUIRED_ADAPTER_METHODS = [
  'getCapabilities',
  'normalizePlan',
  'resolveDesignTokens',
  'compileAndResolvePlan',
  'runPreflight',
  'applyDeterministicRepairs',
  'getPlanFingerprint',
  'getLayoutRuntimeFiles',
  'prepareVideo',
  'verifyOutputs',
  'renderCapCutClips',
  'exportCapCutDraft',
];

export function listRegisteredBehaviors() {
  return Object.keys(behaviorRegistry);
}

export function validateCapabilityManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return {valid: false, errors: ['Manifest must be a JSON object']};
  }
  for (const field of REQUIRED_MANIFEST_FIELDS) {
    if (!(field in manifest) || manifest[field] === null || manifest[field] === undefined) {
      errors.push(`Missing required manifest field: ${field}`);
    }
  }
  if (manifest.contractVersion !== SHARED_CONTRACT_VERSION) {
    errors.push(`Unsupported contractVersion: ${manifest.contractVersion} (expected ${SHARED_CONTRACT_VERSION})`);
  }
  if (!Array.isArray(manifest.supportedOutputModes) || !manifest.supportedOutputModes.includes('capcut-draft')) {
    errors.push('supportedOutputModes must include "capcut-draft"');
  }
  if (manifest.cacheCapabilities && manifest.cacheCapabilities.defaultMode !== 'off') {
    errors.push('cacheCapabilities.defaultMode must remain "off" unless explicitly approved');
  }
  if (!Array.isArray(manifest.availableMotionBehaviors)) {
    errors.push('availableMotionBehaviors must be an array');
  } else {
    const supported = new Set(Object.keys(behaviorRegistry));
    for (const b of manifest.availableMotionBehaviors) {
      if (!supported.has(b)) {
        errors.push(`Manifest declares unsupported motion behavior "${b}" (registered: ${[...supported].join(', ')})`);
      }
    }
  }
  const textRendering = manifest.qaCapabilities?.textRendering;
  if (textRendering !== undefined && (textRendering?.inventory !== true ||
      (textRendering.capture !== undefined && textRendering.capture !== 'png'))) {
    errors.push('textRendering must enable actual text inventory and may request PNG capture');
  }
  if(manifest.motionQualityCapabilities?.enabled){
    if(manifest.visualOrchestration?.mode!=='continuous-canvas')errors.push('Motion quality enabled only through continuous-canvas opt-in');
    if(manifest.motionQualityCapabilities.punctuationResets!==false)errors.push('Punctuation must not reset visual state');
    if(manifest.motionQualityCapabilities.absoluteTime!==true)errors.push('Continuous motion requires absolute time');
  }
  return {valid: errors.length === 0, errors};
}

export function normalizeTemplateKey(templateId) {
  const raw = String(templateId ?? '').trim();
  if (['creative/synthetic', 'Synthetic', 'synthetic'].includes(raw)) return 'creative/synthetic';
  if (['creative/template-chart', 'template-chart'].includes(raw)) return 'creative/template-chart';
  return raw;
}

export function discoverTemplates(projectRoot = DEFAULT_ROOT) {
  const capDir = path.join(projectRoot, 'config/template-capabilities');
  if (!fs.existsSync(capDir)) return [];
  const results = [];
  for (const file of fs.readdirSync(capDir).filter(f => f.endsWith('.json')).sort()) {
    const manifest = JSON.parse(fs.readFileSync(path.join(capDir, file), 'utf8'));
    results.push({file: `config/template-capabilities/${file}`, manifest});
  }
  return results;
}

export function loadTemplateAdapter(templateId, projectRoot = DEFAULT_ROOT) {
  const key = normalizeTemplateKey(templateId);
  let adapter;
  if (key === 'creative/synthetic') {
    adapter = createSyntheticAdapter(projectRoot);
  } else if (key === 'creative/template-chart') {
    adapter = createTemplateChartAdapter(projectRoot);
  } else {
    throw new Error(`Use loadTemplateAdapterAsync("${templateId}") for dynamically discovered contract templates`);
  }

  return assertValidAdapter(adapter, key);
}

export async function loadTemplateAdapterAsync(templateId, projectRoot = DEFAULT_ROOT) {
  const key = normalizeTemplateKey(templateId);
  if (key === 'creative/synthetic') return assertValidAdapter(createSyntheticAdapter(projectRoot), key);
  if (key === 'creative/template-chart') return assertValidAdapter(createTemplateChartAdapter(projectRoot), key);

  const discovered = discoverTemplates(projectRoot);
  const match = discovered.find(
    d => d.manifest.templateId === key || d.manifest.templateId === `creative/${key}` || d.file.endsWith(`/${key}.json`),
  );
  if (!match) {
    throw new Error(`No Shared Template Contract adapter registered for "${templateId}"`);
  }
  const adapterRel = match.manifest.exportAdapter?.module;
  if (!adapterRel) {
    throw new Error(`Manifest for "${match.manifest.templateId}" is missing exportAdapter.module`);
  }
  const adapterPath = path.resolve(projectRoot, adapterRel);
  const mod = await import(pathToFileURL(adapterPath).href);
  const factory = mod.createTemplateAdapter ?? mod.default;
  if (typeof factory !== 'function') {
    throw new Error(`Adapter module "${adapterRel}" must export createTemplateAdapter(projectRoot)`);
  }
  const adapter = factory(projectRoot);
  return assertValidAdapter(adapter, match.manifest.templateId);
}

function assertValidAdapter(adapter, key) {
  for (const method of REQUIRED_ADAPTER_METHODS) {
    if (typeof adapter[method] !== 'function') {
      throw new Error(`Adapter for "${key}" is missing required contract method: ${method}`);
    }
  }
  const manifestCheck = validateCapabilityManifest(adapter.getCapabilities());
  if (!manifestCheck.valid) {
    throw new Error(`Invalid capability manifest for "${key}": ${manifestCheck.errors.join('; ')}`);
  }
  return adapter;
}

/**
 * Final CapCut draft validation shared across all contract-compliant templates.
 * Never skips final validation even when cross-stage QA handoff was reused.
 */
export function validateFinalCapCutDraft(videoDir) {
  const issues = [];
  const dcPath = path.join(videoDir, 'draft_content.json');
  const dmPath = path.join(videoDir, 'draft_meta_info.json');
  if (!fs.existsSync(dcPath)) issues.push('Missing draft_content.json');
  if (!fs.existsSync(dmPath)) issues.push('Missing draft_meta_info.json');
  if (issues.length > 0) return {valid: false, issues};

  const dc = JSON.parse(fs.readFileSync(dcPath, 'utf8'));
  const tracks = dc.tracks ?? [];
  const mats = dc.materials ?? {};
  if (!dc.duration || dc.duration <= 0) issues.push('Draft duration must be > 0');
  if (tracks.length === 0) issues.push('Draft has no tracks');

  const assetPaths = [
    ...(mats.videos ?? []).map(v => v.path).filter(Boolean),
    ...(mats.audios ?? []).map(a => a.path).filter(Boolean),
  ];
  for (const p of assetPaths) {
    if (!fs.existsSync(p)) issues.push(`Missing referenced media asset: ${p}`);
  }

  const videoSegCount = tracks.filter(t => t.type === 'video').reduce((acc, t) => acc + (t.segments?.length ?? 0), 0);
  const textSegCount = tracks.filter(t => t.type === 'text').reduce((acc, t) => acc + (t.segments?.length ?? 0), 0);
  const audioSegCount = tracks.filter(t => t.type === 'audio').reduce((acc, t) => acc + (t.segments?.length ?? 0), 0);

  if (videoSegCount === 0) issues.push('Draft has 0 video segments');

  // Optional CapCut Native Subtitle Parity Validation for templates declaring subtitlePolicy
  let subtitleAudit = null;
  const tplTxtPath = path.join(videoDir, 'template.txt');
  if (fs.existsSync(tplTxtPath)) {
    const tplId = fs.readFileSync(tplTxtPath, 'utf8').replace(/^\uFEFF/, '').trim();
    const tplSlug = tplId.includes('/') ? tplId.split('/').pop() : tplId;
    const projectRoot = path.resolve(videoDir, '..', '..');
    const manifestPath = path.join(projectRoot, 'config', 'template-capabilities', `${tplSlug}.json`);
    if (fs.existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
        if (manifest.subtitlePolicy) {
          subtitleAudit = validateCapCutDraftSubtitles(dc, {
            backgroundColor: manifest.subtitlePolicy.backgroundColor ?? manifest.themeTokenReferences?.bg ?? '#F5F0DF',
            minContrastRatio: manifest.subtitlePolicy.minContrastRatio ?? 4.5,
            maxLinesHard: manifest.subtitlePolicy.maxLinesFallback ?? 3,
            subtitleSafeBandY: manifest.layoutCapabilities?.subtitleSafeBandY ?? [1520, 1780],
          });
          if (subtitleAudit.status !== 'PASS') {
            for (const f of subtitleAudit.findings) {
              issues.push(`[${f.code}] ${f.message}`);
            }
          }
        }
      } catch {
        // Non-fatal if manifest cannot be parsed
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    subtitleAudit,
    metrics: {
      durationUs: dc.duration,
      fps: dc.fps,
      trackCount: tracks.length,
      videoSegCount,
      audioSegCount,
      textSegCount,
      referencedAssetCount: assetPaths.length,
    },
  };
}

