# Optional continuous workspace (Synthetic and Template-chart)

This is an orchestration mode, not a visual theme. Existing projects and the default remain `scene-based`. To select continuous storytelling, author `config/chart-plan.json` with `orchestrationMode: "continuous-canvas"`. The registered capability must declare both its real renderer and shared core. Unsupported requests fail; no scene fallback is reported as continuous.

## Authoring contract

Keep schemaVersion 2, template, width 1080, height 1920, fps 30, duration and technical `scenes` with consecutive integer-frame ranges. Technical clips do not define visual lifetimes. They can cut through narration or a transform without restarting its clock.

Add `workspace: {version:1, background, phases, objects}`. A phase has id, absolute start, title and semanticDirection from `coordinateSemanticMotion`. An object has stable id, renderer, semantic role (`primary`/`secondary`), create, optional retire, initial numeric state, immutable data, references/factRefs, and events. Each event has absolute start/end, numeric `to` properties and a semantic reason. Each property samples existing state and velocity before a new event. Punctuation never schedules an event.

The shared implementation extends `src/motion/continuous-quality.mjs` (the same scalar handoff primitives used by Research); it does not copy Research renderer/theme/model panels. `PersistentCanvas.tsx` keeps one React tree, title handoff and object identities. Templates own backgrounds and renderObject registries. Synthetic's registry supports observation construction/filter/reorganization, an inspection lens and a causal route. Chart supports persistent percentage series/axes/labels, sequential construction, comparison and chart↔table geometry. Custom SVG/React registries remain unrestricted; these are examples, not a closed creative catalog.

Current built-in continuous adapters use a fixed portrait coordinate space and percentage bars with nonnegative values and a declared fixed axis maximum. Dynamic rescaling, line morphs and arbitrary statistical panels require an authored template renderer and explanatory cues; they are not claimed as native built-ins. Never change facts/units/signs to make a transition easier. Declare illustrative versus empirical provenance. References must point to existing objects.

Plan active primary changes tied to verified words: construct, interact, inspect, regroup, transform, compare and focus. An opacity or scale change alone does not satisfy primary-motion preflight. Readability holds are valid. Consult the secondary director's necessity decision; omit redundant notes/summary strips. The author can justify a clarification, but should not treat every phase as another card reveal.

Titles use measured semantic wrapping before animation, default no positional color, masks/underline and outgoing context. Keep each template's fonts/palette. Captions live in a fixed safe region, are font-measured and frozen for React/native mapping. Main visuals stay above y=1500. No source footage sound, BGM or SFX unless explicitly requested.

## Pipeline

1. Generate and verify narration using the existing common pipeline. Keep approved script and exact aligned tokens; retain repairs under that video's .work. No fabricated timestamps or successful reports.
2. Write the continuous plan. Preserve template-specific creative identity and narration-driven events. Fetch only `node scripts/ai-context.mjs <slug> --capability continuous-workspace` when this capability is needed.
3. Run `node scripts/synthetic.mjs <slug>` or `node scripts/template-chart.mjs <slug>`. Their optional route calls the shared preparation plugin. It emits a canonical ContinuousRoot, Root alias, resolved plan, measured captions and CapCut jobs; other modes use the existing paths unchanged.
4. Run the selected existing `*-verify.mjs`. The continuous route performs workspace static checks, current audio proof, actual Chromium boundaries/geometry/title/caption checks, negative injections, random seeks and clip restoration. Subjective creativity/readability still requires evidence-backed review.
5. For explicit CapCut delivery, run `node scripts/capcut-render.mjs <slug> --cache on` then `python -B scripts/capcut-draft.py <slug>`. The normal exporter delegates only this mode to its optional hybrid plugin. Silent clips carry titles and complex SVG animation; native text carries editable karaoke; one full narration track is audible. Native SVG paths/title glyphs are not editable. Never overwrite old drafts.
6. Ordinary `/gen-video` still defaults to MP4 through `node scripts/video.mjs <slug> --render`. This route re-verifies a selected continuous plan before rendering. CapCut remains explicit; the current maintenance acceptance requests it.

## QA, caching and Factory

The real cache compiler binds each canonical technical clip to `workspaceCheckpoint`: objects alive in the interval, relevant earlier updates, active/carry titles and referenced facts. An early persistent edit invalidates affected later clips. A local late object does not invalidate earlier clips. Arbitrary/custom roots remain conservative and bind full JSON. Source, fonts, render tools, QA rules and current speech evidence remain mandatory. QA-rule changes revalidate existing pixels without a render. Warm hits never substitute for current whole-video QA.

Use existing guards, actual decoded clips and seven-frame boundaries. Review transformations and table/label states, not only static screenshots. Negative tests must detect resets, background changes, jumps, axis/SVG recreation, frame gaps, subtitle shifts, clipping and collisions. No heuristic certifies aesthetic quality.

Factory 1.6 exposes a real style-neutral PersistentCanvas adapter for a newly selected continuous template, with explicit renderer slots. Missing custom renderers throw until authored. Custom caption theme/native mapping must also be implemented before media preparation. New scaffolds are not automatically READY and do not automatically claim an unimplemented alternate mode. Synthetic and Chart have real implementations of both modes. Factory tracks explicit active-primary, continuity and clip-restoration evidence alongside the existing gates.

CapCut Desktop playback/export remains `PENDING_USER_VALIDATION` until directly observed. Package sources and installed mappings must be synchronized together; never migrate old projects implicitly.

Continuous QA registers real screenshot/object-state evidence through the existing QaEvidenceCache and write/verifyCrossStageHandoff protocol. Frame checksums and the complete workspace input/runtime fingerprint are checked before reuse. Decode/band checks remain separate clip gates. Unchanged-source warm validation reuses the measured pass; changed frame evidence forces recapture.

## Custom SVG/React registries

After preparation, author a wrapper entry when a story needs visuals beyond the supplied demonstration grammar. Import the chosen template's ContinuousCanvas and your own React registry, then render `<SyntheticContinuousCanvas {...props} customVisuals={registry}/>` (or `ChartContinuousCanvas`). Register that wrapper with Remotion. Keep functions in the component closure; JSON defaultProps cannot carry React functions. Object `renderer` selects a registry key and receives `{object,state,time,plan}`. Preserve object IDs and use the supplied absolute state/time. Unknown registry keys fail explicitly.

The generated ContinuousRoot is the built-in dispatcher; preparation can regenerate it, so keep a custom wrapper in a separate authored file and point jobs/entryPoint to that file after preparation. Opaque custom roots bind the complete plan conservatively. Imported `src/visuals` dependencies are fingerprinted in continuous mode. Real custom-registry render tests for both templates are retained in `.test-work/synthetic-chart-continuous-canvas/custom-renderer-check.json`.
