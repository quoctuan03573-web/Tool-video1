# 01 — Root Cause & Layout Baseline (`2026-11-26-50-mau-hay-500-mau`)

## 1. Problem Observed
In the baseline Synthetic Continuous Canvas video [`2026-11-26-50-mau-hay-500-mau`](../../videos/2026-11-26-50-mau-hay-500-mau/output/video.mp4) (`1080×1920`, `105.7s`, ElevenLabs `eleven_v3`, `voice-only`), motion smoothness and visual clarity were already strong, **but the vertical canvas was rigidly partitioned**, leaving large unused blank regions above the subtitles.

Specifically, in the acceptance segment **Phase 1 (`10.94s–25.42s`, `"Mẫu lớn tăng độ chính xác ước lượng"`)** captured at `15.5s` ([`before-phase1-precision.png`](evidence/before-phase1-precision.png)):
- Title ends around `y ≈ 220px`.
- Primary funnel chart was compressed into `y ≈ 580–910px` (only `330px` tall on a `1920px` canvas).
- A decorative horizontal divider (`synth-baseline`) cut across `y ≈ 1160px`.
- From `y ≈ 1160px` to the subtitle band (`y ≈ 1600px`), **`~440px` of empty vertical dead space** sat completely unused.

## 2. Exact Code Root Causes
1. **Hardcoded Stage Container (`videos/2026-11-26-50-mau-hay-500-mau/src/Video.tsx:429`):**
   - `<div style={{position: 'absolute', top: 290, left: 80, right: 80, height: 980}}>` capped the bottom at `y = 1270`, ignoring `~254px` of safe space above `subtitleSafeTopY = 1524`.
2. **Square-ish SVG `viewBox` (`Video.tsx:399`):**
   - `<svg width="100%" height="100%" viewBox="0 0 920 820">` has an aspect ratio of `1.12:1`. Under uniform scaling inside a `920×980` container, the rendered height was further shrunk to `820px` (`y ≈ 370–1190`).
3. **Non-Functional Decorative Divider (`Video.tsx:400`):**
   - `<path data-part-id="synth-baseline" d="M46 792 H874" ... />` visually severed the upper stage from the blank lower half.
4. **Synthetic Single-Visual Stage Height Cap (`src/templates/creative/synthetic/sceneLayout.ts:142`):**
   - `visualHeight()` defaulted `'composition'` visuals to `860px` even when `content.height` had `1250px` available (no theory block present).

## 3. Baseline Geometry Summary
| Metric | Baseline (`50-mau-hay-500-mau`) | Available Safe Band (`1080×1920`) |
| --- | --- | --- |
| Stage container (`y`, `height`) | `top: 290`, `height: 980` | `top: 232`, `height: 1292` |
| Effective SVG `viewBox` | `0 0 920 820` (`820px` tall) | `0 0 952 1292` (`1292px` tall) |
| Phase 1 funnel chart height | `330px` (`y = 210..540` in SVG) | `650px` (`y = 250..900` in SVG) |
| Decorative empty divider | `synth-baseline` present | Removed |
| Subtitle safe top (`y`) | `~1560px` | Strictly protected (`>= 1524px`) |
| Reclaimable dead vertical space | **`~472px`** | Reclaimed smoothly |

## 4. Before-Fix Visual Evidence
- [`evidence/before-phase1-precision.png`](evidence/before-phase1-precision.png) (`15.5s`)
- [`evidence/before-phase2-hanoi.png`](evidence/before-phase2-hanoi.png) (`39.0s`)
- [`evidence/before-phase3-bias.png`](evidence/before-phase3-bias.png) (`55.5s`)
- [`evidence/before-phase5-gpower.png`](evidence/before-phase5-gpower.png) (`86.0s`)

