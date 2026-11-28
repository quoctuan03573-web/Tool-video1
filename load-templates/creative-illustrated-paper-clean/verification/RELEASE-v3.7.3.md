# Shared frontend system 3.7.3

All future videos selecting this template must use a common design system,
not independently invented CSS per scene. frontend-guide.md is required before
Planner/Spec/Coder/QA, linked in canonical docs and package AGENTS. Policy records
the guide, components, scope and expected per-scene frontendPlan. This planning
field is an instruction, not a claim of automatic aesthetic validation.

PAPER_UI provides common body safe area, spacing, card geometry and text roles.
PaperContent/Stack/Grid/Card/Text implement those rules without arbitrary style
overrides. Different narrative layouts remain available; OpeningHero, main hand,
approved data, voice, emphasis and motion diversity policies are retained.
Live scopes inspect registered UI after motion/font readiness: container overflow,
body coordinates and readable opaque text. Invisible exited hand decorations are
excluded from visible-overflow measurements; no change to the hand component.
Native data-geometry checks added in 3.7.2 remain active.

Full suite: 173 tests across 39 files passed. After refining invisible-decoration
measurement, targeted frontend tests were rerun. TypeScript passed. A real browser
render of the shared stack/grid/card/text system was visually inspected; deliberate
body overflow was rejected. QA stays under the existing video's .work/qa/frontend.
No production video source, MP4, voice or captions were edited or regenerated.

The system standardizes frontend choices and blocks measured errors; arbitrary
unregistered CSS and aesthetics still require whole-video visual/source review.
No guarantee that every future AI will make zero errors, and no Antigravity run
was claimed. Existing MP4 files do not change when the reusable template updates.
