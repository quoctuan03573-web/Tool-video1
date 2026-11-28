import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  validateTemplateIdentity,
  detectContinuousCanvasBypass,
  auditNarrationBeatsCoverage,
} from './template-identity-contract.mjs';
import {
  auditVisualSemantics,
  auditVisualDiversity,
} from './visual-diversity-guard.mjs';
import {
  auditTrajectoryAndCollisions,
  auditConnectorRouting,
  validateGraphicContracts,
  auditPrimaryMotionAndHolds,
} from './geometry-motion-qa.mjs';
import { evaluateSubtitleContrast } from './subtitle-quality-guard.mjs';
import { resolveTemplateCapabilities } from './capability-resolver.mjs';
import { resolveOrchestrationMode, resolveSafeCachePolicy, readSavedProjectMode } from './runtime-policy.mjs';
import { loadKnowledgeBrief } from './engineering-knowledge.mjs';
import { auditSvgTextContainment } from './text-containment-qa.mjs';

export const PRODUCTION_GATES_VERSION = '1.6.0';

const TIMES_NEW_ROMAN_TITLE_TEMPLATES = new Set([
  'creative/template-chart',
  'creative/research-model-intro-flow',
  'creative/synthetic',
  'creative/illustrated-paper-clean',
]);

/**
 * Title Font Fidelity QA:
 * Enforces Times New Roman main/section title preference across Chart, Model, Synthetic,
 * and Illustrated Paper Clean (Clear), blocking unintended handwritten/script overrides.
 */
export function auditTitleFontPreference(sourceCode = '', {templateId = '', manifest = null} = {}) {
  if (!TIMES_NEW_ROMAN_TITLE_TEMPLATES.has(templateId)) {
    return {passed: true, status: 'NOT_APPLICABLE', findings: []};
  }
  const findings = [];
  const manifestFont = manifest?.fontRequirements?.editorialTitleFont ?? null;
  if (manifestFont && !/times new roman/i.test(manifestFont)) {
    findings.push({
      severity: 'ERROR',
      code: 'MANIFEST_TITLE_FONT_MISMATCH',
      templateId,
      actual: manifestFont,
      expected: 'Times New Roman',
      message: `Template ${templateId} manifest declares editorialTitleFont="${manifestFont}" instead of Times New Roman.`,
    });
  }
  const handwrittenRe = /(Segoe Print|Comic Sans|Caveat|Dancing Script|Pacifico|Brush Script|Bradley Hand|cursive)/i;
  if (sourceCode && handwrittenRe.test(sourceCode)) {
    const m = handwrittenRe.exec(sourceCode);
    findings.push({
      severity: 'ERROR',
      code: 'UNINTENDED_HANDWRITTEN_TITLE_FONT',
      templateId,
      matched: m?.[1] ?? 'handwritten',
      message: `Handwritten/script font "${m?.[1]}" detected in ${templateId}; main and section titles must use Times New Roman.`,
    });
  }
  const hasErrors = findings.some(f => f.severity === 'ERROR');
  return {
    passed: !hasErrors,
    status: hasErrors ? 'FAIL' : 'PASS',
    expectedTitleFont: 'Times New Roman',
    manifestTitleFont: manifestFont,
    findings,
  };
}
const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sha256(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

/**
 * Source-aware entry & dependency collector: reads ALL `.tsx/.ts` files under `videoDir/src/`
 * (supporting Root.tsx, Video.tsx, Story.tsx, Graphics.tsx, and custom modules) plus
 * content-specific `config/chart-plan.json` & `public/timeline.json` hashes so QA never
 * misses `Story.tsx` and two different videos NEVER collide on `inputDigest`.
 */
export function resolveVideoSourceGraph(videoDir) {
  if (!videoDir || !fs.existsSync(videoDir)) return {files: [], combinedSource: '', contentDigest: null};
  const srcDir = path.join(videoDir, 'src');
  const files = [];
  if (fs.existsSync(srcDir)) {
    for (const entry of fs.readdirSync(srcDir).sort()) {
      const full = path.join(srcDir, entry);
      if (/\.(tsx|ts|mjs|js)$/.test(entry) && fs.statSync(full).isFile()) {
        files.push({rel: `src/${entry}`, content: fs.readFileSync(full, 'utf8')});
      }
    }
  }
  const extraDigests = [];
  for (const rel of ['config/chart-plan.json', 'config/chart-resolved.json', 'public/timeline.json', 'audio.txt', 'video.json']) {
    const abs = path.join(videoDir, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      extraDigests.push(`${rel}:${sha256(fs.readFileSync(abs, 'utf8'))}`);
    }
  }
  const combinedSource = files.map(f => `// FILE: ${f.rel}\n${f.content}`).join('\n\n');
  const contentDigest = sha256(
    JSON.stringify({
      files: files.map(f => [f.rel, sha256(f.content)]),
      extraDigests,
    }),
  );
  return {files, combinedSource, contentDigest};
}

/**
 * Active Motion & Anti-Slideshow QA:
 * Detects full-plate crossfades, abrupt 1-frame coordinate teleports, and universal 0.33s reveal compression.
 */
export function auditActiveMotionAndSlideshow(sourceCode = '') {
  if (!sourceCode) return {passed: false, status: 'NO_DATA', findings: [{severity: 'WARNING', code: 'ACTIVE_MOTION_NO_DATA'}]};
  const findings = [];
  if (/opacity=\{1\s*-\s*enter\}[\s\S]{0,120}<Plate\b[\s\S]{0,160}opacity=\{enter\}[\s\S]{0,120}<Plate\b/.test(sourceCode)) {
    findings.push({
      severity: 'ERROR',
      code: 'FULL_PLATE_CROSSFADE_OVERLAP_RISK',
      message: 'Full-plate crossfade (`1-enter` / `enter` on <Plate>) causes overlapping diagrams and slideshow feel; use non-overlapping spatial handoffs.',
    });
  }
  if (/clamp\(\s*\(\s*time\s*-\s*phase\.times\[[^\]]+\]\s*\)\s*\*\s*3\s*\)/.test(sourceCode)) {
    findings.push({
      severity: 'ERROR',
      code: 'OVERLY_COMPRESSED_UNIVERSAL_REVEAL',
      message: 'Universal `* 3` (0.33s) reveal multiplier compresses primary illustrations; use semantic durations (0.8-2.2s).',
    });
  }
  if (/if\s*\(\s*step\s*===\s*2\s*\)\s*\{[^}]*x\s*=[^}]*y\s*=/.test(sourceCode)) {
    findings.push({
      severity: 'ERROR',
      code: 'ABRUPT_COORDINATE_TELEPORT',
      message: 'Abrupt 1-frame coordinate switch detected on persistent point group (`if (step === 2) { x = ... }`); interpolate positions smoothly.',
    });
  }
  const hasErrors = findings.some(f => f.severity === 'ERROR');
  return {passed: !hasErrors, status: hasErrors ? 'FAIL' : 'PASS', findings};
}

/**
 * Extracts real title strings & kinds directly from TSX source so `title-qa` never
 * silently passes with `checkedTitles = 0`.
 */
export function extractTitlesFromSource(sourceCode = '') {
  const extracted = [];
  if (!sourceCode) return extracted;

  // 1. <ChoreographedTitle kind="..." ... groups={...} /> (handles single array or ternary branches)
  const ctRegex = /<ChoreographedTitle\b([\s\S]*?)\/>/g;
  let m;
  while ((m = ctRegex.exec(sourceCode)) !== null) {
    const props = m[1];
    const kindMatch = /kind=["']([^"']+)["']/.exec(props);
    const kind = kindMatch ? kindMatch[1] : 'section';
    const arrayBranches = [...props.matchAll(/\[([^\[\]]*text:\s*['"][^'"]+['"][^\[\]]*)\]/g)];
    if (arrayBranches.length > 0) {
      for (const br of arrayBranches) {
        const texts = [...br[1].matchAll(/text:\s*['"]([^'"]+)['"]/g)].map(t => t[1]);
        if (texts.length > 0) extracted.push({ text: texts.join(' '), kind, choreographed: true });
      }
    }
  }

  // 1b. Named title group arrays `groups: [{text: '...'}, ...]` (e.g. Chart stageHeaders)
  const grpRegex = /\bgroups:\s*\[([^\[\]]*text:\s*['"][^'"]+['"][^\[\]]*)\]/g;
  while ((m = grpRegex.exec(sourceCode)) !== null) {
    const texts = [...m[1].matchAll(/text:\s*['"]([^'"]+)['"]/g)].map(t => t[1]);
    const joined = texts.join(' ');
    if (joined && !extracted.some(e => e.text === joined)) {
      extracted.push({ text: joined, kind: 'chart-headline', choreographed: /ChoreographedTitle/.test(sourceCode) });
    }
  }

  // 2. data-editorial-title="..."
  const attrRegex = /data-editorial-title=["']([^"']+)["']/g;
  while ((m = attrRegex.exec(sourceCode)) !== null) {
    if (!extracted.some(e => e.text === m[1])) {
      extracted.push({ text: m[1], kind: 'section', choreographed: /ChoreographedTitle|bTitleReveal/.test(sourceCode) });
    }
  }

  // 3. Stage metadata objects `{ ..., title: '...' }`
  const objTitleRegex = /\btitle:\s*['"]([^'"\n]{6,80})['"]/g;
  while ((m = objTitleRegex.exec(sourceCode)) !== null) {
    const val = m[1].trim();
    if (val && !extracted.some(e => e.text === val)) {
      extracted.push({ text: val, kind: 'chart-headline', choreographed: /ChoreographedTitle|pRule|bTitleReveal/.test(sourceCode) });
    }
  }

  return extracted;
}

/**
 * Title Typography & Choreography QA Gate (v1.1.0):
 * - NEVER returns PASS when `checkedTitles === 0` (returns `NO_DATA` instead).
 * - Detects title clipping / excessive length, orphan acronyms, forbidden first-word teal accent,
 *   animated `fontSize` layout reflow, and trivial opening titles lacking choreography.
 */
export function auditTitleTypography(input = {}) {
  const {
    titles = [],
    sourceCode = '',
    maxCharsPerLine = 46,
    maxLines = 3,
    requireChoreographyForOpening = true,
  } = input;

  const effectiveTitles = titles.length > 0 ? titles : extractTitlesFromSource(sourceCode);
  const findings = [];

  if (/words\[0\].*color:\s*['"]#006C65['"]|firstWordAccent\s*=\s*true/i.test(sourceCode)) {
    findings.push({
      severity: 'ERROR',
      code: 'FORBIDDEN_AUTO_FIRST_WORD_ACCENT',
      message: 'Automatic first-word teal accent detected in title source.',
    });
  }

  if (/fontSize:\s*interpolate\(/.test(sourceCode)) {
    findings.push({
      severity: 'ERROR',
      code: 'TITLE_ANIMATED_FONT_SIZE_REFLOW',
      message: 'Animating fontSize per frame causes text metric reflow & jitter; use GPU scale/translate condensation instead.',
    });
  }

  for (const raw of effectiveTitles) {
    const title = typeof raw === 'string' ? { text: raw } : raw;
    const text = String(title.text ?? '').trim();
    if (!text) continue;
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length > maxLines) {
      findings.push({
        severity: 'ERROR',
        code: 'TITLE_CLIPPING_EXCESS_LINES',
        title: text,
        message: `Title exceeds ${maxLines} lines (${lines.length} lines).`,
      });
    }
    for (const line of lines) {
      if (line.length > maxCharsPerLine && !title.allowWide) {
        findings.push({
          severity: 'ERROR',
          code: 'TITLE_CLIPPING_OVERFLOW',
          title: text,
          line,
          message: `Title line "${line}" (${line.length} chars) exceeds safe width (${maxCharsPerLine} chars).`,
        });
      }
    }
    if (lines.length >= 2) {
      const lastLine = lines[lines.length - 1];
      if (/^[A-Z0-9]{2,6}[?!.]?$/.test(lastLine)) {
        findings.push({
          severity: 'ERROR',
          code: 'TITLE_ORPHAN_ACRONYM',
          title: text,
          orphan: lastLine,
          message: `Orphan acronym "${lastLine}" sits alone on the last line of title.`,
        });
      }
    }
    if (requireChoreographyForOpening && title.kind === 'opening' && title.choreographed === false) {
      findings.push({
        severity: 'ERROR',
        code: 'OPENING_TITLE_TRIVIAL_REVEAL',
        title: text,
        message: 'Opening title uses trivial fade/pop without multi-beat choreography (masked groups / emphasis / condensation).',
      });
    }
  }

  const hasErrors = findings.some(f => f.severity === 'ERROR');
  if (effectiveTitles.length === 0 && !hasErrors) {
    return {
      passed: false,
      status: 'NO_DATA',
      checkedTitles: 0,
      findings: [{ severity: 'WARNING', code: 'TITLE_QA_NO_DATA', message: 'No titles found to audit; refusing to emit false PASS.' }],
    };
  }

  return {
    passed: !hasErrors,
    status: hasErrors ? 'FAIL' : 'PASS',
    checkedTitles: effectiveTitles.length,
    findings,
  };
}

/**
 * Stable Layout & Anti-Jitter QA Gate:
 * Detects:
 * 1. Continuous sinusoidal oscillation on bordered cards (`Math.sin(t ...)` on transform translate of cards)
 * 2. Animated fontSize causing live text-metric reflow
 * 3. Per-frame bbox position/size drift inside supposed stable reading windows (`frameWindows`)
 */
export function auditStableLayoutAndJitter(input = {}) {
  const {
    sourceCode = '',
    frameWindows = [],
    maxPositionDriftPx = 0.5,
    maxSizeDriftPx = 0.5,
  } = input;

  if (!sourceCode && frameWindows.length === 0) {
    return {
      passed: false,
      status: 'NO_DATA',
      checkedWindows: 0,
      findings: [{ severity: 'WARNING', code: 'STABLE_LAYOUT_NO_DATA', message: 'No source or frame window data provided.' }],
    };
  }

  const findings = [];

  if (sourceCode) {
    if (/fontSize:\s*interpolate\(/.test(sourceCode)) {
      findings.push({
        severity: 'ERROR',
        code: 'POST_BUILD_TEXT_REFLOW_RISK',
        message: 'Dynamic fontSize interpolation detected; freeze fontSize and use transform scale for condensation.',
      });
    }
    // Detect continuous sin/cos shake on SVG <g transform={`translate(..., Math.sin(t...`}> card containers
    if (/transform=\{`translate\([^`]*Math\.(?:sin|cos)\(t\s*\*/.test(sourceCode)) {
      findings.push({
        severity: 'ERROR',
        code: 'CONTINUOUS_CARD_OSCILLATION_JITTER',
        message: 'Continuous Math.sin/cos(t) transform detected on content block; remove idle shake so reading states stay stable.',
      });
    }
    // Detect fractional non-1.0 hold scale on opening bordered card (e.g. [1.04, 0.92])
    if (/scale\(\$\{interpolate\([^)]*\[1\.0[1-9]/.test(sourceCode)) {
      findings.push({
        severity: 'ERROR',
        code: 'SUBPIXEL_FRACTIONAL_HOLD_SCALE',
        message: 'Non-1.0 fractional hold scale detected on bordered card; settle reading cards at exact scale(1) with integer bounds.',
      });
    }
  }

  for (const win of frameWindows) {
    const frames = Array.isArray(win.frames) ? win.frames : [];
    if (frames.length < 2) continue;
    const xs = frames.map(f => f.x);
    const ys = frames.map(f => f.y);
    const ws = frames.map(f => f.width);
    const hs = frames.map(f => f.height);
    const dx = Math.max(...xs) - Math.min(...xs);
    const dy = Math.max(...ys) - Math.min(...ys);
    const dw = Math.max(...ws) - Math.min(...ws);
    const dh = Math.max(...hs) - Math.min(...hs);

    if (dx > maxPositionDriftPx || dy > maxPositionDriftPx) {
      findings.push({
        severity: 'ERROR',
        code: 'STABLE_STATE_POSITION_JITTER',
        cardId: win.cardId,
        dx: Number(dx.toFixed(3)),
        dy: Number(dy.toFixed(3)),
        message: `Card "${win.cardId}" drifted (dx=${dx.toFixed(2)}px, dy=${dy.toFixed(2)}px) during stable reading window.`,
      });
    }
    if (dw > maxSizeDriftPx || dh > maxSizeDriftPx) {
      findings.push({
        severity: 'ERROR',
        code: 'POST_BUILD_DIMENSION_OSCILLATION',
        cardId: win.cardId,
        dw: Number(dw.toFixed(3)),
        dh: Number(dh.toFixed(3)),
        message: `Card "${win.cardId}" changed dimensions (dw=${dw.toFixed(2)}px, dh=${dh.toFixed(2)}px) after build.`,
      });
    }
  }

  const hasErrors = findings.some(f => f.severity === 'ERROR');
  return {
    passed: !hasErrors,
    status: hasErrors ? 'FAIL' : 'PASS',
    checkedWindows: frameWindows.length,
    sourceChecked: Boolean(sourceCode),
    findings,
  };
}

/**
 * Canonical Timeline, Continuous Continuity & Narration-Only Audio Policy QA Gate (v1.2.0):
 * - Rejects global visual timeline compression (`(realT / dur) * 198.5`)
 * - Rejects percentage-based narration phase scheduling (`dur * 0.20`, `dur * 0.36`, ...)
 * - Rejects slideshow crossfade disguised as Continuous Canvas (`const layerAlpha =` across 4+ phases without persistent object handoff)
 * - Rejects stale timeline.json whose duration drifts > 1.5s from actual decoded audio duration
 * - Enforces narration-only audio policy (blocks unauthorized SFX_CUES / tech-ping.wav / cursor-click.wav when audioMode === 'voice-only')
 */
export function auditCanonicalTimelineAndAudioPolicy(input = {}) {
  const {
    sourceCode = '',
    audioMode = 'voice-only',
    hasNarration = true,
    orchestrationMode = 'continuous-canvas',
    audioDurationSec = null,
    timelineDurationSec = null,
  } = input;

  if (!sourceCode && audioDurationSec === null) {
    return {
      passed: false,
      status: 'NO_DATA',
      findings: [{ severity: 'WARNING', code: 'TIMELINE_AUDIO_NO_DATA', message: 'No source or audio metadata provided.' }],
    };
  }

  const timelineFindings = [];
  const audioFindings = [];

  if (sourceCode) {
    // 1. Global timeline compression
    if (/\(\s*(?:realT|t|timeSec|frame\s*\/\s*fps)\s*\/\s*(?:dur|duration|actualDuration)\s*\)\s*\*\s*\d{2,}/.test(sourceCode)) {
      timelineFindings.push({
        severity: 'ERROR',
        code: 'GLOBAL_TIMELINE_COMPRESSION_FORBIDDEN',
        message: 'Global visual timeline compression `(realT / dur) * <const>` detected; use canonical `const timeSec = frame / fps` aligned to real narration.',
      });
    }

    // 2. Percentage-based narration phase scheduling (>= 3 `dur * 0.xx` boundaries)
    const pctBoundaries = sourceCode.match(/\b(?:dur|duration)\s*\*\s*0\.\d{1,2}\b/g) ?? [];
    if (hasNarration && pctBoundaries.length >= 3) {
      timelineFindings.push({
        severity: 'ERROR',
        code: 'PERCENTAGE_BASED_NARRATION_TIMING',
        count: pctBoundaries.length,
        message: `Detected ${pctBoundaries.length} percentage-based phase boundaries (dur * 0.xx) on a narrated video; use real narration alignment timestamps.`,
      });
    }

    // 3. Slideshow crossfade disguised as Continuous Canvas
    const hasUniformLayerAlpha = /const\s+layerAlpha\s*=/.test(sourceCode);
    const hasPersistentHandoff = /data-persistent-context|PersistentContextBar|ContentTransitionLayer|interpolateSvgPath|dockProgress|condenseProgress/.test(sourceCode);
    if (orchestrationMode === 'continuous-canvas' && hasUniformLayerAlpha && !hasPersistentHandoff) {
      timelineFindings.push({
        severity: 'ERROR',
        code: 'SLIDESHOW_CROSSFADE_DISGUISED_AS_CONTINUOUS',
        message: 'Detected uniform layerAlpha crossfade across independent phases without persistent object/context handoff.',
      });
    }

    // 4. Permanent Narration-Only Audio Policy (SFX & BGM permanently removed from production)
    if (audioMode !== 'voice-only') {
      audioFindings.push({
        severity: 'ERROR',
        code: 'SFX_AND_BGM_MODE_REMOVED',
        audioMode,
        message: `Audio mode "${audioMode}" is permanently removed; production pipeline supports narration-only (voice-only) exclusively.`,
      });
    }
    const sfxPattern = /tech-ping\.wav|cursor-click\.wav|paper-turn\.wav|soft-whoosh|whoosh\.wav|pencil-stroke|pencil-cues\.wav|narration-with-sfx|mixed-audio\.wav|soundtrack\.wav|SFX_CUES|\bamix\b/;
    const sfxMatch = sfxPattern.exec(sourceCode);
    const audioTags = sourceCode.match(/<Audio\b/g) ?? [];
    const hasExtraAudioTag = audioTags.length > 1 || (audioTags.length === 1 && !/voice\.mp3/.test(sourceCode));
    if (sfxMatch || hasExtraAudioTag) {
      audioFindings.push({
        severity: 'ERROR',
        code: 'UNAUTHORIZED_SFX_IN_NARRATION_ONLY_JOB',
        matched: sfxMatch?.[0] ?? 'extra-<Audio>',
        message: `SFX/BGM and mixed audio tracks are permanently removed from production (detected: ${sfxMatch?.[0] ?? 'non-canonical <Audio>'}). Use canonical public/voice.mp3 only.`,
      });
    }
  }

  // 5. Stale timeline check against actual decoded audio duration
  if (Number.isFinite(audioDurationSec) && Number.isFinite(timelineDurationSec)) {
    const drift = Math.abs(audioDurationSec - timelineDurationSec);
    if (drift > 1.5) {
      timelineFindings.push({
        severity: 'ERROR',
        code: 'STALE_AUDIO_TIMELINE_MISMATCH',
        audioDurationSec,
        timelineDurationSec,
        driftSec: Number(drift.toFixed(2)),
        message: `timeline.json (${timelineDurationSec.toFixed(2)}s) drifts ${drift.toFixed(2)}s from decoded voice.mp3 (${audioDurationSec.toFixed(2)}s). Regenerate alignment.`,
      });
    }
  }

  return {
    timelinePassed: timelineFindings.length === 0,
    timelineStatus: timelineFindings.length === 0 ? 'PASS' : 'FAIL',
    timelineFindings,
    audioPassed: audioFindings.length === 0,
    audioStatus: audioFindings.length === 0 ? 'PASS' : 'FAIL',
    audioFindings,
    passed: timelineFindings.length === 0 && audioFindings.length === 0,
  };
}

/**
 * Progressive Production Quality Gate Runner (Stages 1–4; Stage 5 is validateFinalMp4 in video.mjs).
 * Writes lightweight `.work/production-workflow-trace.json` and supports SHA-256 QA Evidence Cache reuse.
 */
export function runProductionQualityGates(options = {}) {
  const t0 = performance.now();
  const {
    projectRoot = DEFAULT_ROOT,
    videoDir = null,
    slug = 'unknown',
    templateId = 'creative/synthetic',
    explicitMode = null,
    cachePolicyOverride = null,
    outputMode = 'mp4',
    sourceCode = null,
    titles = [],
    phases = [],
    geometry = null,
    frameWindows = [],
    motionSamples = null,
    diversityPlan = null,
    subtitleCheck = null,
    evidenceRequired = false,
    evidenceFiles = [],
    durationContract = null,
  } = options;

  const savedMode = videoDir ? readSavedProjectMode(videoDir) : null;
  const modeRes = resolveOrchestrationMode({
    templateId,
    explicitRequest: explicitMode,
    savedProjectMode: savedMode,
    projectRoot,
  });

  const resolvedMode = modeRes.ok ? modeRes.resolvedMode : (explicitMode ?? 'scene-based');
  const caps = resolveTemplateCapabilities(templateId, { projectRoot });
  const cachePolicy = resolveSafeCachePolicy({
    templateId,
    orchestrationMode: resolvedMode,
    outputMode,
    requestedPolicy: cachePolicyOverride,
    projectRoot,
  });

  const knowledgeBrief = loadKnowledgeBrief({
    templateId,
    orchestrationMode: resolvedMode,
    projectRoot,
  });

  // Read ALL video source files (Video.tsx, Story.tsx, Graphics.tsx, ContinuousRoot.tsx, etc.)
  const sourceGraph = videoDir ? resolveVideoSourceGraph(videoDir) : {files: [], combinedSource: '', contentDigest: null};
  let effectiveSource = sourceCode;
  if (effectiveSource === null && sourceGraph.combinedSource) {
    effectiveSource = sourceGraph.combinedSource;
  }

  // Auto-extract titles from config/chart-resolved.json, config/chart-plan.json, or script/script.json if none passed
  let effectiveTitlesInput = titles;
  if (effectiveTitlesInput.length === 0 && videoDir) {
    for (const rel of ['config/chart-resolved.json', 'config/chart-plan.json', 'script/script.json']) {
      const p = path.join(videoDir, rel);
      if (fs.existsSync(p)) {
        try {
          const plan = JSON.parse(fs.readFileSync(p, 'utf8'));
          const extracted = [];
          if (typeof plan.title === 'string' && plan.title.trim()) {
            extracted.push({text: plan.title.trim(), kind: 'opening', choreographed: true});
          }
          for (const item of plan.phases ?? plan.scenes ?? []) {
            const label = item.title ?? item.heading ?? item.label;
            if (typeof label === 'string' && label.trim()) {
              extracted.push({text: label.trim(), kind: 'section'});
            }
          }
          if (extracted.length > 0) {
            effectiveTitlesInput = extracted;
            break;
          }
        } catch {
          // ignore malformed JSON
        }
      }
    }
  }

  // Compute deterministic, content-specific input hash for QA Evidence Cache reuse
  const inputDigest = sha256(
    JSON.stringify({
      version: PRODUCTION_GATES_VERSION,
      slug,
      templateId: caps.templateId,
      resolvedMode,
      sourceHash: effectiveSource ? sha256(effectiveSource) : null,
      sourceGraphDigest: sourceGraph.contentDigest,
      resolvedSourceFiles: sourceGraph.files.map(f => f.rel),
      titles: effectiveTitlesInput,
      phases,
      geometry,
      motionSamples,
      diversityPlan,
      subtitleCheck,
      evidenceRequired,
      evidenceFiles,
      durationContract,
    }),
  );

  const qaCacheFile = videoDir ? path.join(videoDir, '.work/qa-gate-cache.json') : null;
  if (cachePolicy.ok && cachePolicy.qaEvidenceCache && qaCacheFile && fs.existsSync(qaCacheFile)) {
    try {
      const cached = JSON.parse(fs.readFileSync(qaCacheFile, 'utf8'));
      if (cached.inputDigest === inputDigest && cached.status === 'PASS') {
        const reusedTrace = {
          ...cached.trace,
          cacheHit: true,
          reusedFrom: '.work/qa-gate-cache.json',
          elapsedMs: Number((performance.now() - t0).toFixed(2)),
        };
        if (videoDir) {
          fs.mkdirSync(path.join(videoDir, '.work'), { recursive: true });
          fs.writeFileSync(path.join(videoDir, '.work/production-workflow-trace.json'), JSON.stringify(reusedTrace, null, 2));
        }
        return { ok: true, status: 'PASS', cacheHit: true, trace: reusedTrace };
      }
    } catch {
      // ignore corrupted cache and recompute cleanly
    }
  }

  const gates = [];
  const blockingErrors = [];

  function recordGate(id, stage, status, details = {}) {
    gates.push({ id, stage, status, ...details });
    if (status === 'FAIL') {
      blockingErrors.push({ gate: id, stage, ...(details.findings ? { findings: details.findings } : { reason: details.reason }) });
    }
  }

  // STAGE 1: Plan & Mode Preflight
  if (!modeRes.ok) {
    recordGate('orchestration-mode-resolution', 'Stage1-Preflight', 'FAIL', { reason: modeRes.error });
  } else {
    recordGate('orchestration-mode-resolution', 'Stage1-Preflight', 'PASS', {
      resolvedMode: modeRes.resolvedMode,
      resolutionSource: modeRes.resolutionSource,
    });
  }

  if (evidenceRequired) {
    const missingEvidence = evidenceFiles.filter(f => !f || !fs.existsSync(f));
    if (evidenceFiles.length === 0 || missingEvidence.length > 0) {
      recordGate('evidence-preflight', 'Stage1-Preflight', 'FAIL', {
        reason: missingEvidence.length > 0 ? `Missing evidence files: ${missingEvidence.join(', ')}` : 'No evidence files declared while evidenceRequired=true',
      });
    } else {
      recordGate('evidence-preflight', 'Stage1-Preflight', 'PASS', { count: evidenceFiles.length });
    }
  } else {
    recordGate('evidence-preflight', 'Stage1-Preflight', 'NOT_APPLICABLE');
  }

  if (durationContract) {
    const diff = Math.abs((durationContract.compositionSec ?? 0) - (durationContract.audioSec ?? 0));
    const maxDrift = durationContract.maxDriftSec ?? 0.5;
    if (diff > maxDrift) {
      recordGate('duration-contract', 'Stage1-Preflight', 'FAIL', {
        reason: `Duration mismatch: composition=${durationContract.compositionSec}s vs audio=${durationContract.audioSec}s (diff=${diff.toFixed(2)}s > ${maxDrift}s)`,
      });
    } else {
      recordGate('duration-contract', 'Stage1-Preflight', 'PASS', { diffSec: Number(diff.toFixed(3)) });
    }
  }

  // STAGE 2: Source, Identity & Bypass Preflight
  if (caps.manifest?.templateIdentity) {
    const idCheck = validateTemplateIdentity(caps.manifest);
    recordGate('template-identity-guard', 'Stage2-SourcePreflight', idCheck.valid ? 'PASS' : 'FAIL', {
      visualIdentity: idCheck.identity?.visualIdentity ?? null,
      findings: idCheck.errors,
    });
  } else if (caps.registered) {
    recordGate('template-identity-guard', 'Stage2-SourcePreflight', 'NOT_APPLICABLE', {
      reason: 'Legacy registered manifest without templateIdentity block',
    });
  } else {
    recordGate('template-identity-guard', 'Stage2-SourcePreflight', 'NOT_APPLICABLE');
  }

  if (effectiveSource && resolvedMode === 'continuous-canvas') {
    const bypass = detectContinuousCanvasBypass(effectiveSource, { templateId: caps.templateId });
    recordGate('continuous-canvas-bypass-guard', 'Stage2-SourcePreflight', bypass.passed ? 'PASS' : 'FAIL', {
      phaseBranches: bypass.phaseBranches,
      hasContentTransition: bypass.hasContentTransition,
      findings: bypass.findings,
    });
  } else if (resolvedMode === 'scene-based') {
    recordGate('continuous-canvas-bypass-guard', 'Stage2-SourcePreflight', 'NOT_APPLICABLE', {
      reason: 'Scene-Based mode uses explicit scene transitions',
    });
  } else {
    recordGate('continuous-canvas-bypass-guard', 'Stage2-SourcePreflight', 'NOT_RUN', {
      reason: 'No Video.tsx source provided',
    });
  }

  // STAGE 3: Targeted Visual, Typography, Stable Layout/Jitter, Subtitle & Geometry QA
  if (effectiveTitlesInput.length > 0 || effectiveSource) {
    const tq = auditTitleTypography({titles: effectiveTitlesInput, sourceCode: effectiveSource ?? ''});
    recordGate('title-qa', 'Stage3-VisualQA', tq.status, {
      checkedTitles: tq.checkedTitles,
      findings: tq.findings,
    });
    const tf = auditTitleFontPreference(effectiveSource ?? '', {templateId: caps.templateId, manifest: caps.manifest});
    recordGate('title-font-qa', 'Stage3-VisualQA', tf.status, {
      expectedTitleFont: tf.expectedTitleFont ?? null,
      manifestTitleFont: tf.manifestTitleFont ?? null,
      findings: tf.findings,
    });
  } else {
    recordGate('title-qa', 'Stage3-VisualQA', 'NO_DATA', { checkedTitles: 0 });
  }

  if (effectiveSource || frameWindows.length > 0) {
    const sl = auditStableLayoutAndJitter({ sourceCode: effectiveSource ?? '', frameWindows });
    recordGate('stable-layout-qa', 'Stage3-VisualQA', sl.status, {
      checkedWindows: sl.checkedWindows,
      sourceChecked: sl.sourceChecked,
      findings: sl.findings,
    });
  } else {
    recordGate('stable-layout-qa', 'Stage3-VisualQA', 'NO_DATA', { checkedWindows: 0 });
  }

  // Canonical Timeline & Audio Policy QA (auto-reads audio.txt & timeline.json when videoDir provided)
  const audioMode =
    options.audioMode ??
    (videoDir && fs.existsSync(path.join(videoDir, 'audio.txt'))
      ? fs.readFileSync(path.join(videoDir, 'audio.txt'), 'utf8').replace(/^\uFEFF/, '').trim()
      : 'voice-only');
  let timelineDurationSec = options.timelineDurationSec ?? null;
  if (timelineDurationSec === null && videoDir && fs.existsSync(path.join(videoDir, 'public/timeline.json'))) {
    try {
      const tl = JSON.parse(fs.readFileSync(path.join(videoDir, 'public/timeline.json'), 'utf8'));
      const capsArr = tl.captions ?? [];
      if (capsArr.length > 0) timelineDurationSec = Number(capsArr[capsArr.length - 1].end ?? 0);
    } catch {
      // ignore
    }
  }
  if (effectiveSource || options.audioDurationSec !== undefined) {
    const ta = auditCanonicalTimelineAndAudioPolicy({
      sourceCode: effectiveSource ?? '',
      audioMode,
      hasNarration: options.hasNarration !== false,
      orchestrationMode: resolvedMode,
      audioDurationSec: options.audioDurationSec ?? null,
      timelineDurationSec,
    });
    recordGate('canonical-timeline-qa', 'Stage2-SourcePreflight', ta.timelineStatus, {
      findings: ta.timelineFindings,
    });
    recordGate('audio-policy-qa', 'Stage2-SourcePreflight', ta.audioStatus, {
      audioMode,
      findings: ta.audioFindings,
    });
  }

  if (subtitleCheck) {
    const sc = evaluateSubtitleContrast(subtitleCheck);
    recordGate('subtitle-qa', 'Stage3-VisualQA', sc.status === 'PASS' ? 'PASS' : 'FAIL', {
      ratio: sc.ratio,
      status: sc.status,
    });
  }

  if (geometry) {
    const geoFindings = [];
    if (geometry.movingObjects) {
      const r = auditTrajectoryAndCollisions(geometry);
      if (!r.passed) geoFindings.push(...(r.findings ?? [{ code: 'TRAJECTORY_COLLISION' }]));
    }
    if (geometry.connectors) {
      const r = auditConnectorRouting(geometry);
      if (!r.passed) geoFindings.push(...(r.findings ?? [{ code: 'CONNECTOR_COLLISION' }]));
    }
    if (geometry.graphicPlan) {
      const r = validateGraphicContracts(geometry.graphicPlan);
      if (!r.passed) geoFindings.push(...(r.findings ?? [{ code: 'GRAPHIC_CONTRACT_VIOLATION' }]));
    }
    recordGate('geometry-qa', 'Stage3-VisualQA', geoFindings.length === 0 ? 'PASS' : 'FAIL', {
      findings: geoFindings,
    });
  }

  // STAGE 4: Motion, Narration Coverage & Visual Diversity QA
  if (phases.length > 0) {
    const nc = auditNarrationBeatsCoverage(phases);
    recordGate('narration-coverage-qa', 'Stage4-MotionSemanticQA', nc.passed ? 'PASS' : 'FAIL', {
      checkedPhases: nc.checkedPhases,
      findings: nc.findings,
    });
  }

  if (motionSamples) {
    const mq = auditPrimaryMotionAndHolds(motionSamples.scene, motionSamples.samples);
    recordGate('motion-qa', 'Stage4-MotionSemanticQA', mq.passed ? 'PASS' : 'FAIL', {
      findings: mq.findings ?? [],
    });
  }

  if (diversityPlan) {
    const sem = auditVisualSemantics(diversityPlan);
    const div = auditVisualDiversity(diversityPlan);
    const allF = [...(sem.findings ?? []), ...(div.findings ?? [])];
    recordGate('visual-diversity-guard', 'Stage4-MotionSemanticQA', sem.passed && div.passed ? 'PASS' : 'FAIL', {
      findings: allF,
    });
  }

  // Active Motion & Anti-Slideshow QA
  if (effectiveSource) {
    const am = auditActiveMotionAndSlideshow(effectiveSource);
    recordGate('active-motion-qa', 'Stage4-MotionSemanticQA', am.status, {
      findings: am.findings,
    });
    const tc = auditSvgTextContainment(effectiveSource);
    recordGate('text-containment-qa', 'Stage3-VisualQA', tc.status, {
      checkedPairs: tc.checkedPairs,
      findings: tc.findings,
    });
  } else {
    recordGate('active-motion-qa', 'Stage4-MotionSemanticQA', 'NO_DATA', {
      findings: [{severity: 'WARNING', code: 'ACTIVE_MOTION_NO_DATA', message: 'No source files found to audit active motion.'}],
    });
    recordGate('text-containment-qa', 'Stage3-VisualQA', 'NO_DATA', {
      checkedPairs: 0,
      findings: [{severity: 'WARNING', code: 'CONTAINMENT_NO_DATA', message: 'No source files found to audit text containment.'}],
    });
  }

  // Enforce honest status: never emit overall PASS if source-level mandatory gates were NOT_RUN/NO_DATA
  const missingMandatoryCoverage = videoDir
    ? gates.filter(
        g =>
          (g.id === 'continuous-canvas-bypass-guard' && g.status === 'NOT_RUN') ||
          (g.id === 'active-motion-qa' && g.status === 'NO_DATA') ||
          (g.id === 'title-qa' && g.status === 'NO_DATA'),
      )
    : [];

  const ok = blockingErrors.length === 0 && missingMandatoryCoverage.length === 0;
  const overallStatus = blockingErrors.length > 0 ? 'FAIL' : missingMandatoryCoverage.length > 0 ? 'PARTIAL' : 'PASS';
  const trace = {
    version: PRODUCTION_GATES_VERSION,
    slug,
    templateId: caps.templateId,
    requestedMode: explicitMode,
    resolvedMode,
    resolutionSource: modeRes.resolutionSource,
    resolvedSourceFiles: sourceGraph.files.map(f => f.rel),
    cachePolicy: cachePolicy.ok ? {
      policy: cachePolicy.policy,
      qaEvidenceCache: cachePolicy.qaEvidenceCache,
      sceneAssetCache: cachePolicy.sceneAssetCache,
    } : { error: cachePolicy.error },
    knowledgeLoaded: {
      relevantIssues: knowledgeBrief.relevantIssueCount,
      contextBytes: knowledgeBrief.contextBytes,
      historicalReportsLoaded: false,
    },
    cacheHit: false,
    inputDigest,
    status: overallStatus,
    readyBlocked: !ok,
    missingMandatoryCoverage: missingMandatoryCoverage.map(g => ({gate: g.id, status: g.status})),
    gates,
    blockingErrorCount: blockingErrors.length,
    elapsedMs: Number((performance.now() - t0).toFixed(2)),
  };

  if (videoDir) {
    const workDir = path.join(videoDir, '.work');
    fs.mkdirSync(workDir, { recursive: true });
    fs.writeFileSync(path.join(workDir, 'production-workflow-trace.json'), JSON.stringify(trace, null, 2));
    if (ok && cachePolicy.ok && cachePolicy.qaEvidenceCache && qaCacheFile) {
      fs.writeFileSync(qaCacheFile, JSON.stringify({ inputDigest, status: 'PASS', trace }, null, 2));
    }
  }

  return {ok, status: overallStatus, cacheHit: false, trace, blockingErrors};
}
