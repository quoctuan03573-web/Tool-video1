# 01 — Production Paradigm & Root-Cause Audit

## 1. Paradigm Shift: Slide-Based → Action-Based Active Motion Graphics
The previous production pattern treated long-form `Synthetic` and `template-chart` videos as `1 section = 1 static illustration + text swap`, even when running on `ContinuousCanvas`. This restoration shifts production to **Narration → Meaning → Visual Action → Motion → Next State**, where every narrated concept is expressed by an active visual mechanism (sweeping survey scans, live waveform pen-heads, smoothly morphed 24-point statistical clusters, interpolated research-pipeline lens travel, animated comparison brackets, cascading histogram dots, and live column scanners).

## 2. Direct Root Causes Confirmed on Disk

| ID | Reference Video / System Module | Concrete Defect Verified in Source / Trace | Root Cause | Fix Applied |
|---|---|---|---|---|
| `KI-040` | `videos/2026-11-25-du-lieu-sach-spss-van-fail/src/Story.tsx` (L18) | Overlapping full diagrams mid-frame around `~150s` and slideshow dissolve feel | `<g opacity={1-enter}><Plate prev/></g><g opacity={enter}><Plate curr/></g>` rendered two full plates simultaneously | Replaced with clean non-overlapping sequential handoff (`0.34s` exit before `0.48s` incoming build) + enforced in `active-motion-qa` |
| `KI-041` | `videos/2026-11-25-spss-hay-smartpls/src/Story.tsx` (L9) | Every reveal snapped in `0.33s` and froze for the rest of the narration | Universal `p = (j) => clamp((time - phase.times[j]) * 3)` multiplier | Replaced with semantic eased durations (`0.95–1.6s`, `easeOutCubic`) + active continuous mechanisms |
| `KI-042` | `videos/2026-11-25-spss-hay-smartpls/src/Story.tsx` (L14) | 24-point statistical group teleported in 1 frame between Grid, Alpha, EFA, Pearson, and Regression | Discrete `if (step === 2) { x = ...; y = ... }` coordinate switches | Replaced with `pointTarget(j, step, time)` smooth `(x, y, r, color)` interpolation over `1.15s` (`easeInOutCubic`) |
| `KI-043` | `scripts/production-quality-gates.mjs` | Both `2026-11-25-*` videos shared identical `inputDigest` (`5f60c77c...`) and emitted overall `PASS` with `continuous-canvas-bypass-guard: NOT_RUN` & `title-qa: NO_DATA` | Gate only read `src/Video.tsx`, ignoring `src/Story.tsx`, `src/Graphics.tsx`, and `config/chart-resolved.json` | Added `resolveVideoSourceGraph(videoDir)`, `slug` + full source/plan digest keying, and strict `PARTIAL` (`readyBlocked: true`) fail-closed status |
| `KI-044` | `videos/2026-11-25-du-lieu-sach-spss-van-fail/src/Graphics.tsx` (L6) | `155` tiny-text QA warnings (`~9.54px` effective font) | `<Sheet scale={0.34}>` unconditionally rendered `<T size={27}>Bảng khảo sát</T>` | Added `const showHeaderText = scale >= 0.6` guard so micro-scaled badges suppress unreadable text |
| `KI-045` | `scripts/engineering-knowledge.mjs` | `contextBytes: 38884` (`39` full prose issue objects) on every QA run | `loadKnowledgeBrief()` serialized full descriptions instead of compact tuples | Compacted to `{id, gate, rule}` tuples (`9,359` bytes across `45` issues — **75.9% reduction**) |

## 3. Secondary Visual & Motion Gaps Resolved
- **Phase 6 Lens Teleport (`2026-11-25-du-lieu-sach-spss-van-fail`)**: `<Lens x={670} y={225+selected*85}/>` jumped abruptly between research steps; now smoothly interpolates along the 6-step vertical spine with an active progress trail and sightline.
- **Static Clock & Empty-Screen Gaps (`2026-11-25-spss-hay-smartpls`)**: Opening deadline clock hands now genuinely tick; phases `1`, `2` (`~30s`), and `8` (`~140s`) render immediate leading visual anchors at `phase.start` (zero empty-screen gaps); phases `4–7` now run live mediation pulses and a 2-stage PLS-SEM diagnostic progress gauge instead of static text swaps.

