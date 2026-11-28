# Illustrated Paper Clean 3.7.0

Additive reusable-template update. The installed copy and package contain the
same current canonical instructions, mandatory motion catalog and runtime.

- 160 tests / 36 test files pass; TypeScript passes.
- Eight new transitions: page-up/down, roll-up/down, peel-top-right/bottom-left,
  wipe-up/down. Existing horizontal turns retain their original timing.
- Six new supporting entrances: reveal-center, reveal-diagonal, iris-reveal,
  pop-up, unfold-down/right. Actual registered IDs, roles, modes and timings
  must match secondaryPlan. Direction aliases do not satisfy family diversity.
- Paper turns + rolls + peels share the existing capped budget; no three
  consecutive paper effects. Context relations and two-family checks remain.
- Highlight stays disabled by default, at most one justified phrase <=8 words
  per scene, matching emphasisPlan. Manual styling still needs visual/source
  review; runtime cannot infer the meaning of arbitrary CSS.
- Captions retain approved-script spelling. Added critical sign/comparison/
  percentage/value checks, including symbols split into separate STT tokens.
  Correct captions do not verify pronunciation. The report explicitly says
  pronunciationVerified=false; listen to terms, names, numbers and corrections.
- Rendered 47 stills across nine transition variants using a two-scene fixture
  with the real opening layout, native main SketchReveal and six secondary modes.
  Inspected opening, both flip/roll/peel directions, partial and final supporting
  entrances and the hand. Backward seek produced identical screenshot hashes.
- Live scene guards remain required. Frozen outgoing page copies are visual
  replays and are not remeasured as if their transformed geometry were standing
  still. This avoids false opening-layout failures during a page flip.
- Protected layout/title/hand/voice/transition-audio/caption-fidelity/SketchContract
  files match the pre-update backup byte for byte (hashes in the JSON report).
  No existing video source or MP4 was edited, and no voice/music was generated.

QA fixture and renders remain under the existing video's .work/qa/motion-expansion;
they are not instructions or required assets for future generations. Current
generation rules are in canonical docs and motion-catalog.md, not this report.
Antigravity itself was not executed. Real pronunciation was not listened to in
this template-only task. CapCut sources in the catalog informed effect grouping;
the implementation is original lightweight Remotion code, not a CapCut engine.
