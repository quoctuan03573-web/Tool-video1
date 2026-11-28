# 02 — Adaptive Layout Implementation

## 1. Architecture Strategy (Lightweight, Zero Engine Rewrite)
Per project constraints, we preserved the existing Continuous Canvas architecture, Motion Engine, `TextContainment.tsx`, typography, and `voice-only` narration pipeline intact. No heavy constraint solver or new layout engine was introduced.

## 2. Shared Adaptive Layout Utility
Created [`src/templates/shared/AdaptiveLayout.tsx`](../../src/templates/shared/AdaptiveLayout.tsx) (~155 lines, zero external dependencies):
- **`computeAdaptiveContentRegion(input)`**:
  - Calculates the safe active vertical band between `titleBottomY` (or `topSafeMargin` when untitled) and `subtitleSafeTopY` (`1524px` default on `1080×1920`).
  - When `hasSupportingContent` is `false`, `primaryRegion` expands to claim 100% of the available height (`1292px`, reclaiming `+472px` over the legacy `820px` stage).
  - When `hasSupportingContent` is `true`, cleanly reserves a bounded `supportingRegion` at the bottom with `sectionGap` and gives all remaining height to `primaryRegion`.
  - Preserves backward compatibility via `mode: 'fixed'` (`fixedHeight`) for templates/scenes that explicitly opt into fixed regions.
- **`interpolateLayoutRegion(from, to, progress)`**:
  - Cubic ease-in-out interpolation between `LayoutRect` states so primary visuals expand/contract smoothly when supporting callouts enter or exit (zero teleport or layout jump).
- **`buildAdaptiveSvgProps(region)`**:
  - Generates `{width: '100%', height: '100%', viewBox: '0 0 W H', preserveAspectRatio: 'xMidYMid meet'}` matched 1:1 to container dimensions — **uniform scaling guaranteed, `preserveAspectRatio="none"` never used**.

## 3. Template & Shared Integration
- **Synthetic Exports (`src/templates/creative/synthetic/index.ts`):** Re-exports `computeAdaptiveContentRegion`, `interpolateLayoutRegion`, `buildAdaptiveSvgProps`, and `DEFAULT_VERTICAL_CANVAS`.
- **Synthetic Scene Layout (`src/templates/creative/synthetic/sceneLayout.ts`):** Single-lane `'composition'` visuals without an explicit `stage.height` now adaptively expand up to `min(1180, availableHeight - heading)` instead of capping at `860px`, while multi-lane and explicit-height scenes stay 100% unchanged.
- **Other Templates (`template-chart`, `research-model-intro-flow`, `illustrated-paper-clean`):** Untouched visual identities; can adopt `AdaptiveLayout.tsx` opt-in without breaking any existing fixed layouts.

## 4. Non-Overwriting Acceptance Project (`videos/2026-11-26-50-mau-hay-500-mau-adaptive`)
- Cloned from `videos/2026-11-26-50-mau-hay-500-mau` without modifying the original deliverable.
- Preserved exact `public/voice.mp3` (ElevenLabs `pNInz6obpgDQGcFmaJgB`, `eleven_v3`), `public/timeline.json`, `audio.txt` (`voice-only`), subtitles, and phase timing.
- Refactored [`src/Video.tsx`](../../videos/2026-11-26-50-mau-hay-500-mau-adaptive/src/Video.tsx) to use `computeAdaptiveContentRegion()` (`952×1292`, `viewBox="0 0 952 1292"`), removed `synth-baseline`, and naturally expanded all 7 phases across the vertical canvas — including Phase 1's funnel chart (`330px` → `650px` height) with crisp axis labels and zero filler graphics.

