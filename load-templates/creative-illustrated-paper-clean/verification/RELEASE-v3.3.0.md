# Release 3.3.0

106 tests passed; TypeScript passed. Installed/staging payloads match byte for byte.
Seven browser cases passed, including an actual anonymous supporting entrance
while its scene falsely claimed no secondary content. Intrinsic model/node
animation still works without requiring per-node secondary IDs.

Slide/rise/scale now reveal through an opaque progressive mask instead of showing
an entire card on its first frame. Start, quarter, middle and completed card
frames were inspected; clips release at completion to preserve shadows. Stagger
and backward seek tested. All saved video file hashes were checked unchanged.
No user video was rendered again and no review files were put beside user MP4s.

This closes anonymous IdeaReveal reporting, not arbitrary native DOM semantics.
Agents must still inventory supporting cards and inspect actual entrance frames.
The new runtime rejects legacy anonymous wrappers; old scene code needs proper
secondaryPlan/revealId/role wiring before rerender. Published MP4s do not change.
