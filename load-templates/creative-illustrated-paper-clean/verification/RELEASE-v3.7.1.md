# Illustrated Paper Clean 3.7.1

The latest UTAUT MP4 and its source/spec were inspected. Eight of ten secondary
entrances use rise; two opening entrances use fade. All eight body entrances
are therefore in one family. The previous whole-video two-family minimum
accepted this distribution and did not provide sufficient visible variety.

Current mandatory policy checks whole-video AND body-only independently:
3–5 animated blocks require two families; six or more require three. From
five animated blocks a family may cover at most 60% (no rounding up). Four
consecutive entrances from one family are blocked, including across scenes.
Alias directions and instant labels cannot dilute the checks. The preflight
audit-secondary.mjs and runtime use the same browser-safe policy module.
Runtime continues checking actual registered IDs/roles/modes/timing against
the plan. No automatic random effect substitution was added.

Canonical docs, motion catalog, package AGENTS/README and policy describe the
required CLI, role-based choices and the concrete rejected UTAUT distribution.
No other template or common runner was changed.

Validation: 166 tests across 37 files pass; TypeScript passes. The real UTAUT
entry was bundled and rejected in browser rendering by the new diversity guard.
A separate isolated fixture with balanced supporting families, OpeningHero,
main hand SketchReveal and six supporting modes rendered ten stills; repeated
frame hashes match after backward seek. Partial and final frames were inspected.
The existing video's source/spec/voice/MP4 hashes are unchanged. Unrelated
private runtime files match the upgrade backup except the intended choreography,
policy/catalog update and restored caption aligner (see JSON). The installed
aligner had regressed to an older implementation lacking the numeric-sign checks;
upgrade restored the unchanged approved 3.7.0 packaged aligner. No existing captions,
script or audio was regenerated. Package payload and
installed files are identical; repeating sync reports already synced.

All video-specific QA lives in that video's .work/qa/secondary-audit. No existing
MP4 was regenerated and no TTS/audio was created. Antigravity itself was not run;
the deterministic runtime rejection was tested instead. Other custom CSS and
semantic choices still require visual/source review. Historical verification
artifacts are not current generation instructions.
