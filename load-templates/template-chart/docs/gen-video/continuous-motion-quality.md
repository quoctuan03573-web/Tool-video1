# Optional continuous-canvas motion quality

This additive layer keeps the existing behavior engine, secondary director, renderer,
cache and export architecture. Enable only through motionQualityCapabilities.enabled
and workspace.motionQuality.enabled. Existing scene-based templates stay unchanged.

Use src/motion/continuous-quality.mjs for absolute-time scalar handoff, separate
sentence/subtitle/logical-scene/technical-clip/visual-event boundaries, title roles,
subtitle pause holds and semantic visual direction. compileHandoffTrack samples
both value and velocity at an interrupted event; punctuation never adds an event.
Shared Motion Engine re-exports the handoff compiler without adding preset IDs.

Author semantic phase cues with persistent IDs. Title roles are main, section,
concept, hypothesis, analysis and summary; implement masks, word/line choreography,
accent traces and outgoing context consolidation. A fade alone is insufficient.
Coordinate title -> primary focus -> optional secondary content via
coordinateSemanticMotion. Choose custom SVG/React or semantic support by meaning,
never by the numeric hypothesis label. Omit secondary boxes when primary focus is
sufficient. Reflow node boxes in absolute time and route connectors from live ports.

Keep the paper/background timebase global. Reserve a fixed subtitle region;
script words and verified word intervals remain authoritative. A short text hold
may bridge a pause but must not create word timestamps or keep a highlight active.
CapCut motion captions share frozen groups and use native editable text on a stable
plate in the visual layer; per-word yellow fill is currently React-only.

Acceptance requires seven consecutive real renderer frames around sampled
boundaries (-3..+3), actual DOM geometry, random/reverse seeking, cold/warm parity,
clip-local restoration, source fingerprints and injected negative tests. Use
scripts/motion-quality-qa.mjs; no plan/mock can establish renderer acceptance.
Fresh evidence is required by contract-verify for enabled templates. Record
subjective staging/readability review separately from technical continuity PASS.

Cache dependencies must bind layout/focus events, persistent checkpoints, actual
renderer imports, title/subtitle modules, fonts, QA rules and content. Custom roots
may conservatively invalidate multiple clips; never claim scoped reuse without
measuring it. Benchmark short changed samples and warm cache hits before repeating
an entire full-length render. Report unavailable token/GUI metrics honestly.

## Mandatory semantic title quality for new templates

Factory 1.5.1 adds titleQualityPolicy to every newly created template, independently of scene-based/continuous mode. Keep the template's own font, palette and motion. Use src/typography/SemanticTitleText.tsx, or consume layoutTitle with your actual font metrics and emit equivalent data-title-quality / data-title-layout / data-title-line / data-title-run-start metadata. A custom title renderer must preserve structured emphasis ranges/reasons and stable lines before masks animate. The shared component defaults to no color emphasis; provide an explicit target, role, reason and color when useful. Never select the first word solely by position.

Protected groups are detected from parentheses, scientific expressions and supplied titleProtectedGroups. If a title cannot fit within the readable font/line budget, fail explicitly and redesign the title region or supporting title; never overflow, truncate, strip content or force unreadably small text. Research uses Times New Roman, 44/48 px nominal and 38 px minimum, two semantic lines. Other templates retain their typography.

Before ordinary MP4 rendering scripts/video.mjs automatically runs scripts/title-quality-verify.mjs for enabled templates. This measures actual Chromium phase/title samples and writes .work/title-quality.json; errors block export. Contract verification also requires actual title metadata and applies title audits. No synthetic geometry can satisfy this requirement. Four explicit Factory gates cover typography, emphasis, motion stability and actual DOM evidence. Generic visualQaPass alone is insufficient. Motion stability needs consecutive-frame evidence beyond the preflight's static sampling. Existing templates remain opt-out unless deliberately migrated; Research is migrated.

Validate Vietnamese NFC/NFD, protected scientific terms, long English titles, approved intentional accents, reveal/handoff and actual encoded footage. Treat short-last-line warnings as review suggestions, not universal errors. Native title mapping must preserve frozen lines/style; hybrid titles must be verified in actual clips. Desktop CapCut stays PENDING_USER_VALIDATION until observed.
