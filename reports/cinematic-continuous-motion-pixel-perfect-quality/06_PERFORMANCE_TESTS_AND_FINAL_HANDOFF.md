# 06 — Performance, Tests & Final Handoff

## 1. Changed & Added Source Files
- **Shared Core**:
  - `src/templates/shared/TextContainment.tsx` (new: `measureProportionalTextWidth`, `computeContainedBox`, `CONTAINMENT_ROLE_SPECS`, `FittedSvgBox`).
- **Four Templates**:
  - `src/templates/creative/template-chart/ContinuousCanvas.tsx` (Chart `FittedSvgBox` integration).
  - `src/templates/creative/research-model-intro-flow/DynamicResearchModel.tsx` (Model `computeContainedBox` dynamic width + `data-containment-*` + settled `transform: none`).
  - `src/templates/creative/synthetic/index.ts` (Synthetic shared containment exports).
  - `src/templates/creative/illustrated-paper-clean/Paper.tsx` & `index.ts` (Clear `PaperFittedTag`).
  - `config/template-capabilities/illustrated-paper-clean.json` (Clear capability manifest supporting `scene-based` & `continuous-canvas`).
- **Quality Gates, Runtime DOM QA & Knowledge**:
  - `scripts/text-containment-qa.mjs` (new: `auditSvgTextContainment`, `auditDomContainmentPairs`, `analyzeMp4MotionCoverage`).
  - `scripts/production-quality-gates.mjs` (`v1.4.0`: `text-containment-qa` + `script/script.json` title fallback).
  - `scripts/dom-layout-verify.mjs` (`v2.3.0`: live Chromium `[data-containment-role]` runtime containment check).
  - `scripts/engineering-knowledge.mjs` (`text-containment-qa` inherited by Template Factory).
  - `engineering-knowledge/known-issues.json` (`KI-046`–`KI-049`), `production-invariants.md` (Section 8), `user-production-preferences.md`.
  - Synced to `load-templates/{Synthetic,template-chart}/scripts/`.

## 2. Test & Sync Results
- `node --test scripts/cinematic-containment.test.mjs`: **6/6 PASS** (`CC01`–`CC06`, including negative fixtures for both user-reported overflow bugs, runtime DOM containment, Template Factory inheritance, and `<14KB` knowledge brief).
- `node scripts/sync-check.mjs`: **PASS** (`checked=30`, `drifted=0`).
- `npm run test:vitest`: **13/13 files · 158/158 PASS**.

## 3. Render & Preflight Timings
- Preflight gates (`production-quality-gates.mjs` v1.4.0): **`29.42–39.62 ms`** per video.
- Full MP4 renders (`concurrency=6`):
  - `2026-11-26-chart-cinematic` (`705` frames): `113.69s` (PNG `TEXT_QA` profile)
  - `2026-11-26-model-cinematic` (`591` frames): `25.71s`
  - `2026-11-26-synthetic-cinematic` (`525` frames): `66.56s` (PNG `TEXT_QA` profile)
  - `2026-11-26-clear-cinematic` (`504` frames): `29.14s`
- LLM Token Usage: `not_available` (not instrumentally measured by CLI).

## 4. Rollback Instructions
- All 4 acceptance videos live in standalone non-overwriting `videos/2026-11-26-*-cinematic/` folders and can be removed independently.
- Template upgrades are strictly additive (`FittedSvgBox`, `PaperFittedTag`, `illustrated-paper-clean.json`, `text-containment-qa.mjs`) and preserve `scene-based` backward compatibility; revert via `git checkout` on the listed files if needed.

