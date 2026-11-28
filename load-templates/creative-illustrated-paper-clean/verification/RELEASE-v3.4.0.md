# Release 3.4.0 — every video opens with a reference-style sketch image

Replaces optional opening-image logic from 3.3.x. Every default opening contains a script-specific clean-colored-sketch bitmap; central author portraits use modern-portrait-sketch. The packaged reference style is fine realistic contours, localized natural color and neutral white background. No global sepia/yellow wash, fixed house/car/laptop subjects or mandatory sci-fi.

Planner ignores legacy text/code sufficiency and low image-value flags when deciding whether the opening image exists. Matching supplied sketches can be reused; otherwise generate an actual image with an authorized available tool. Missing tool/image returns needsInput and stops before rendering, never a silent text/code/photo fallback. Only a real later user request permits an exception, quoted in userChoiceRequest/openingPlan.userOverride. Do not fabricate an override.

Runtime requires first-scene illustration metadata, approved opening style, per-video local bitmap assetPath and matching generatedArtwork style. DOM media must match assetPath by opening midpoint; style references/hand asset cannot substitute for the script-specific image. Agents must inspect actual pixels, visibility and final layout; metadata does not prove model fidelity. Hand motion remains separate from image style, with central portrait preference retained. Body drawing coverage, transitions, secondary content, captions and audio are retained.

Canonical instructions, package AGENTS/README, sketch guide, policy, planner cases and runtime are updated together. Existing MP4s are unchanged. Old source rerendered with the new runtime must migrate to the new opening contract; no automatic fake user override is provided. Isolated non-opening test fixtures use explicit request fixtures so they continue to test their intended invariants.

Validation: 153 tests across 33 files passed; TypeScript passed; 37 install-mapped files are byte-identical; 16 installed planning cases passed; repeat sync already synced. No actual Antigravity run, new image generation or existing video edit/render was performed in this update.
