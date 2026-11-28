# 03 – Runtime Mode & Cache Policy

## 1. Deterministic Orchestration Mode Resolution (`scripts/runtime-policy.mjs`)

Implemented `resolveOrchestrationMode()` with zero hardcoded template names and strict 5-level priority:
1. `explicit-user-request` (CLI / job override — e.g. `--mode=scene-based`)
2. `saved-project-config` (`videos/<slug>/video.json` or `config/chart-plan.json` — never silently migrates existing projects)
3. `user-template-production-preference` (`manifest.visualOrchestration.preferredModeForNewJobs`)
4. `template-default` (`manifest.visualOrchestration.mode`)
5. `legacy-compatible-default` (`scene-based`)

- **New `creative/synthetic` & `creative/template-chart` jobs:** Automatically resolve `continuous-canvas` via `user-template-production-preference`.
- **Existing saved projects:** Retain their stored orchestration mode (`saved-project-config` beats `user-template-production-preference`).
- **Explicit Scene-Based requests:** Always respected (`explicit-user-request` beats all defaults).
- **Other templates:** `research-model-intro-flow` remains `continuous-canvas`; legacy templates (`spatial-flow-sfx`, `illustrated-paper-clean`) remain `scene-based`.
- **Unsupported modes:** Rejected cleanly with `UNSUPPORTED_ORCHESTRATION_MODE` (fail closed).
- **Traceability:** Every `scripts/video.mjs` run logs and writes `templateId`, `requestedMode`, `resolvedMode`, and `resolutionSource` to `.work/production-workflow-trace.json`.

## 2. Cache Audit (`cacheCapabilities.defaultMode = "off"`)

Direct audit of `scripts/scene-asset-cache.mjs`, `scripts/qa-evidence-cache.mjs`, and `scripts/video.mjs` confirmed:
- **Why `defaultMode` was `"off"`:** `scene-asset-cache.mjs` was designed for per-scene clip rendering in `capcut-render.mjs`. In full-composition Continuous Canvas MP4 rendering (`scripts/video.mjs`), persistent objects can depend on earlier timeline state, making naive per-scene clip reuse unsafe.
- **What IS 100% safe for MP4 & Continuous Canvas:** SHA-256 hash-keyed **QA Evidence Cache** (`production-quality-gates.mjs` → `.work/qa-gate-cache.json`) keyed on `PRODUCTION_GATES_VERSION + templateId + resolvedMode + SHA-256(Video.tsx) + inputs`. Any source, title, geometry, or persistent-state change immediately invalidates the digest.

## 3. Safe Automatic Cache Policy (`safePolicy: "auto"`)

`resolveSafeCachePolicy()` supports `auto | on | off`:

| Template & Mode | Output Pipeline | `qaEvidenceCache` | `sceneAssetCache` | `remotionBundleCache` | Rationale |
| --- | --- | --- | --- | --- | --- |
| Synthetic / Chart (`continuous-canvas`) | `mp4` | **ON** (`auto`) | **OFF** | **OFF** | Safe SHA-256 QA reuse; persistent cross-timeline state forbids per-scene clip cache. |
| Synthetic / Chart (`scene-based`) | `mp4` | **ON** (`auto`) | **OFF** | **OFF** | Direct MP4 does not emit per-scene intermediate clips. |
| Synthetic / Chart (`scene-based`) | `capcut-draft` | **ON** (`auto`) | **ON** (`auto`) | **OFF** | Scene-based clip pipeline has verified dependency graph hashing. |
| Any (`policy=off`) | Any | **OFF** | **OFF** | **OFF** | Explicit override respected. |

