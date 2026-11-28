# 05 — Shared System, Alias Resolution & Future Prevention

## 1. Template Alias & Capability Resolution (`scripts/capability-resolver.mjs`)
- Added `resolveTemplateAlias()` and manifest `aliases` matching so `clear`, `clean`, and `creative-illustrated-paper-clean` always resolve to `creative/illustrated-paper-clean` (never creating a duplicate Clear template).
- Also maps `chart` → `creative/template-chart`, `model` → `creative/research-model-intro-flow`, and `synthetic` → `creative/synthetic`.

## 2. Automated Title Font QA (`scripts/production-quality-gates.mjs` v1.5.0)
- Added `auditTitleFontPreference()` (`title-font-qa` in `Stage3-VisualQA`):
  - Enforces `Times New Roman` in manifests and source across all 4 academic/editorial templates.
  - Blocks unintended handwritten/script fonts (`Segoe Print`, `Comic Sans`, `Caveat`, `Dancing Script`, `Pacifico`, `Brush Script`, `cursive`).
  - Does NOT impose `Times New Roman` on future non-academic templates (`NOT_APPLICABLE` outside the 4 registered templates unless requested).

## 3. Chromium `TEXT_QA` Shim Fix (`scripts/dom-layout-verify.mjs`)
- Exported `Freeze` and `OffthreadVideo` in `remotionShimPlugin`, restoring full Chromium DOM/SVG typography, CDP font observation, and runtime containment QA for `creative/illustrated-paper-clean`.

## 4. Persistent Engineering Knowledge (`engineering-knowledge/`)
- Appended `KI-050`–`KI-052` (52 total issues; runtime brief stays `<14KB`, zero contradictions).
- Added active defaults `typography.fourTemplates.titleFont = Times New Roman` and `template.alias.clear = creative/illustrated-paper-clean` in `engineering-knowledge/user-production-preferences.md`.
- Synced updated scripts to `load-templates/{Synthetic,template-chart}/scripts/` (`sync-check.mjs`: `PASS | checked=30 | drifted=0`).

