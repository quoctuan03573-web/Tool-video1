# 05 – System Prevention & Regression Results

## 1. Runtime Quality Gates (`scripts/production-quality-gates.mjs` `v1.2.0`)

Wired directly into `scripts/video.mjs` (`--check` and `--render`) and synced to `load-templates/{Synthetic,template-chart}/scripts/`:
- **`canonical-timeline-qa`:**
  - Blocks `GLOBAL_TIMELINE_COMPRESSION_FORBIDDEN` (`(realT / dur) * 198.5`).
  - Blocks `PERCENTAGE_BASED_NARRATION_TIMING` (`dur * 0.20..0.84` on narrated videos).
  - Blocks `SLIDESHOW_CROSSFADE_DISGUISED_AS_CONTINUOUS` (uniform `layerAlpha` crossfade without persistent context/object handoff).
  - Blocks `STALE_AUDIO_TIMELINE_MISMATCH` (`timeline.json` drifting `> 1.5s` from decoded `voice.mp3`).
- **`audio-policy-qa`:**
  - Enforces **narration-only (`voice-only`)** default; blocks `UNAUTHORIZED_SFX_IN_NARRATION_ONLY_JOB` (`tech-ping.wav`, `cursor-click.wav`, `paper-turn.wav`, `SFX_CUES`, or extra `<Audio>` tags).
- **`title-qa` & `stable-layout-qa`:**
  - Never emit false `PASS` when `checkedTitles === 0` (`NO_DATA`).

## 2. Persistent Engineering Knowledge & Template Factory Inheritance

- Added `KI-033` through `KI-037` to `engineering-knowledge/known-issues.json` (total 37 confirmed issues, zero contradictions).
- Added Section 6 (`True Continuous Video, Canonical Clock & Audio Policy Invariants`) to `engineering-knowledge/production-invariants.md`.
- Updated `getTemplateFactoryInheritedGates()` in `scripts/engineering-knowledge.mjs` so `/create-template` automatically inherits `canonical-timeline-qa` and `audio-policy-qa` without imposing Synthetic/Chart/Research Model visual identity.

## 3. Verified Test Suite Summary

| Suite | Command | Result |
| --- | --- | --- |
| True Continuous Restoration Suite (`TC01–TC16` incl. all negative fixtures) | `node scripts/true-continuous-restoration.test.mjs` | **16/16 PASS** |
| Title Motion & Visual Stability Suite (`TS01–06`, `ST01–06`, `WQ01–06`, `FK01–04`) | `node scripts/title-stability-hardening.test.mjs` | **22/22 PASS** |
| Shared Script Sync Check | `node scripts/sync-check.mjs` | **PASS (`checked=30, drifted=0`)** |
| Full Vitest Regression Suite | `npm run test:vitest` | **13/13 files, 158/158 PASS** |

