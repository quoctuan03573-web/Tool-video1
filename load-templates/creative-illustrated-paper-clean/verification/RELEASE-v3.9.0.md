# Surfaces and supporting-content visibility — 3.9.0

Reviewed the six-scene newest survey/SPSS video against the template, including
actual decoded MP4 frames at 43.16s and 56.8s. The shown diagonal missing border/
text occurs during the supporting card's diagonal-mask entrance; its settled
frame is complete. It is not evidence that that particular table permanently
lost rows. The remedy removes masks from supporting text instead of guessing
more heights or suppressing the effect only in one generated scene.

## Reusable repairs

- Seven semantic surfaces: info blue, data teal, note amber, warning orange,
  danger rose, success green, quote violet; two neutral legacy surfaces remain.
  PaperCard inherits the supporting role or accepts an explicit tone. Page/hero
  backgrounds stay white. All nine fills have >7:1 contrast with the ink token.
  No random recoloring, image tinting or extra inline highlights is introduced.
- IdeaReveal defaults to readable whole-block text/card/table motion. All named
  entrances retain directional/scale/unfold/stagger motion without cutting text
  with diagonal, circle or wipe masks. Non-text PaperImage explicitly uses visual
  masking, and main hand sketches/page transitions retain their contracts.
- Supporting wrappers, cards and paragraphs do not flex-shrink. Stagger groups
  have a consistent 16px gap instead of touching adjacent card borders.
- DOM visibility extends from main figures to supporting card/text containers,
  native text ranges, clip ancestors and later opaque foregrounds. It rejects a
  clipped last line, clipped supporting table, retained completed mask, overlay,
  or a table/card relabeled as visual to bypass the rule. Future/pending entrances
  are excluded correctly. Dense content still requires reflow/splitting, not
  cropping, omitted rows, reduced font or subtitle overlap.
- Canonical/frontend/motion instructions now explain these defaults and semantic
  choices. Removed the old ambiguous instruction to keep the same background.
  Installed and load-templates copies are synchronized; other templates and the
  common transcription/render tools were not edited for this visual release.

## Existing templates studied (read-only)

- news/health-briefing-light/tokens.ts: quiet mint/blue/amber/coral semantic colors.
- news/business-ledger-light/tokens.ts: restrained data surfaces, rules and hierarchy.
- news/travel-postcard-light/TravelScene.tsx: whole grouped information and spacing.

Applied those principles through Paper Clean's own palette, 32px minimum data
text, existing safe areas and required opening. Did not copy their smaller font
sizes, unrelated typography, sepia palette or automatic emphasis behavior.

## Evidence

- 291 tests / 46 files pass; TypeScript passes. Includes all prior template/core
  isolation checks, new semantic/contrast and every-mode readability regressions.
- Seven live Edge browser geometry cases pass: natural wrapped text accepted;
  own last-line clipping, a secondary table clipped by its parent, completed
  residual mask, opaque overlay and visual-label misuse rejected; pending motion
  skipped. These are real DOM range/geometry checks, not mocked rectangles.
- All six final scenes plus four mid/near-end supporting entrances rendered as
  PNGs; final scenes and representative intermediate support frames inspected; full risk-frame audit evidence is in RELEASE-v3.9.0.json.
- 62 installed payload files match the package. Sources, script, original voice
  and output MP4 were not rewritten; only QA frames were rendered. No new TTS,
  image generation, pronunciation review or full replacement MP4 is claimed.

Machine evidence: RELEASE-v3.9.0.json. Internal frames/browser cases reside under
the video's .work/qa/style-audit and full audit under .work/qa/template-audit.
Geometry checks do not guarantee every arbitrary future bitmap/CSS composition
is flawless; agents must still apply the contract and inspect actual frames.
