# 08 – Final Handoff

## 1. Summary of Completed Work

All four objectives of **Production Quality Hardening & Persistent Engineering Knowledge** are implemented, wired into runtime workflows, benchmarked, and verified with real MP4 deliverables.

## 2. Key Changed & Created Files

- **Persistent Engineering Knowledge:**
  - `engineering-knowledge/index.md`
  - `engineering-knowledge/production-invariants.md`
  - `engineering-knowledge/user-production-preferences.md`
  - `engineering-knowledge/known-issues.json` (`KI-001`–`KI-023`)
  - `engineering-knowledge/regression-map.json`
  - `engineering-knowledge/capability-index.json`
  - `engineering-knowledge/template-guidance/{synthetic,chart,research-model}.md`
  - `scripts/engineering-knowledge.mjs`
- **Runtime Mode, Cache Policy & Quality Gate Enforcement:**
  - `scripts/runtime-policy.mjs`
  - `scripts/production-quality-gates.mjs`
  - `scripts/video.mjs` (wired Stage 1–4 gates + adaptive `concurrency=6` + `--concurrency <n>`)
  - `scripts/template-factory.mjs` (wired `getTemplateFactoryInheritedGates()`)
  - `config/template-capabilities/synthetic.json` & `config/template-capabilities/template-chart.json`
  - `AGENTS.md` & `docs/gen-video/compact-context.md`
- **Tests & Acceptance Deliverables:**
  - `scripts/production-hardening.test.mjs` (**66/66 PASS**)
  - `videos/2026-11-24-giai-ma-cau-truc-du-lieu-hardened/output/video.mp4` (`198.528s`, `26.58 MB`)
  - `videos/2026-11-24-chart-production-hardened/output/video.mp4` (`85.333s`, `3.77 MB`)

## 3. Active Production Defaults

- **Output format:** `mp4` (`videos/<slug>/output/video.mp4`); CapCut draft optional on explicit request.
- **Audio default:** `voice-only` (`public/voice.mp3` only unless explicit `--audio=<mode>`).
- **Orchestration mode (new Synthetic / Chart jobs):** `continuous-canvas` via `preferredModeForNewJobs`; existing saved projects preserve their saved mode; `--mode=scene-based` always honored.
- **Cache policy (`safePolicy`):** `auto` — `qaEvidenceCache=ON` (SHA-256 verified), `sceneAssetCache=OFF` for direct MP4 / Continuous Canvas (ON only for scene-based CapCut clip pipelines).
- **Render concurrency:** Adaptive `Math.max(2, Math.min(6, Math.floor(cores / 2)))` (`6` on 12-core host, override via `--concurrency <n>`).

## 4. How Future Agents & Templates Use Persistent Knowledge

- **Future Coding Agents:** `AGENTS.md` and `docs/gen-video/compact-context.md` direct agents to run `node scripts/engineering-knowledge.mjs --template <id> --mode <mode>` to load a compact `<12 KB` brief without scanning historical `reports/`.
- **Future `/create-template` Templates:** `scripts/template-factory.mjs` automatically calls `getTemplateFactoryInheritedGates(spec)` to inherit global technical invariants and capability-matched gates while preserving independent visual identity (`inheritedStyleImposed: false`).

## 5. Verification Commands & Rollback

- Load brief: `node scripts/engineering-knowledge.mjs --template creative/synthetic --mode continuous-canvas`
- Run hardening suite: `node scripts/production-hardening.test.mjs`
- Run Vitest: `npm run test:vitest`
- Run sync check: `node scripts/sync-check.mjs`
- Rollback: Revert `scripts/video.mjs`, `scripts/template-factory.mjs`, `config/template-capabilities/{synthetic,template-chart}.json`, and remove `engineering-knowledge/` + the 3 new `scripts/*.mjs` modules. All prior videos (`2026-11-24-giai-ma-cau-truc-du-lieu`, `2026-11-24-giai-ma-cau-truc-du-lieu-restored`, `2026-11-24-chart-continuous-restored`) and legacy templates (`research-model-intro-flow`, `spatial-flow-sfx`, `illustrated-paper-clean`) remain untouched.

