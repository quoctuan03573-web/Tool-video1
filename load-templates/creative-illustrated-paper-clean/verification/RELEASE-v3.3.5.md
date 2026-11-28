# Release 3.3.5 — optional opening artwork and drawing

- OpeningPlan required in first scene; image source and hand motion are separate decisions.
- none prohibits a declared main picture/code board; ordinary opening permits title writing.
- Body coverage excludes the first scene from numerator and denominator. Opening drawing cannot replace body drawings.
- Opening sketch requires its own reason; later scenes cannot masquerade as opening.
- Removed conflicting instruction to prefer drawing the opening image. Code artwork is also optional; no decorative fake software screenshots.
- Same-script reruns retain suitable approved choices rather than add drawings for variety.

Validation: 126 tests in 29 files passed; TypeScript passed; nine browser render cases passed, including plain opening and rejection of an unexpected actual drawing. Inspected the plain-opening fixture at frame 138. Package fresh-install/upgrade/backup integration passed; repeat project sync made no changes. All install-mapped files match the installed payload. Existing video files hashed unchanged (see JSON report).

The first broad test run exposed old installed test fixtures missing openingPlan; those fixtures were updated, then the full suite passed. Integration runs are kept separate from the final test suite to avoid collecting disposable package copies.

No Antigravity session or external AI comprehension evaluation was run. No TTS/image-generation API was called and no existing video was rewritten. Guards cannot infer the meaning of arbitrary artwork/JSX: Planner/Coder must follow the canonical document and inspect the opening. Existing scene sources need the new openingPlan when regenerated or rerendered; exported MP4 files remain unchanged.
