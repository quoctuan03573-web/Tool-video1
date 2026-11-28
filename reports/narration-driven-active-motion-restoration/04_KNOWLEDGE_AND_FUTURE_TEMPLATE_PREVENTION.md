# 04 — Persistent Engineering Knowledge & Future Template Prevention

## 1. New Known Issues Registered (`engineering-knowledge/known-issues.json`)
Six concrete issues (`KI-040`–`KI-045`) were appended with exact root causes, `fixRef`, `preventionRule`, `regressionTestRef`, and `runtimeGate`:
- **`KI-040`**: Full-plate opacity crossfade overlaps unrelated diagrams during transitions (`active-motion-qa`, `AM01`).
- **`KI-041`**: Universal `0.33s` (`* 3`) reveal multiplier compresses illustrations into pop-then-freeze slides (`active-motion-qa`, `AM02`).
- **`KI-042`**: Abrupt 1-frame coordinate teleport on persistent data points breaks visual continuity (`active-motion-qa`, `AM03`).
- **`KI-043`**: QA source-entry bypass on `Story.tsx` videos caused identical `inputDigest` and false `PASS` (`active-motion-qa`, `AM04`/`AM05`).
- **`KI-044`**: Scaled-down SVG `Sheet` subcomponents produce unreadable `<12px` effective font sizes (`text-rendering-qa`, `AM06`).
- **`KI-045`**: Uncompacted engineering knowledge brief inflated per-video context to `38.8KB` (`template-identity-guard`, `AM07`).

## 2. Knowledge Context Compaction (`scripts/engineering-knowledge.mjs`)
- `loadKnowledgeBrief()` now emits compact `{id, gate, rule}` tuples instead of full multi-paragraph prose objects.
- Measured runtime payload dropped from **`38,884` bytes (39 issues)** to **`9,359` bytes (45 issues)** — a **75.9% context reduction** while covering 6 more issues!
- Added `motionDirection: 'high-activity-action-driven-motion-graphics'` for `creative/synthetic` and `creative/template-chart`.

## 3. Automatic Inheritance for Future `/create-template` & `/gen-video` Jobs
- `getTemplateFactoryInheritedGates()` now automatically attaches `active-motion-qa` alongside `canonical-timeline-qa`, `audio-policy-qa`, `title-qa`, `text-rendering-qa`, `stable-layout-qa`, and `geometry-qa` for all `continuous-canvas` templates.
- Updated `engineering-knowledge/production-invariants.md` (Section 7) and `docs/gen-video/compact-context.md` so every future agent session inherits the Action-Based Motion Graphics contract automatically without reading historical `reports/`.
- Preserved backward compatibility with Scene-Based mode, `research-model-intro-flow`, `spatial-flow-sfx`, and `illustrated-paper-clean`.

