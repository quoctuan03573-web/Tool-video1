# 05 – Quality Gate Enforcement

## 1. Runtime Guard Mapping (`scripts/production-quality-gates.mjs`)

Every production `scripts/video.mjs --check` and `--render` call now executes progressive Stage 1–5 gates automatically and writes `.work/production-workflow-trace.json`:

| Stage | Gate ID | Validator Invoked | Applicable Templates / Modes | Severity | Cacheable (`auto`) |
| --- | --- | --- | --- | --- | --- |
| Stage 1 – Preflight | `orchestration-mode-resolution` | `resolveOrchestrationMode()` | All templates | Blocking (`FAIL` blocks `READY`) | Yes (SHA-256) |
| Stage 1 – Preflight | `evidence-preflight` | File existence check when `evidenceRequired` | All templates | Blocking | Yes |
| Stage 1 – Preflight | `duration-contract` | Canonical audio vs composition duration check | All templates | Blocking | Yes |
| Stage 2 – Source Preflight | `tsc --noEmit` | TypeScript compiler (`scripts/video.mjs --check`) | All templates | Blocking | No (fast `2–4s`) |
| Stage 2 – Source Preflight | `template-identity-guard` | `validateTemplateIdentity()` | Registered templates with `templateIdentity` | Blocking | Yes |
| Stage 2 – Source Preflight | `continuous-canvas-bypass-guard` | `detectContinuousCanvasBypass()` | `continuous-canvas` only (`NOT_APPLICABLE` for `scene-based`) | Blocking | Yes |
| Stage 3 – Visual QA | `title-qa` | `auditTitleTypography()` | All templates | Blocking | Yes |
| Stage 3 – Visual QA | `subtitle-qa` | `evaluateSubtitleContrast()` | Light/karaoke templates | Blocking | Yes |
| Stage 3 – Visual QA | `geometry-qa` | `auditTrajectoryAndCollisions()`, `auditConnectorRouting()`, `validateGraphicContracts()` | Geometry/custom SVG specs | Blocking | Yes |
| Stage 4 – Motion & Semantic QA | `narration-coverage-qa` | `auditNarrationBeatsCoverage()` | Long phases (`>10s`) | Blocking | Yes |
| Stage 4 – Motion & Semantic QA | `motion-qa` | `auditPrimaryMotionAndHolds()` | Primary motion samples | Blocking | Yes |
| Stage 4 – Motion & Semantic QA | `visual-diversity-guard` | `auditVisualSemantics()`, `auditVisualDiversity()` | Multi-mechanism plans | Blocking | Yes |
| Stage 5 – Final MP4 Acceptance | `final-mp4-acceptance` | `validateFinalMp4()` (`ffprobe` decode, `1080×1920`, audio, duration) | All MP4 renders (`video.mjs --render`) | Blocking | No (always runs on final MP4) |

## 2. Real Production Workflow Traces

Saved from actual `--render` runs in `reports/production-quality-persistent-knowledge/evidence/`:
- `synthetic-workflow-trace.json` (`2026-11-24-giai-ma-cau-truc-du-lieu-hardened`: `status=PASS`, `mode=continuous-canvas`, `resolutionSource=user-template-production-preference`, `relevantIssues=23`, `elapsedMs=25.94`)
- `chart-workflow-trace.json` (`2026-11-24-chart-production-hardened`: `status=PASS`, `mode=continuous-canvas`, `cacheHit=false` after source edit proving automatic cache invalidation, `relevantIssues=21`, `elapsedMs=23.54`)

## 3. Negative Integration Tests (`WE02–WE09`, `BC12`)

Verified end-to-end through `runProductionQualityGates()` (fail-closed):
- Title clipping overflow, forbidden automatic first-word teal accent, and orphan acronym (`EFA`) → **caught by `title-qa` (`WE02`)**
- SVG out-of-bounds viewBox & straight connector crossing label → **caught by `geometry-qa` (`WE03`)**
- Primary visual stall masked by secondary displacement → **caught by `motion-qa` (`WE04`)**
- Repeated identical visual archetype across 3 mechanisms → **caught by `visual-diversity-guard` (`WE05`)**
- `<ContinuousResearchWorkspace />` copied onto Synthetic → **caught by `TEMPLATE_IDENTITY_COLLAPSE` (`WE06`)**
- 4+ phase-exclusive `{phase.id === 'x' && ...}` branches without handoff → **caught by `PHASE_EXCLUSIVE_UNMOUNT_BYPASS` (`WE07`)**
- Long 24.5s phase with only 1 visual beat → **caught by `narration-coverage-qa` (`WE08`)**
- Missing evidence file & `120s vs 198s` duration mismatch → **blocks `READY` (`readyBlocked=true`, `WE09`)**
- White subtitle on `#F8F4E8` light paper → **caught by `subtitle-qa` (`BC12`)**

## 4. Remaining Gaps

- Subjective aesthetic quality (typography elegance, visual balance, color harmony) remains verified by real Chromium visual still inspection rather than synthetic unit assertions.

