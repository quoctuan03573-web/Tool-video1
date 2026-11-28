# 04 — Regression Suite, Knowledge Persistence & Final Handoff

## 1. Regression Verification Results
All focused and full-repository test suites passed with zero failures:

| Suite | Result | Scope |
| --- | --- | --- |
| `node scripts/adaptive-canvas-layout.test.mjs` | **7/7 PASS** | Expanded primary space, dynamic space reclamation, smooth interpolation, uniform 1:1 SVG (`preserveAspectRatio="xMidYMid meet"`), safe-area protection, fixed-region compatibility, `voice-only` & `<14KB` brief |
| `node scripts/permanent-sfx-removal.test.mjs` | **8/8 PASS** | Confirms narration-only pipeline remains strictly enforced with zero SFX/BGM regression |
| `node scripts/four-template-refinement.test.mjs` | **6/6 PASS** | Confirms Clear alias, Times New Roman titles, and Chromium shim integrity |
| `node scripts/cinematic-containment.test.mjs` | **6/6 PASS** | Confirms `FittedSvgBox` / `TextContainment` and Template Factory inheritance |
| `node scripts/sync-check.mjs` | **PASS (`checked=30, drifted=0`)** | Zero drift across shared scripts and template packages |
| `npm run test:vitest` | **13/13 files · 158/158 PASS** | Full repository unit & integration suite |

## 2. Engineering Knowledge & Compact Context Updates
- **`engineering-knowledge/known-issues.json`:** Added `KI-055` (rigid `920×820` box + `synth-baseline` dead space) and `KI-056` (`sceneLayout.ts` single-visual `860px` cap). Total runtime brief stays strictly under `14KB`.
- **`engineering-knowledge/user-production-preferences.md`:** Added active policy `layout.synthetic.adaptiveContentSpace = adaptive-reclaim-vertical`.
- **`engineering-knowledge/production-invariants.md`:** Added Section 9 (*Adaptive Continuous Canvas & Dynamic Space Utilization*).
- **`docs/gen-video/compact-context.md`:** Added concise 1-line rule to keep future `/gen-video` runs lightweight and token-efficient.

## 3. Modified & Created Files
- [`src/templates/shared/AdaptiveLayout.tsx`](../../src/templates/shared/AdaptiveLayout.tsx) (new lightweight shared utility)
- [`src/templates/creative/synthetic/index.ts`](../../src/templates/creative/synthetic/index.ts) (exports adaptive helpers)
- [`src/templates/creative/synthetic/sceneLayout.ts`](../../src/templates/creative/synthetic/sceneLayout.ts) (single-lane adaptive stage height)
- [`videos/2026-11-26-50-mau-hay-500-mau-adaptive/src/Video.tsx`](../../videos/2026-11-26-50-mau-hay-500-mau-adaptive/src/Video.tsx) (adaptive acceptance composition)
- [`videos/2026-11-26-50-mau-hay-500-mau-adaptive/output/video.mp4`](../../videos/2026-11-26-50-mau-hay-500-mau-adaptive/output/video.mp4) (final verified MP4)
- [`scripts/adaptive-canvas-layout.test.mjs`](../../scripts/adaptive-canvas-layout.test.mjs) (7/7 regression suite)

