# 03 – Visual Stability Hardening

## 1. Layout Freeze & Progressive Card Build (`StableEditorialCard`)

Implemented in `src/templates/shared/EditorialMotionPrimitives.tsx`:
- **Frozen integer dimensions:** Explicit `Math.round(width)` and `Math.round(height)` with `boxSizing: 'border-box'` and `overflow: 'hidden'`, so cards NEVER resize after build.
- **Progressive internal build order:**
  1. Card shell rises smoothly (`pShell`) + top accent bar draws across width.
  2. Internal card title (`SPSS Output` / `SmartPLS Output`) rises cleanly (`pHeader`).
  3. Bullet items appear sequentially (`delaySec: 0.45s, 0.85s, 1.25s`) instead of popping in one flat frame.
- **Exact `scale(1)` & `transform: none` at rest:** Eliminates Chromium fractional-scale border shimmer (`scale(1.04)` removed).

## 2. Subpixel & Compositor Hardening

- **`snapSettled(value, progress)`:** Smooth float interpolation during active motion (`0 < progress < 1`), snapped to exact integer pixels when settled (`progress <= 0.001 || progress >= 0.999`).
- **Settled `ContentTransitionLayer` (`ContinuousCanvas.tsx`):** Returns `transform = 'none'` and `clipPath = undefined` whenever `enterP >= 0.999 && exitP <= 0.001`, preventing GPU texture re-snapping during reading holds.
- **Eliminated idle sinusoidal card oscillation:** Removed continuous `Math.sin(t)` bobbing on Likert 1–5 tiles and EFA `Q4` card, and disabled stepping backdrop parallax behind reading cards.

## 3. Sentence-Boundary & Subtitle Isolation

- Global continuous clock (`t = (realT / dur) * 198.5` for Synthetic, `t = frame / fps` for Chart) guarantees sentence boundaries never restart card or title animations.
- `AcademicKaraokeSubtitle` remains isolated in `stableRegion={true}` at `topPx={1530}`, preventing subtitle segment changes from shifting primary visuals.

## 4. Stable Layout / Jitter QA (`auditStableLayoutAndJitter`)

Added to `scripts/production-quality-gates.mjs` and wired into `scripts/video.mjs`:
- Static checks: catches `fontSize: interpolate(...)`, continuous `Math.sin/cos(t)` transforms on content blocks, and fractional non-1.0 hold scales.
- Numeric frame-window bbox drift checks (`frameWindows`): flags position drift `> 0.5px` (`STABLE_STATE_POSITION_JITTER`) or width/height oscillation `> 0.5px` (`POST_BUILD_DIMENSION_OSCILLATION`).
- Returns `NO_DATA` (never fake `PASS`) when no source or frame data is supplied.

