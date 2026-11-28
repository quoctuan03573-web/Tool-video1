# 06 – Persistent Engineering Knowledge

## 1. Repository Knowledge Structure (`engineering-knowledge/`)

All engineering knowledge is stored as compact, version-controlled repository files (never relying on conversation memory):
- `engineering-knowledge/index.md` — entry point, rule precedence hierarchy, and update protocol.
- `engineering-knowledge/production-invariants.md` — active global technical invariants (Continuous Canvas, Typography, Subtitles, Geometry, Semantics, Motion, Diversity, Identity, Pipeline, Performance, Output).
- `engineering-knowledge/user-production-preferences.md` — versioned active defaults (`mp4`, `voice-only`, `continuous-canvas` for new Synthetic/Chart jobs, `auto` safe cache policy, `canonical-audio-duration`, `never-overwrite-existing`) with explicit `superseded` markers for legacy policies.
- `engineering-knowledge/known-issues.json` — structured **Known Issue Registry** (`KI-001` through `KI-023`) covering all 23 historical regression groups with confirmed root causes, fix references, prevention rules, applicable capabilities, runtime gates, and regression test links.
- `engineering-knowledge/regression-map.json` — maps all 23 historical regression categories to automated tests, runtime gates, and Template Factory inheritance.
- `engineering-knowledge/capability-index.json` — compact renderer, motion behavior, backdrop, and guard discovery map.
- `engineering-knowledge/template-guidance/` — isolated template-specific guidance (`synthetic.md`, `chart.md`, `research-model.md`).

## 2. Rule Precedence & Contradiction Detection

`detectKnowledgeContradictions()` enforces strict precedence (`explicit-user-request` > `saved-project-config` > `global-technical-invariants` > `user-production-preferences` > `template-specific-guidance`) and flags any two `active` rules with conflicting values for the same `policyKey`, while cleanly ignoring `superseded` historical entries (`PK05–PK06`).

## 3. Compact Retrieval & Workflow Integration

- **CLI & Runtime Loader (`scripts/engineering-knowledge.mjs`):** `loadKnowledgeBrief({ templateId, orchestrationMode, capabilities })` loads ONLY relevant global invariants, filtered known issues, and the matching template guidance (`< 12 KB`, `historicalReportsLoaded: false`, irrelevant templates explicitly excluded).
- **New Agent Session Discovery:** Wired directly into `AGENTS.md` and `docs/gen-video/compact-context.md` so any future coding agent immediately runs `node scripts/engineering-knowledge.mjs --template <id> --mode <mode>`.
- **`/gen-video` Integration:** Executed automatically inside `scripts/production-quality-gates.mjs` whenever `scripts/video.mjs` runs `--check` or `--render`.
- **`/create-template` Integration (`scripts/template-factory.mjs`):** `runTemplateFactory()` automatically invokes `getTemplateFactoryInheritedGates(spec)` so every future template inherits global technical invariants + capability-matched quality gates (`inheritedStyleImposed: false` — zero imposition of Synthetic/Chart/Research Model visual identity). Verified via `noir-editorial-fixture` (`PK09–PK10`).
- **Self-Updating Mechanism:** `recordKnownIssue(entry)` validates required schema fields and rejects duplicate IDs/titles before appending (`PK13`).

