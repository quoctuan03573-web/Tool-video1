# Release 3.2.0

Installed and packaged payloads match byte for byte. 96 tests passed; TypeScript passed.
Five browser runtime cases passed: valid multi-family transitions/secondary entrances,
blocked all-book boundaries, missing secondary, wrong secondary mode, wrong actual
transition. Mid-stagger and final list frames visually inspected; backward seek checked.
All saved video file hashes were checked unchanged. No user video was recreated and no
review clips/images were left alongside deliverables.

New API: every brief declares secondaryPlan (or a genuine empty-list omission reason);
IdeaReveal revealId/role/mode/timing must match actual supporting blocks. Old source may
need schema changes to rerender; existing MP4s remain untouched. Primary sketch, caption,
voice-profile and readability policies remain active. Metadata checks cannot understand
all arbitrary JSX semantics; visual/audio QA is still required. No new TTS audio generated.
Fresh install integration runner was not rerun; installed/staging parity and idempotent
sync were verified.
