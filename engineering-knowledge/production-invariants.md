# Production Invariants (Active v1.0.0)

Global technical invariants enforced across workflows. Creative style remains template-owned.

## 1. Continuous Canvas & Orchestration
- Continuous Canvas is an **orchestration mode**, NEVER a uniform visual style.
- "No page transitions" does NOT mean "no content transitions": use in-place morphs, selective exits, local reveals, reflows, and overlapping `ContentTransitionLayer` handoffs.
- Never unmount/remount phases via mutually exclusive `{phase.id === 'x' && ...}` branches without overlapping handoff or persistent object continuity.
- Never reset object state or local clocks at sentence boundaries (`.`, `?`, `!`); use a continuous global clock `t = frame / fps`.
- Background must remain persistent (zero flash/reset). Scene-Based mode remains fully preserved.

## 2. Typography & Subtitles
- Never break Vietnamese syllables/words mid-word, orphan acronyms on a lone line, or split tight technical terms awkwardly.
- Never auto-color the first word of a title teal/accent (`firstWordAccent = true` is forbidden). Emphasis must be semantic.
- Keep line wrapping stable during entrance animations (`stableRegion={true}` for karaoke subtitles); subtitle updates must never reflow primary visuals.
- On light editorial paper, never use low-contrast white subtitle text. Word-level karaoke must use real alignment timestamps, never evenly divided fake timings.

## 3. Geometry, Layout & Visual Semantics
- Check full swept trajectories (width, height, scale, rotation, stroke), not only start/end positions.
- Connectors must route cleanly around labels and nodes; never let moving objects pass through text or clip out of SVG `viewBox`.
- Illustrations must reflect the actual statistical/conceptual mechanism (never reuse the same node-graph with swapped labels for Alpha, EFA, Regression, and HTMT).
- Never fabricate empirical statistics or conflate correlation with causation.

## 4. Motion & Visual Diversity
- Long phases (`> 10s`) require multiple semantic primary visual beats aligned with narration (or an explicitly declared intentional reading hold).
- Secondary motion (karaoke, background drift, ticker) never substitutes for primary visual development.
- Reusing a shared engine does not permit repeating the same primary composition across unrelated concepts.

## 5. Template Identity, Pipeline, Performance & Output
- Never copy `research-model-intro-flow`'s fixed header/card/ticker wrapper onto `Synthetic`, `template-chart`, or new `/create-template` templates.
- Run schema/evidence preflight and `tsc --noEmit` before full render; validate final MP4 decode, resolution, duration, and audio via `ffprobe`.
- Never claim `PASS` or `READY` when fixtures/evidence are missing or a critical gate fails (fail closed).
- Never fabricate LLM token counts (report `not_available` when unmeasured) or pass warm-cache timings off as cold new-video speed.
- Never overwrite previous acceptance videos when producing improved iterations.

## 6. True Continuous Video, Canonical Clock & Audio Policy Invariants
- A fixed background with full-content crossfades is **NOT** Continuous Canvas; retain meaningful persistent context/objects and coordinate natural content handoffs.
- All visuals, titles, transitions, and subtitles MUST share one canonical real-time clock (`const timeSec = frame / fps`). Global timeline compression (`(realT / dur) * oldDuration`) is strictly forbidden.
- Never schedule narrated phases using duration percentages (`dur * 0.20`, `dur * 0.36`); derive every beat from real word-level narration alignment (`public/timeline.json`).
- Default audio policy is **STRICT NARRATION-ONLY (`voice-only`)**. SFX and BGM are permanently removed from the production pipeline (`audio.txt !== voice-only`, `audioDesign` SFX cues, `pencil-cues.wav`, `narration-with-sfx.wav`, `tech-ping.wav`, `cursor-click.wav`, `paper-turn.wav`, `whoosh`, and `amix` mixes are unconditionally blocked).
- Having one audio stream does not prove narration-only; verify source audio policy and MP4 audio correlation against raw `public/voice.mp3`.
- A validator returning `PASS` with `checkedItems === 0` is invalid; report `NO_DATA` or `NOT_RUN`.


## Rendered typography

- Preserve exact aligned text, punctuation and spaces. Word identity must not rely on a timestamp.
- Audit actual HTML and SVG text after parent transforms. Keep glyph proportions natural and flag small effective sizes. Record platform font faces for sampled glyphs.
- Karaoke highlight changes color without moving glyphs. Treat missing runtime samples as NO_DATA. Inspect native-resolution final MP4 crops independently of DOM checks.

## 7. Action-Based Active Motion Graphics & Anti-Slideshow Invariants
- Never plan videos as `1 section = 1 static slide`; plan `Narration -> Meaning -> Visual Action -> Motion -> Next State` with live mechanisms (moving signals, smooth point-cloud morphing, ticking clocks, animated comparison brackets, active scanners).
- Never crossfade two full-stage plates (`opacity={1-enter}` + `opacity={enter}` on `<Plate>`); exit or condense outgoing diagrams cleanly before building the incoming action, or morph persistent objects in place.
- Never compress all reveals with a universal `0.33s` (`* 3`) multiplier or teleport persistent data points in 1 frame; use semantic eased durations (`0.8-2.2s`) and interpolated `(x, y, r, color)` trajectories.
- Guard text inside scaled SVG components (`scale < 0.6` hides micro-headers) so post-transform effective font sizes never fall below readable thresholds.
- QA must inspect the full `src/*.{tsx,ts}` source graph (including `Story.tsx` and `Graphics.tsx`), key cache digests by `slug` + source graph + plan/timeline hashes, and fail closed (`PARTIAL`, `readyBlocked: true`) when mandatory gates are `NOT_RUN` or `NO_DATA`.

## 8. Cinematic Continuous Motion & Pixel-Perfect Text Containment (Chart, Model, Synthetic, Clear)
- Motion must participate directly in explaining narration (anticipation -> build -> interaction -> development -> settle -> continuation -> handoff); an entrance animation followed by a static hold is NOT complete choreography.
- High motion density NEVER means 2x speed or idle object shake; increase meaningful multi-stage actions and overlapping choreography while keeping settled objects rock-steady.
- Every node, badge, callout, annotation, and card MUST use font-aware content-driven sizing (`FittedSvgBox` / `computeContainedBox` in `src/templates/shared/TextContainment.tsx`) with role-specific padding so text never overflows borders or spills off contrast backgrounds at any motion frame.
- Preserve independent visual identities across Chart (`template-chart`), Model (`research-model-intro-flow`), Synthetic (`synthetic`), and Clear (`illustrated-paper-clean`).
- Verify final rendered MP4s with `text-containment-qa` (static + Chromium DOM pairs) and `analyzeMp4MotionCoverage()` (primary visual region masked from subtitles).

## 9. Adaptive Continuous Canvas & Dynamic Space Utilization
- Use adaptive content space (`src/templates/shared/AdaptiveLayout.tsx`): reserve only necessary regions, reclaim unused vertical space smoothly when supporting blocks are absent, and omit decorative horizontal dividers that chop empty space.
- Preserve uniform SVG aspect ratio (`preserveAspectRatio="xMidYMid meet"` matched 1:1 to container dimensions); never use `preserveAspectRatio="none"` or distort geometry/text.
- Strictly protect title and subtitle safe areas (`subtitleSafeTopY`) during adaptive expansion and smooth region reflow (`interpolateLayoutRegion`); keep `mode: 'fixed'` compatibility for templates/scenes that explicitly need fixed regions.
