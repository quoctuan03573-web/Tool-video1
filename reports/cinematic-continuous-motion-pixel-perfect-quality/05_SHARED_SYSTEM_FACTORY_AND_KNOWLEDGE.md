# 05 — Shared System, Template Factory & Persistent Engineering Knowledge

## 1. Shared Core & Quality Gate Upgrades
- **`scripts/production-quality-gates.mjs` (`v1.4.0`)**:
  - Integrated `text-containment-qa` (`auditSvgTextContainment`) into `Stage3-VisualQA`.
  - Extended automatic title extraction to `config/chart-resolved.json`, `config/chart-plan.json`, and `script/script.json` so all four templates (including Clear) run real `title-qa` with zero false `NO_DATA` passes.
  - Preserved strict fail-closed `PARTIAL` (`readyBlocked: true`) status when mandatory gates lack data.
- **`scripts/dom-layout-verify.mjs` (`v2.3.0`)**:
  - Captures live Chromium `[data-containment-role]` box/text pairs across sampled frames and runs `auditDomContainmentPairs()` inside `verifyVideoTypography()`.
- **`scripts/text-containment-qa.mjs`**:
  - Provides `auditSvgTextContainment()`, `auditDomContainmentPairs()`, and `analyzeMp4MotionCoverage()` (ffmpeg 2fps primary-region motion analyzer masking out the bottom subtitle strip).

## 2. Persistent Engineering Knowledge (`engineering-knowledge/`)
- Appended **`KI-046`–`KI-049`** to `engineering-knowledge/known-issues.json` (total `49` issues) covering node text overflow, annotation pill overflow, Chromium runtime containment pairs, and full-video primary-region motion analysis.
- Added Section 8 to `engineering-knowledge/production-invariants.md` and two active defaults (`motion.fourTemplates.profile`, `layout.textContainment.contract`) to `engineering-knowledge/user-production-preferences.md` (`detectKnowledgeContradictions().ok === true`).
- Runtime knowledge brief remains compact (**`<14KB`**) via `{id, gate, rule}` tuple serialization.

## 3. Template Factory (`/create-template`) & Sync
- `getTemplateFactoryInheritedGates()` automatically attaches `text-containment-qa` and `active-motion-qa` to future templates without imposing any visual style (`inheritedStyleImposed: false`, verified by `CC05`).
- Registered `config/template-capabilities/illustrated-paper-clean.json` for Clear (`scene-based` default preserved; `continuous-canvas` supported and preferred for new jobs).
- Synced updated scripts to `load-templates/{Synthetic,template-chart}/scripts/` (`sync-check.mjs`: `PASS | checked=30 | drifted=0`).

