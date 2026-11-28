# Synthetic / Template-chart: compact agent entry contract

Applies only to creative/synthetic and creative/template-chart. Read this at
entry instead of loading their entire historical specifications and source tree.
The full specifications remain authoritative references, loaded by capability
when their details are needed. Mandatory router, storage, CapCut, common audio
and QA contracts still apply. This does not change template selection or models.

## Production sequence

Before choosing an effect, query `node scripts/ai-context.mjs --find-components "<visual intent>"`.
The compact brief also uses `context.txt` to return `localComponentCandidates`.
Load the selected entry with `node scripts/ai-context.mjs --component <id>` and
carry its ID, props and aligned cue into the visual spec. Read
[local component discovery](local-component-discovery.md) for the source and fallback.

1. Set up videos/<slug>; import supplied document text AND images if applicable.
   Write approved script, generate narration and verify aligned words using the
   existing common pipeline. **AUDIO: NARRATION ONLY. SFX AND BGM ARE NOT SUPPORTED BY THE PRODUCTION PIPELINE.** Never generate `audioDesign` SFX cues, `pencil-cues.wav`, or `narration-with-sfx.wav`. Recover
   failures automatically within the existing bounded recovery contract.
2. Run `node scripts/synthetic-direct.mjs <slug>` or
   `node scripts/template-chart-direct.mjs <slug>`. Read only the generated
   config/visual-director-brief.json initially. It contains narration once,
   original block metadata, source facts once, timing references, creative
   invariants, asset index and capability index. Missing block timing is explicitly
   unresolved: load original aligned words; never infer boundaries from text size.
3. Before authoring a capability for the first time, obtain its documents with
   `node scripts/ai-context.mjs <slug> --capability storyboard` (or design, svg,
   data, motion). Read the emitted .work/context/task-context.json. Load related
   capabilities together as needed; avoid repeatedly reading unchanged docs.
   Direct file access is also valid. The index is a map, never a closed catalog.
   Before a plan exists, use `--block <id>` for that narration block's exact words
   and neighbors. Use `--asset <id>` for one registry entry including semantic parts.
   Unresolved block timing returns the original words with an explicit scope flag.
4. Invent config/chart-plan.json (Synthetic also accepts synthetic-plan.json),
   source facts, assets and optional src/visuals/index.tsx. SchemaVersion 2 remains
   canonical. Optional compactVersion 1 adds defaults.plan/defaults.scene/
   defaults.visual, recursively merged with explicit overrides (arrays replace),
   and named `tokens` referenced as `{"$token":"name"}`. All shorthand is
   expanded before resolvePlan, source validation, rhythm/layout QA and export.
   Never use shorthand to remove creative intent, timing, precision or beats.
5. Run the existing template prepare, story/source audit and verify. On layout
   error, load `node scripts/ai-context.mjs <slug> --scene <id>`. It includes the
   current authored scene, adjacent and shared/carry dependencies, exact words,
   global settings/facts, grouped errors and representative frame paths.
   Inspect only relevant frames first. Global edits require full context.
6. Use Phase 2A scene verification while repairing, then mandatory full verify
   before CapCut export. Preserve editable narration/captions and native layers;
   render complex visuals as silent intermediate scene clips where needed.
   Default delivery remains MP4; use editable CapCut when explicitly requested. Never skip guards or certify partial QA as full.

## Non-negotiable creative and visual contract

- Both templates are creative systems. Invent examples, mechanisms, original
  SVG/React, arbitrary composition, data transformations and meaningful transitions.
  No preset-only catalog, fewer beats, icon-only substitution or fixed layouts.
- Warm paper #F6EFDF, subtle texture, high contrast, Vietnamese-safe typography,
  measured text and safe areas. Opening: actual leading illustration (not merely
  a chart category), short centered title above it. Follow detailed template
  typography rules via design capability; do not change its appearance.
- Reveal visuals with narration, use purposeful multi-phase motion and continuity,
  avoid prolonged paragraph-only scenes. Preserve source numbers, statistical
  meaning, fact references, object states and transitions. Manage hypothetical
  provenance without a decorative default watermark.
- Narration, visual labels and subtitles remain separate. Preserve verified
  word-level timing, adaptive semantic caption groups and selected template font.
  Visual-only scene clips must not contain baked captions or voice.

## References, cache and fallback

All paths have video/project scope and SHA-256. Originals are never deleted or
truncated: narration, timeline, facts, full asset registry and the prior full brief
remain accessible. The full brief is .work/context/full-brief.json. Use --full on
template-direct for the previous brief format if compact routing causes missing
context; rerun without --full to restore compact mode. No provider prompt caching
is claimed. Application cache is local to .work/context/cache and invalidates on
input/code/docs/assets/QA changes. Regenerate director brief after approved script,
timeline, facts or registry changes; stale source references fail explicitly.

Avoid loading full report.json or full video context for one local defect. If
lazy retrieval produces too many calls, load full context once and continue;
preserving creative information takes priority over reducing bytes.

Optional filter-reflow v1: load `--capability filter-reflow` when useful. Declare scene.behaviors with target/remove/timing; both resolvePlan functions compile automatically. Manual motion and custom composition remain available. It uses existing hybrid CapCut clips, not native editable row keyframes.

Optional CapCut native export: fetch --capability capcut-native only when an explicit exportStrategy is requested. Production remains LEGACY; no AI-authored keyframes or GUI acceptance claim.

Optional shared motion library: fetch --capability motion-behaviors only when useful. The compact capability lists six IDs. Author chooses FAST, ADAPTIVE (custom + behaviors), or CREATIVE (custom only); no keyword forces a behavior. No extra model-routing call. Unsupported intent must keep its creative meaning via custom composition, never be silently simplified.

Optional verified scene asset cache: read docs/gen-video/scene-cache.md only when using cache. It is per-video, opt-in and integrated into capcut-render.mjs; default remains OFF. Cached assets never replace current source/audio/full-project QA.

Optional continuous workspace: fetch `--capability continuous-workspace` when requested. Declare orchestrationMode explicitly; both installed templates keep scene-based as the default. Use persistent IDs, absolute events, active primary motion and the existing verify/render/export commands. Read docs/gen-video/continuous-workspace.md; no page transitions or implicit project migration.

## Capability-first & template identity (Synthetic vs Chart)
- Orchestration mode (`continuous-canvas` vs `scene-based`) is NOT a visual style. Never copy Research Model Intro Flow's fixed header + fixed card + bottom strip layout onto Synthetic or Chart.
- New Synthetic and Chart jobs default to `continuous-canvas` via `preferredModeForNewJobs` (`scripts/runtime-policy.mjs`); saved projects keep their stored mode and `--mode=scene-based` is always respected.
- Persistent engineering knowledge: load a compact template brief via `node scripts/engineering-knowledge.mjs --template <id> --mode <mode>` (reads `engineering-knowledge/` instead of historical `reports/`).
- Production quality gates (`scripts/production-quality-gates.mjs`) run automatically inside `scripts/video.mjs --check` and `--render`, reusing SHA-256 verified QA evidence under `safePolicy=auto` and writing `.work/production-workflow-trace.json`.
- Synthetic: reuse `SyntheticPaperBackdrop`, `ContentTransitionLayer`, `FreeComposition`, `InteractiveRig`, `morphGeometry` (`interpolateSvgPath`), and multi-beat narration choreography (never phase-exclusive hard unmount/remount).
- Chart: reuse `ChartPaperBackdrop`, `ChartContinuousCanvas` (`bars`, `line`, `donut`, `number`, `table`, `persistent-series`, `free-composition`), `dataMotion`, and persistent series/table handoffs.

## Action-Based Visual Direction & Active Motion
- Think in **Visual Actions** (`Narration -> Meaning -> Visual Action -> Motion -> Next State`), never `1 section = 1 static illustration + text swap`.
- Avoid full-plate `1-enter`/`enter` crossfades, `0.33s` (`* 3`) pop-then-freeze reveals, and 1-frame coordinate teleports; animate mechanisms smoothly (`0.8-2.2s` eased motion, interpolated point morphs, live comparison brackets, scanning highlights, and ticking/active metaphors).
- Keep SVG labels readable after parent transforms (hide decorative micro-headers when `scale < 0.6`) and verify full `src/*.{tsx,ts}` coverage with `active-motion-qa` and honest `PARTIAL`/`PASS` gate reporting.
- Use adaptive content space (`computeAdaptiveContentRegion`). Reserve only necessary regions. Reclaim unused vertical space smoothly without useless dividers or SVG stretching. Preserve existing motion, typography, safe areas and template identity.
