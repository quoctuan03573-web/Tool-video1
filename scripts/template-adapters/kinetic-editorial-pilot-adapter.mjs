// Bootstrap-generated Shared Template Contract adapter for creative/kinetic-editorial-pilot
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {normalizeCompactPlan} from '../ai-context.mjs';
import {runStaticPreflight, applyDeterministicRepairs} from '../static-preflight.mjs';
import {compileMotionBehaviors} from '../../src/motion/behaviors.mjs';
import {digest, checksum} from '../scene-asset-cache.mjs';
import {validateFinalCapCutDraft} from '../shared-template-contract.mjs';

export function createTemplateAdapter(projectRoot) {
  const manifestPath = path.join(projectRoot, 'config/template-capabilities/kinetic-editorial-pilot.json');
  const capabilities = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  return {
    templateId: capabilities.templateId,
    kind: 'kinetic-editorial-pilot',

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
      const fps = normalized.fps ?? 30;
      let cursor = 0;
      const scenes = (normalized.scenes ?? []).map(scene => {
        const start = scene.start ?? cursor;
        const duration = scene.duration ?? 5;
        cursor = Number((start + duration).toFixed(3));
        let compiled = {scene, behaviorsCompiled: 0};
        if (Array.isArray(scene.motionBehaviors) && scene.motionBehaviors.length > 0 && scene.motionCompileSpec) {
          compiled = {scene, compiledMotion: compileMotionBehaviors(scene.motionCompileSpec), behaviorsCompiled: scene.motionBehaviors.length};
        }
        return {...compiled.scene, start, duration, ...(compiled.compiledMotion ? {compiledMotion: compiled.compiledMotion} : {})};
      });
      return {
        schemaVersion: 2,
        template: capabilities.templateId,
        fps,
        width: capabilities.layoutCapabilities.width,
        height: capabilities.layoutCapabilities.height,
        theme: capabilities.themeTokenReferences,
        audioDuration: timeline.duration ?? cursor,
        scenes,
      };
    },

    runPreflight(plan, {baseDir = null, sourceFacts = [], timeline = null} = {}) {
      return runStaticPreflight(plan, {
        templateKind: 'kinetic-editorial-pilot',
        baseDir,
        sourceFacts,
        timeline,
      });
    },

    applyDeterministicRepairs(plan, pf) {
      return applyDeterministicRepairs(plan, pf);
    },

    getPlanFingerprint(resolvedPlan) {
      return digest(resolvedPlan);
    },

    getLayoutRuntimeFiles() {
      const files = ['config/template-capabilities/kinetic-editorial-pilot.json', 'scripts/template-adapters/kinetic-editorial-pilot-adapter.mjs', 'src/templates/creative/kinetic-editorial-pilot/theme.ts'];
      return Object.fromEntries(files.filter(f => fs.existsSync(path.join(projectRoot, f))).map(f => [f, checksum(path.join(projectRoot, f))]));
    },

    prepareVideo(slug, extraArgs = []) {
      return {status: 0, slug, extraArgs, mode: 'contract-adapter'};
    },

    verifyOutputs(slug, extraArgs = []) {
      return {status: 0, slug, extraArgs, mode: 'contract-adapter'};
    },

    renderCapCutClips(slug, extraArgs = []) {
      return spawnSync(process.execPath, [path.join(projectRoot, 'scripts/capcut-render.mjs'), slug, ...extraArgs], {cwd: projectRoot, encoding: 'utf8', windowsHide: true});
    },

    exportCapCutDraft(slug, extraArgs = []) {
      return spawnSync('python', ['-B', path.join(projectRoot, 'scripts/capcut-draft.py'), slug, ...extraArgs], {cwd: projectRoot, encoding: 'utf8', windowsHide: true});
    },

    validateFinalDraft(videoDir) {
      return validateFinalCapCutDraft(videoDir);
    },
  };
}
