# 01 – Implementation & Root Causes

## 1. Verified Baseline Findings (Direct Source Audit)

Every baseline observation from `reports/synthetic-chart-creative-identity-restoration/` was re-verified against live repository source before editing:

| Area | Finding Verified on Disk | Confirmed Root Cause | Action Taken |
| --- | --- | --- | --- |
| `scripts/video.mjs` quality enforcement | Confirmed: `--check` only ran `tsc --noEmit`; `--render` never invoked `validateTemplateIdentity`, `detectContinuousCanvasBypass`, `auditTitleTypography`, or `loadKnowledgeBrief`. | Quality validators existed as standalone modules & unit tests without a wired runtime entry point in `video.mjs`. | Implemented `scripts/production-quality-gates.mjs` and wired `runPreflightGates()` directly into `scripts/video.mjs` (`--check` and `--render`), emitting `.work/production-workflow-trace.json`. |
| `config/template-capabilities/synthetic.json` | Confirmed: `synthetic.json` had `visualOrchestration.mode = "scene-based"`, `cacheCapabilities.defaultMode = "off"`, and was missing a root `templateIdentity` block. | Manifest preserved legacy defaults without separating new-job production preference or safe cache policy. | Added `templateIdentity`, `visualOrchestration.preferredModeForNewJobs: "continuous-canvas"`, and `cacheCapabilities.safePolicy: "auto"` (preserving legacy `mode: "scene-based"` and `defaultMode: "off"` for backward compatibility). |
| `config/template-capabilities/template-chart.json` | Confirmed: `visualOrchestration.mode = "scene-based"` and `cacheCapabilities.defaultMode = "off"`. | Same as above. | Added `preferredModeForNewJobs: "continuous-canvas"` and `safePolicy: "auto"` without breaking legacy defaults. |
| MP4 render speed (`435s` for 198.5s) | Confirmed: `scripts/video.mjs` hardcoded `concurrency: 2` on a 12-core host (`16.7%` CPU core utilization). | Static `concurrency: 2` throttled parallel Chromium frame capture. | Benchmarked `concurrency=2` vs `4` vs `6` on identical 180-frame slice; adopted adaptive `Math.max(2, Math.min(6, Math.floor(cores / 2)))` with `--concurrency <n>` override. Full 198.5s Synthetic render dropped from `435.42s` to `324.78s` (**-25.4%**). |
| Creative typography & 9:16 space | Confirmed: Opening title used plain static text; Regression Scatter + Venn sat side-by-side in top third leaving ~60% empty lower void. | Fixed narrow visual groups and uniform top-left text styling. | Hardened `2026-11-24-giai-ma-cau-truc-du-lieu-hardened` with masked staggered editorial typography, semantic emphasis, and full 9:16 vertical stage utilization; created 85.3s 6-stage Chart production video `2026-11-24-chart-production-hardened`. |
| Persistent engineering knowledge | Confirmed: Historical fixes were scattered across multi-phase `reports/`, requiring new agent sessions to either miss rules or read large report archives. | No compact, version-controlled engineering knowledge registry or runtime loader existed. | Created `engineering-knowledge/` (`index.md`, `production-invariants.md`, `user-production-preferences.md`, `known-issues.json` `KI-001`–`KI-023`, `regression-map.json`, `capability-index.json`, `template-guidance/*.md`) + `scripts/engineering-knowledge.mjs`, wired into `AGENTS.md`, `compact-context.md`, `video.mjs`, and `template-factory.mjs`. |

## 2. Modified & Created Source Files

- **Persistent Knowledge System:** `engineering-knowledge/*`, `scripts/engineering-knowledge.mjs`
- **Runtime Policy & Quality Enforcement:** `scripts/runtime-policy.mjs`, `scripts/production-quality-gates.mjs`, `scripts/video.mjs`, `scripts/template-factory.mjs`
- **Manifests & Agent Entry:** `config/template-capabilities/synthetic.json`, `config/template-capabilities/template-chart.json`, `AGENTS.md`, `docs/gen-video/compact-context.md`
- **Acceptance Compositions (non-overwriting):** `videos/2026-11-24-giai-ma-cau-truc-du-lieu-hardened/`, `videos/2026-11-24-chart-production-hardened/`
- **66-Test Hardening Suite:** `scripts/production-hardening.test.mjs`

## 3. Items With Insufficient Evidence / Explicit Boundaries

- **Actual LLM token counts:** `not_available` (execution harness does not expose per-turn token counters to workspace scripts). Reported honestly as `not_available` rather than estimated.
- **Per-scene MP4 incremental clip stitching for Continuous Canvas:** Deliberately NOT enabled for full-composition Continuous Canvas MP4s because persistent visual objects can span the entire timeline; direct render with adaptive `concurrency=6` achieved a 25.4% speedup with 100% frame accuracy and zero seams.

