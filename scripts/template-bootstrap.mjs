import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  SHARED_CONTRACT_VERSION,
  validateCapabilityManifest,
  listRegisteredBehaviors,
} from './shared-template-contract.mjs';

export const BOOTSTRAP_VERSION = '1.0.0';
const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function assertSlug(slug) {
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    throw new Error(`Invalid template slug "${slug}". Expected lowercase letters, digits, and hyphens.`);
  }
}

function writeOnce(filePath, content, {overwrite = false} = {}) {
  fs.mkdirSync(path.dirname(filePath), {recursive: true});
  if (fs.existsSync(filePath) && !overwrite) {
    throw new Error(`Refusing to overwrite existing file without --force: ${filePath}`);
  }
  fs.writeFileSync(filePath, content, 'utf8');
}

/**
 * Reusable minimal Template Bootstrap Utility.
 * Generates ONLY template-specific scaffolding + Capability Manifest + thin Contract Adapter.
 * NEVER duplicates Motion Engine, QA Engine, Scene Cache, QA Evidence Cache, Audio Sync,
 * Static Pre-Flight, or CapCut Exporter.
 */
export function bootstrapTemplate(config, projectRoot = DEFAULT_ROOT, {overwrite = false} = {}) {
  const t0 = performance.now();
  if (!config || typeof config !== 'object') {
    throw new Error('Bootstrap config must be a JSON object.');
  }

  const slug = config.slug;
  assertSlug(slug);
  const templateId = config.templateId ?? `creative/${slug}`;
  const displayName = config.displayName ?? slug;
  const description = config.description ?? `Contract-based creative video template (${slug}).`;
  const templateVersion = config.templateVersion ?? '1.0.0';

  const registeredBehaviors = listRegisteredBehaviors();
  const requestedBehaviors = config.availableMotionBehaviors ?? registeredBehaviors;

  const manifest = {
    manifestVersion: '1.0.0',
    contractVersion: SHARED_CONTRACT_VERSION,
    templateId,
    templateVersion,
    displayName,
    supportedOutputModes: ['capcut-draft'],
    availableMotionBehaviors: requestedBehaviors,
    supportedRenderTargets: config.supportedRenderTargets ?? ['remotion-scene-clip', 'capcut-hybrid'],
    supportedCapCutNativeCapabilities: {
      nativeTitles: config.capcut?.nativeTitles ?? true,
      nativeTheoryBlocks: config.capcut?.nativeTheoryBlocks ?? false,
      nativeKaraokeCaptions: config.capcut?.nativeKaraokeCaptions ?? true,
      nativeKeyframes: config.capcut?.nativeKeyframes ?? true,
      paperBackgroundLayer: config.capcut?.paperBackgroundLayer ?? false,
    },
    customCompositionSupport: {
      supportsCustomSvg: true,
      supportsCustomReactComponents: true,
      creativeFallbackPolicy: 'defer-to-visual-qa',
    },
    themeTokenReferences: config.theme ?? {
      background: '#0E1116',
      surface: '#171C24',
      ink: '#F5F2EB',
      muted: '#9CA3AF',
      accent: '#FF4D2E',
      secondary: '#2DD4BF',
    },
    fontRequirements: config.fonts ?? {
      editorialTitleFont: 'Be Vietnam Pro',
      bodyFont: 'Be Vietnam Pro',
      vietnameseDiacriticsRequired: true,
    },
    layoutCapabilities: {
      aspectRatio: '9:16',
      width: 1080,
      height: 1920,
      subtitleSafeBandY: [1520, 1780],
    },
    transitionCapabilities: config.transitions ?? ['editorial-wipe', 'slide-cut', 'cross-resolve'],
    assetRequirements: {
      supportsCustomSvg: true,
      supportsCustomReactComponents: true,
      requiresOpeningImage: config.assetRequirements?.requiresOpeningImage ?? false,
      assetRegistryScript: null,
    },
    qaCapabilities: {
      staticPreflight: true,
      adaptiveFrameSampling: true,
      domLayoutAudit: true,
      paperRgbAudit: false,
      transitionBoundaryAudit: true,
      actualMotionAudit: true,
      qaEvidenceCache: true,
      crossStageHandoff: true,
    },
    cacheCapabilities: {
      sceneAssetCache: true,
      qaEvidenceCache: true,
      defaultMode: 'off',
    },
    fallbackBehavior: 'creative-path-remotion-clip',
    exportAdapter: {
      module: `scripts/template-adapters/${slug}-adapter.mjs`,
      renderEntry: 'scripts/capcut-render.mjs',
      draftEntry: 'scripts/capcut-draft.py',
    },
  };

  const check = validateCapabilityManifest(manifest);
  if (!check.valid) {
    throw new Error(`Generated manifest failed validation: ${check.errors.join('; ')}`);
  }

  const generatedFiles = [];
  const emit = (relPath, content) => {
    const abs = path.join(projectRoot, relPath);
    writeOnce(abs, content, {overwrite});
    generatedFiles.push(relPath.replaceAll('\\', '/'));
  };

  // 1. Capability Manifest
  emit(`config/template-capabilities/${slug}.json`, JSON.stringify(manifest, null, 2) + '\n');

  // 2. Theme tokens
  emit(
    `src/templates/creative/${slug}/theme.ts`,
    `// Bootstrap-generated design tokens for ${displayName} (${templateId})\n` +
      `export const THEME = ${JSON.stringify(manifest.themeTokenReferences, null, 2)} as const;\n\n` +
      `export const LAYOUT = ${JSON.stringify(manifest.layoutCapabilities, null, 2)} as const;\n\n` +
      `export const FONTS = ${JSON.stringify(manifest.fontRequirements, null, 2)} as const;\n`,
  );

  // 3. Entry barrel (extensible by agent-authored visual components)
  emit(
    `src/templates/creative/${slug}/index.tsx`,
    `// Bootstrap-generated template entry for ${displayName} (${templateId})\n` +
      `export {THEME, LAYOUT, FONTS} from './theme';\n`,
  );

  // 4. Thin Contract Adapter (connects directly to Shared Core — ZERO duplicated engines!)
  emit(
    `scripts/template-adapters/${slug}-adapter.mjs`,
    `// Bootstrap-generated Shared Template Contract adapter for ${templateId}\n` +
      `import fs from 'node:fs';\n` +
      `import path from 'node:path';\n` +
      `import {spawnSync} from 'node:child_process';\n` +
      `import {normalizeCompactPlan} from '../ai-context.mjs';\n` +
      `import {runStaticPreflight, applyDeterministicRepairs} from '../static-preflight.mjs';\n` +
      `import {compileMotionBehaviors} from '../../src/motion/behaviors.mjs';\n` +
      `import {digest, checksum} from '../scene-asset-cache.mjs';\n` +
      `import {validateFinalCapCutDraft} from '../shared-template-contract.mjs';\n\n` +
      `export function createTemplateAdapter(projectRoot) {\n` +
      `  const manifestPath = path.join(projectRoot, 'config/template-capabilities/${slug}.json');\n` +
      `  const capabilities = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));\n\n` +
      `  return {\n` +
      `    templateId: capabilities.templateId,\n` +
      `    kind: '${slug}',\n\n` +
      `    getCapabilities() {\n` +
      `      return capabilities;\n` +
      `    },\n\n` +
      `    normalizePlan(rawPlan) {\n` +
      `      return normalizeCompactPlan(rawPlan);\n` +
      `    },\n\n` +
      `    resolveDesignTokens() {\n` +
      `      return capabilities.themeTokenReferences;\n` +
      `    },\n\n` +
      `    compileAndResolvePlan(rawPlan, timeline = {}) {\n` +
      `      const normalized = normalizeCompactPlan(rawPlan);\n` +
      `      const fps = normalized.fps ?? 30;\n` +
      `      let cursor = 0;\n` +
      `      const scenes = (normalized.scenes ?? []).map(scene => {\n` +
      `        const start = scene.start ?? cursor;\n` +
      `        const duration = scene.duration ?? 5;\n` +
      `        cursor = Number((start + duration).toFixed(3));\n` +
      `        let compiled = {scene, behaviorsCompiled: 0};\n` +
      `        if (Array.isArray(scene.motionBehaviors) && scene.motionBehaviors.length > 0 && scene.motionCompileSpec) {\n` +
      `          compiled = {scene, compiledMotion: compileMotionBehaviors(scene.motionCompileSpec), behaviorsCompiled: scene.motionBehaviors.length};\n` +
      `        }\n` +
      `        return {...compiled.scene, start, duration, ...(compiled.compiledMotion ? {compiledMotion: compiled.compiledMotion} : {})};\n` +
      `      });\n` +
      `      return {\n` +
      `        schemaVersion: 2,\n` +
      `        template: capabilities.templateId,\n` +
      `        fps,\n` +
      `        width: capabilities.layoutCapabilities.width,\n` +
      `        height: capabilities.layoutCapabilities.height,\n` +
      `        theme: capabilities.themeTokenReferences,\n` +
      `        audioDuration: timeline.duration ?? cursor,\n` +
      `        scenes,\n` +
      `      };\n` +
      `    },\n\n` +
      `    runPreflight(plan, {baseDir = null, sourceFacts = [], timeline = null} = {}) {\n` +
      `      return runStaticPreflight(plan, {\n` +
      `        templateKind: '${slug}',\n` +
      `        baseDir,\n` +
      `        sourceFacts,\n` +
      `        timeline,\n` +
      `      });\n` +
      `    },\n\n` +
      `    applyDeterministicRepairs(plan, pf) {\n` +
      `      return applyDeterministicRepairs(plan, pf);\n` +
      `    },\n\n` +
      `    getPlanFingerprint(resolvedPlan) {\n` +
      `      return digest(resolvedPlan);\n` +
      `    },\n\n` +
      `    getLayoutRuntimeFiles() {\n` +
      `      const files = ['config/template-capabilities/${slug}.json', 'scripts/template-adapters/${slug}-adapter.mjs', 'src/templates/creative/${slug}/theme.ts'];\n` +
      `      return Object.fromEntries(files.filter(f => fs.existsSync(path.join(projectRoot, f))).map(f => [f, checksum(path.join(projectRoot, f))]));\n` +
      `    },\n\n` +
      `    prepareVideo(slug, extraArgs = []) {\n` +
      `      return {status: 0, slug, extraArgs, mode: 'contract-adapter'};\n` +
      `    },\n\n` +
      `    verifyOutputs(slug, extraArgs = []) {\n` +
      `      return {status: 0, slug, extraArgs, mode: 'contract-adapter'};\n` +
      `    },\n\n` +
      `    renderCapCutClips(slug, extraArgs = []) {\n` +
      `      return spawnSync(process.execPath, [path.join(projectRoot, 'scripts/capcut-render.mjs'), slug, ...extraArgs], {cwd: projectRoot, encoding: 'utf8', windowsHide: true});\n` +
      `    },\n\n` +
      `    exportCapCutDraft(slug, extraArgs = []) {\n` +
      `      return spawnSync('python', ['-B', path.join(projectRoot, 'scripts/capcut-draft.py'), slug, ...extraArgs], {cwd: projectRoot, encoding: 'utf8', windowsHide: true});\n` +
      `    },\n\n` +
      `    validateFinalDraft(videoDir) {\n` +
      `      return validateFinalCapCutDraft(videoDir);\n` +
      `    },\n` +
      `  };\n` +
      `}\n`,
  );

  // 5. Minimal Developer README
  emit(
    `src/templates/creative/${slug}/README.md`,
    `# ${displayName} (\`${templateId}\`)\n\n` +
      `${description}\n\n` +
      `## Code Ownership Split\n` +
      `- **Bootstrap-generated:** \`theme.ts\`, \`index.tsx\`, \`config/template-capabilities/${slug}.json\`, \`scripts/template-adapters/${slug}-adapter.mjs\`.\n` +
      `- **Agent-authored visual code:** Add custom Remotion scenes, SVG/React illustrations, and typography motion inside \`src/templates/creative/${slug}/\`.\n` +
      `- **Shared Core reused (ZERO copies):** \`src/motion/behaviors.mjs\`, \`scripts/static-preflight.mjs\`, \`scripts/qa-evidence-cache.mjs\`, \`scripts/scene-asset-cache.mjs\`, \`scripts/audio-timeline.mjs\`, \`scripts/capcut-render.mjs\`, \`scripts/capcut-draft.py\`.\n`,
  );

  // 6. Minimal AI Spec Doc (< 1.5 KB, progressive context compliant)
  emit(
    `docs/templates/creative/${slug}.md`,
    `# ${displayName} (\`${templateId}\`)\n\n` +
      `- **Contract Version:** \`${SHARED_CONTRACT_VERSION}\`\n` +
      `- **Capability Manifest:** \`config/template-capabilities/${slug}.json\`\n` +
      `- **Output:** Editable CapCut Draft (\`1080x1920\`, \`30 fps\`)\n\n` +
      `## Creative Guidance\n` +
      `${description}\n\n` +
      `- Keep bottom subtitle safe band (\`y: 1520–1780\`) unobstructed.\n` +
      `- Custom SVG and React components are first-class citizens; use Shared Motion Behaviors (\`${requestedBehaviors.join('`, `')}\`) when they fit the story.\n`,
  );

  // 7. Minimal Test Fixture
  emit(
    `docs/templates/creative/${slug}-examples/pilot-fixture.json`,
    JSON.stringify(
      {
        schemaVersion: 2,
        template: templateId,
        fps: 30,
        scenes: [
          {
            id: 'scene-kinetic-intro',
            kind: 'kinetic-typography',
            title: 'KINETIC EDITORIAL HOOK',
            duration: 5,
            visuals: [{id: 'hero-metric', kind: 'custom', component: 'KineticMetric', at: 0.2}],
          },
          {
            id: 'scene-object-story',
            kind: 'object-explanation',
            title: 'CUSTOM OBJECT EXPLANATION',
            duration: 5,
            transition: {kind: 'editorial-wipe', duration: 0.45},
            visuals: [{id: 'custom-svg-1', kind: 'svg', at: 0.2}],
          },
          {
            id: 'scene-data-compare',
            kind: 'structured-data',
            title: 'ILLUSTRATIVE DATA COMPARISON',
            duration: 5,
            transition: {kind: 'slide-cut', duration: 0.4},
            visuals: [
              {
                id: 'bar-compare',
                kind: 'bar-chart',
                at: 0.2,
                bars: [
                  {id: 'b-a', label: 'Group A (minh họa)', value: 0.58, unit: 'alpha'},
                  {id: 'b-b', label: 'Group B (minh họa)', value: 0.84, unit: 'alpha'},
                ],
              },
            ],
          },
        ],
      },
      null,
      2,
    ) + '\n',
  );

  const durationMs = Number((performance.now() - t0).toFixed(3));
  return {
    bootstrapVersion: BOOTSTRAP_VERSION,
    templateId,
    slug,
    durationMs,
    generatedFiles,
    manifest,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cfgIdx = process.argv.indexOf('--config');
  if (cfgIdx < 0 || !process.argv[cfgIdx + 1]) {
    console.error('Usage: node scripts/template-bootstrap.mjs --config <config.json> [--force]');
    process.exit(1);
  }
  const cfgPath = path.resolve(process.argv[cfgIdx + 1]);
  const config = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const res = bootstrapTemplate(config, DEFAULT_ROOT, {overwrite: process.argv.includes('--force')});
  console.log(JSON.stringify(res, null, 2));
}

