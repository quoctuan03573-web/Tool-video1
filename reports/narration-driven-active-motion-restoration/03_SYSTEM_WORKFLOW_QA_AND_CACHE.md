# 03 — System Workflow, Quality Gates & Cache Hardening

## 1. Full Source-Graph QA Coverage (`scripts/production-quality-gates.mjs` v1.3.0)
- **`resolveVideoSourceGraph(videoDir)`**: Discovers and reads ALL `src/*.{tsx,ts,mjs,js}` files (including `Root.tsx`, `ContinuousRoot.tsx`, `Video.tsx`, `Story.tsx`, `Graphics.tsx`) and digests `config/chart-plan.json`, `config/chart-resolved.json`, `public/timeline.json`, `audio.txt`, and `video.json`.
- **Title Extraction for Plan-Driven Videos**: Automatically extracts opening and section titles from `config/chart-resolved.json` / `config/chart-plan.json` so `Story.tsx`-based videos run real `title-qa` (`9` titles on V1, `11` titles on V2) instead of reporting `NO_DATA`.
- **New `active-motion-qa` Gate (`Stage4-MotionSemanticQA`)**: Statically blocks:
  - `FULL_PLATE_CROSSFADE_OVERLAP_RISK` (`opacity={1-enter}` + `opacity={enter}` on `<Plate>`)
  - `OVERLY_COMPRESSED_UNIVERSAL_REVEAL` (`clamp((time - phase.times[j]) * 3)`)
  - `ABRUPT_COORDINATE_TELEPORT` (`if (step === 2) { x = ...; y = ... }`)

## 2. Content-Specific Cache Keys & Honest Fail-Closed Status
- **`inputDigest` Isolation**: Now hashes `slug`, `sourceGraphDigest`, `resolvedSourceFiles`, `gateImplementation`, `frameWindows`, `titles`, and `audioMode`.
  - V1 (`2026-11-25-du-lieu-sach-spss-van-fail-active`): `d980c26ed0b107a1b75b13b72d0337c6ad5b232afd91d44c3ce6d0bd1810daf8` (`4` source files)
  - V2 (`2026-11-25-spss-hay-smartpls-active`): `ff8dc3cc38126570fcbd8283f0fc587da09da249b2d3c3f85e8289d63b2d5449` (`3` source files)
  - Zero cross-video digest collisions.
- **Strict Fail-Closed (`PARTIAL`)**: When `videoDir` is provided and any mandatory source gate (`continuous-canvas-bypass-guard`, `active-motion-qa`, or `title-qa`) reports `NOT_RUN` or `NO_DATA`, `runProductionQualityGates()` returns `ok: false`, `status: 'PARTIAL'`, `readyBlocked: true`, and refuses to write a `PASS` cache entry.

## 3. Audio Policy & Template Sync
- All 3 active acceptance videos enforce `audio.txt = voice-only` with zero unauthorized SFX/BGM.
- Updated `scripts/production-quality-gates.mjs` and `scripts/engineering-knowledge.mjs` were synced to `load-templates/Synthetic/scripts/` and `load-templates/template-chart/scripts/`, verified by `node scripts/sync-check.mjs` (`PASS | checked=30 | drifted=0`).

