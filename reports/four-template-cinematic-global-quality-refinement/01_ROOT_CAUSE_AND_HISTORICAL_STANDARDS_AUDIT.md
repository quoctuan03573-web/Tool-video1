# 01 — Root Cause & Historical Standards Audit (35-Item Coverage)

## 1. Template Alias Clarification & Confirmed Root Causes
- **Exact 4 Templates in `src/templates/creative/`**:
  1. `creative/template-chart` (`src/templates/creative/template-chart/`)
  2. `creative/research-model-intro-flow` (`src/templates/creative/research-model-intro-flow/`)
  3. `creative/synthetic` (`src/templates/creative/synthetic/`)
  4. `creative/illustrated-paper-clean` (**Clear / Clean**, `src/templates/creative/illustrated-paper-clean/`) — mapped via `resolveTemplateAlias()` (`clear`/`clean`/`creative-illustrated-paper-clean` → `creative/illustrated-paper-clean`).
- **Confirmed Root Cause of Handwritten Title in `2026-11-26-clear-cinematic` (`KI-050`)**:
  - `src/templates/creative/illustrated-paper-clean/tokens.ts` set `PAPER_FONTS.hand = '"Segoe Print", "Segoe UI", Arial, sans-serif'`, `HandwrittenTitle.tsx` defaulted to `PAPER_FONTS.body` (`600`), and `config/template-capabilities/illustrated-paper-clean.json` declared `editorialTitleFont: "Segoe Print"`.
- **Confirmed Root Cause of `TEXT_QA: NO_DATA` on Clear (`KI-052`)**:
  - `scripts/dom-layout-verify.mjs`'s `remotionShimPlugin` lacked `Freeze` and `OffthreadVideo` exports (imported by `Transitions.tsx` and `TutorialMedia.tsx`), causing esbuild bundling to fail during Chromium `TEXT_QA`. Fixed; `2026-11-26-clear-refined` now runs real Chromium `TEXT_QA` (`136` text objects, `47` containment pairs, `TimesNewRomanPS-BoldMT` + `SegoeUI-Bold` observed).

## 2. 35-Item Historical Standards Audit

| # | Standard | Runtime Status | Scope | Verification |
|---:|---|---|---|---|
| 1 | Continuous Canvas | Active | All 4 | `production-quality-gates.mjs` (`continuous-canvas-bypass-guard`) |
| 2 | Scene-Based compatibility | Active | All 4 | Preserved as default in manifests; `--mode=scene-based` honored |
| 3 | Narration-driven motion | Active | All 4 | Real Whisper `timeline.json` cues drive every phase |
| 4 | Primary motion | Active | All 4 | `analyzeMp4MotionCoverage()`: `76.1–87.9%` primary active ratio, `0` stalls |
| 5 | Secondary motion | Active | All 4 | Coordinated pulses, underlines, callouts, captions |
| 6 | Content transitions | Active | All 4 | Non-overlapping handoffs, in-place morphs, ink spine progression |
| 7 | Persistent objects | Active | All 4 | Persistent models, 24-point clusters, survey sheets, ink spine |
| 8 | Motion pacing | Active | All 4 | `0.85–3.8s` semantic eased durations; `* 3` (`0.33s`) blocked (`KI-041`) |
| 9 | Canonical timeline | Active | All 4 | `canonical-timeline-qa` enforces `1.0×` clock (`frame / fps`) |
| 10 | Visual diversity | Active | All 4 | Distinct visuals per concept; `visual-diversity-guard` |
| 11 | Template identity | Active | All 4 | `template-identity-guard` + 4 distinct palettes/grammars |
| 12 | Creative title | Active | All 4 | `ChoreographedTitle` semantic word-group & underline reveals |
| 13 | Times New Roman title preference | **Fixed & Active** | All 4 | `title-font-qa` (`KI-050`) + `TimesNewRomanPS-BoldMT` verified in Chromium |
| 14 | Subtitle karaoke | Active | All 4 | `ContinuousCaptions` & `PaperCaptions` synced to word timestamps |
| 15 | Font fidelity | **Fixed & Active** | All 4 | `dom-layout-verify.mjs` `v2.3.0` CDP font observation (`font=OBSERVED`) |
| 16 | Text integrity | Active | All 4 | `auditFrozenCaptionIntegrity` + `TEXT_QA` |
| 17 | Semantic wrapping | Active | All 4 | `computeContainedBox()` semantic word wrap + `title-qa` |
| 18 | Stable typography | Active | All 4 | Frozen font sizes, `transform: none` when settled |
| 19 | Sentence-boundary jitter | Active | All 4 | `stable-layout-qa` + continuous global clock |
| 20 | Text containment | Active | All 4 | `FittedSvgBox` + static `text-containment-qa` + Chromium `checkedContainmentPairs` |
| 21 | Geometry safety | Active | All 4 | `geometry-motion-qa.mjs` swept bounds & collision checks |
| 22 | Connector routing | Active | All 4 | Routed edges avoiding nodes/labels (verified in `after-model-progress.png`) |
| 23 | SVG overflow | Active | All 4 | `TEXT_OUTSIDE_CANVAS` + `FittedSvgBox` |
| 24 | Effective font size | Active | All 4 | `SMALL_EFFECTIVE_TEXT` + `<Sheet scale >= 0.6>` guard (`KI-044`) |
| 25 | Data integrity | Active | Chart/Model/Synth | Exact statistical labels & provenance |
| 26 | Visual semantics | Active | All 4 | Mechanism-specific visuals (Alpha gauge, EFA clusters, OLS line, CI 95%) |
| 27 | Background quality | Active | All 4 | Distinct paper backdrops (`ChartPaperBackdrop`, `#F5F0DF`, `SyntheticPaperBackdrop`, `#FFFDF8`) |
| 28 | Narration-only policy | Active | All 4 | `audio-policy-qa` + PCM correlation `0.9939–0.9977` |
| 29 | MP4 validation | Active | All 4 | `validateFinalMp4()` via `ffprobe` |
| 30 | Cache correctness | Active | All 4 | `slug` + full `src/*.{tsx,ts}` graph + plan/timeline `inputDigest` |
| 31 | Actual QA execution | **Fixed & Active** | All 4 | `Freeze`/`OffthreadVideo` shim fix enabled Clear `TEXT_QA` (`136` obj) |
| 32 | No false PASS | Active | All 4 | Strict `PARTIAL` (`readyBlocked: true`) on `NOT_RUN`/`NO_DATA` |
| 33 | Context efficiency | Active | All 4 | Compact `{id, gate, rule}` knowledge brief (`<14KB` for 52 issues) |
| 34 | Template Factory inheritance | Active | Future templates | Inherits `text-containment-qa`, `active-motion-qa`, `title-qa`, `audio-policy-qa` |
| 35 | Persistent engineering knowledge | Active | Global | `engineering-knowledge/` updated (`KI-001`–`KI-052`, zero contradictions) |

