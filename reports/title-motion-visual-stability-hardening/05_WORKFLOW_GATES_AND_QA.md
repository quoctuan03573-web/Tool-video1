# 05 – Workflow Gates & QA Enforcement

## 1. Title QA Real-Data Fix (Zero False PASS)

- **Previous Bug (`KI-030`):** `scripts/video.mjs` invoked `runProductionQualityGates()` without passing `titles`, causing `auditTitleTypography()` to return `PASS` with `checkedTitles = 0`.
- **Fix Implemented (`scripts/production-quality-gates.mjs` `v1.1.1`):**
  - Added `extractTitlesFromSource(sourceCode)` to automatically extract real titles from `<ChoreographedTitle ... groups={...} />` (including ternary branches), named `groups: [{text: '...'}]` arrays (e.g. Chart `stageHeaders`), `data-editorial-title="..."`, and `title: '...'` metadata objects.
  - Enforced strict **`NO_DATA` guard**: if `checkedTitles === 0`, `auditTitleTypography()` returns `{ passed: false, status: 'NO_DATA', checkedTitles: 0 }` — never fake `PASS`.
  - Added `TITLE_ANIMATED_FONT_SIZE_REFLOW` and `OPENING_TITLE_TRIVIAL_REVEAL` blocking checks.

## 2. Stable Layout / Jitter QA (`stable-layout-qa`)

- Wired directly into Stage 3 of `runProductionQualityGates()` (called automatically by `scripts/video.mjs --check` and `--render`):
  - **Source checks:** Flags `fontSize: interpolate(...)`, continuous `Math.sin/cos(t)` oscillation on content containers, and fractional non-1.0 hold scales (`scale(1.04)`).
  - **Numeric frame-window checks:** Flags position drift `> 0.5px` (`STABLE_STATE_POSITION_JITTER`) or width/height oscillation `> 0.5px` (`POST_BUILD_DIMENSION_OSCILLATION`).
  - **No-data safety:** Returns `NO_DATA` when no source or frame window data is provided.

## 3. Live Production Workflow Traces

Saved in `reports/title-motion-visual-stability-hardening/evidence/`:
- `syn-stable-workflow-trace.json`: `title-qa: PASS (checkedTitles > 0)`, `stable-layout-qa: PASS`, `continuous-canvas-bypass-guard: PASS`, `template-identity-guard: PASS`.
- `chart-stable-workflow-trace.json`: `title-qa: PASS (checkedTitles = 6)`, `stable-layout-qa: PASS`, `continuous-canvas-bypass-guard: PASS`, `template-identity-guard: PASS`.

