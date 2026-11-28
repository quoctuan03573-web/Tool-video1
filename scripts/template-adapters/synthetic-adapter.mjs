import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {normalizeCompactPlan} from '../ai-context.mjs';
import {runStaticPreflight, applyDeterministicRepairs} from '../static-preflight.mjs';
import {resolvePlan, validatePlan} from '../../src/templates/creative/synthetic/timing.mjs';
import {planFingerprint, layoutRuntimeFiles} from '../synthetic-layout-contract.mjs';
import {getCombinedRegistryForVideo} from '../synthetic-assets.mjs';

export function createSyntheticAdapter(projectRoot) {
  const manifestPath = path.join(projectRoot, 'config/template-capabilities/synthetic.json');
  const capabilities = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  return {
    templateId: 'creative/synthetic',
    kind: 'synthetic',

    getCapabilities() {
      return capabilities;
    },

    normalizePlan(rawPlan) {
      return normalizeCompactPlan(rawPlan);
    },

    resolveDesignTokens() {
      return capabilities.themeTokenReferences;
    },

    compileAndResolvePlan(rawPlan, timeline = {}) {
      const normalized = normalizeCompactPlan(rawPlan);
      const resolved = resolvePlan(normalized, timeline);
      validatePlan(resolved);
      return resolved;
    },

    runPreflight(plan, {baseDir = null, sourceFacts = [], timeline = null} = {}) {
      const registryAssets = baseDir && fs.existsSync(baseDir) ? getCombinedRegistryForVideo(baseDir).merged : [];
      const pf = runStaticPreflight(plan, {
        templateKind: 'synthetic',
        baseDir,
        registryAssets,
        sourceFacts,
        timeline,
      });
      return pf;
    },

    applyDeterministicRepairs(plan, pf) {
      return applyDeterministicRepairs(plan, pf);
    },

    getPlanFingerprint(resolvedPlan) {
      return planFingerprint(resolvedPlan);
    },

    getLayoutRuntimeFiles(baseDir) {
      return layoutRuntimeFiles(projectRoot, baseDir);
    },

    prepareVideo(slug, extraArgs = []) {
      return spawnSync(process.execPath, [path.join(projectRoot, 'scripts/synthetic.mjs'), slug, ...extraArgs], {
        cwd: projectRoot,
        encoding: 'utf8',
        windowsHide: true,
      });
    },

    verifyOutputs(slug, extraArgs = []) {
      return spawnSync(process.execPath, [path.join(projectRoot, 'scripts/synthetic-verify.mjs'), slug, ...extraArgs], {
        cwd: projectRoot,
        encoding: 'utf8',
        windowsHide: true,
      });
    },

    renderCapCutClips(slug, extraArgs = []) {
      return spawnSync(process.execPath, [path.join(projectRoot, 'scripts/capcut-render.mjs'), slug, ...extraArgs], {
        cwd: projectRoot,
        encoding: 'utf8',
        windowsHide: true,
      });
    },

    exportCapCutDraft(slug, extraArgs = []) {
      return spawnSync('python', ['-B', path.join(projectRoot, 'scripts/capcut-draft.py'), slug, ...extraArgs], {
        cwd: projectRoot,
        encoding: 'utf8',
        windowsHide: true,
      });
    },
  };
}

