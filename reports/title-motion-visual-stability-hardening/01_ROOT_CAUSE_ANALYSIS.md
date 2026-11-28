# 01 – Root Cause Analysis (Title Motion & Visual Jitter)

## 1. Confirmed Title Issues

Direct inspection of `videos/2026-11-24-giai-ma-cau-truc-du-lieu-hardened/src/Video.tsx` and `scripts/production-quality-gates.mjs` confirmed:
1. **Simple/flat title reveal:** Opening title used plain inline `<div>` opacity/translate without semantic word-group choreography, underline/accent sweep, or coordinated visual progression.
2. **Live `fontSize` interpolation reflow (`KI-027`):** `fontSize: interpolate(bOpenPeel, [0, 1], [68, 52])` altered glyph metrics every frame during condensation (`17.0s–17.9s`), causing subtle horizontal/vertical text reflow jitter.
3. **False `title-qa PASS` with `checkedTitles = 0` (`KI-030`):** `scripts/video.mjs` called `runProductionQualityGates()` without passing `titles`, and `auditTitleTypography()` treated an empty array as `PASS` (`checkedTitles: 0`).

## 2. Confirmed Jitter / Shake Root Causes

Direct code and runtime inspection confirmed **four concrete root causes** of card/content block jitter:
1. **Persistent GPU transform/clipPath on settled `ContentTransitionLayer` (`src/templates/creative/synthetic/ContinuousCanvas.tsx`, `KI-028`):** Even at rest (`enterP === 1 && exitP === 0`), `ContentTransitionLayer` kept `transform: translateY(0.0px) scale(1.0000)` and `clipPath: inset(0% 0.0% 0% 0.0%)`, forcing Chromium GPU layer compositing that shimmers 1px borders during sibling repaints.
2. **Fractional hold scale & flat SVG card pop (`KI-026`, `KI-029`):** Opening `SPSS Output` / `SmartPLS Output` cards held at `scale(1.04)` (fractional `3.328px` strokes) with un-snapped float coordinates and zero progressive shell → header → bullet build order.
3. **Continuous idle `Math.sin(t)` oscillation on bordered text cards (`KI-026`):** Likert 1–5 tiles (`Math.sin(t * 1.5 + i) * 7`) and the EFA `Q4` card (`Math.sin(t * 2.2) * 16`) vibrated continuously every frame during reading holds (and detached `Q4` from its static curved connectors).
4. **Stepping `Math.round(parallaxX * 0.25)` backdrop jump (`src/templates/creative/synthetic/paper.tsx`, `KI-028`):** Discrete integer jumps every ~0.4s behind bordered reading cards amplified visual instability.

## 3. Related Source Files

- `src/templates/shared/EditorialMotionPrimitives.tsx` (new shared `ChoreographedTitle`, `StableEditorialCard`, `snapSettled`)
- `src/templates/creative/synthetic/ContinuousCanvas.tsx` (settled `transform: none` / `clipPath: undefined`)
- `src/templates/creative/synthetic/paper.tsx` (smooth subpixel-free backdrop coordinates)
- `scripts/production-quality-gates.mjs` (`extractTitlesFromSource`, `NO_DATA` guard, `auditStableLayoutAndJitter`)
- `scripts/engineering-knowledge.mjs` & `engineering-knowledge/known-issues.json` (`KI-024`–`KI-032`)
- `videos/2026-11-24-giai-ma-cau-truc-du-lieu-stable/src/Video.tsx`
- `videos/2026-11-24-chart-production-stable/src/Video.tsx`

