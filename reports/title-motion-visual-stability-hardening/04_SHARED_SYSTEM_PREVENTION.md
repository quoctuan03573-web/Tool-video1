# 04 – Shared System Prevention

## 1. Shared Component Hardening

Rather than patching only a single video file, the fixes were built into shared system modules reused across templates:
- `src/templates/shared/EditorialMotionPrimitives.tsx` — shared `ChoreographedTitle`, `StableEditorialCard`, and `snapSettled` primitives.
- `src/templates/creative/synthetic/ContinuousCanvas.tsx` — settled `ContentTransitionLayer` (`transform: none`, `clipPath: undefined`).
- `scripts/production-quality-gates.mjs` — `extractTitlesFromSource()`, `NO_DATA`-safe `auditTitleTypography()`, and `auditStableLayoutAndJitter()`.

## 2. Persistent Engineering Knowledge Updates (`KI-024`–`KI-032`)

Registered 9 new confirmed issues in `engineering-knowledge/known-issues.json` (total 32 issues, zero contradictions verified by `detectKnowledgeContradictions()`):
- `KI-024`: `title-simple-appearance`
- `KI-025`: `title-lacks-choreography`
- `KI-026`: `stable-card-jitter`
- `KI-027`: `text-measurement-reflow`
- `KI-028`: `subpixel-shake`
- `KI-029`: `border-card-bounds-instability`
- `KI-030`: `sentence-boundary-layout-jitter` / false `title-qa` `checkedTitles=0` PASS
- `KI-031`: `secondary-motion-layout-interference`
- `KI-032`: `post-build-layout-drift`

## 3. Template Factory Inheritance (`/create-template`)

Updated `getTemplateFactoryInheritedGates()` in `scripts/engineering-knowledge.mjs` (invoked directly by `scripts/template-factory.mjs`):
- Every new template created via `/create-template` automatically inherits both upgraded `title-qa` (no trivial opening reveal, no `fontSize` reflow, no false `NO_DATA` pass) and `stable-layout-qa` (frozen post-build card bounds, zero idle oscillation/subpixel jitter).
- Visual style isolation remains strictly preserved (`inheritedStyleImposed: false`): future templates keep their own palette, typography, and layout grammar.
- Verified end-to-end via `kinetic-stable-pilot` fixture (`scripts/title-stability-hardening.test.mjs#FK01`).

