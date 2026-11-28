# Research Model Intro Flow (SPSS & SmartPLS) (`creative/research-model-intro-flow`)

- **Contract Version:** `1.0.0` · Template `1.1.1`
- **Capability Manifest:** `config/template-capabilities/research-model-intro-flow.json`
- **Output:** Default MP4; editable CapCut on explicit request (`1080x1920`, `30 fps`)

## Creative Guidance
Premium Academic Motion Graphics, giấy nghiên cứu vàng ngà ấm (#F5F0DF), minh họa mô hình nghiên cứu động xây dựng tuần tự từng biến và từng đường giả thuyết H1/H2/H3 theo lời đọc, sau đó chuyển mượt sang bảng phân tích SPSS hoặc mô hình đường dẫn SmartPLS/PLS-SEM.. Visual-first object storytelling with concise headlin

- Keep bottom subtitle safe band (`y: 1520–1780`) unobstructed.
- Custom SVG and React components are first-class citizens; use Shared Motion Behaviors (`filter-reflow`, `compare-transform`, `group-classify`, `reveal-connect`, `object-to-data`, `focus-explain`) when they fit the story.

## Continuous motion quality — future generations

Read docs/gen-video/continuous-motion-quality.md. New Continuous Canvas workspaces
set motionQuality: {enabled:true,version:"1.0.0"}. The existing scene-based path is
preserved. Reuse ContinuousTitle, ContinuousSummary and fixed-region Academic
Karaoke; supply titleKind and semantic focusNodeIds/focusEdgeId in phase cues.
Keep persistent node/edge IDs; supply absolute-time layoutEvents with measured
node targets and start/end, and focusCues with a controlled handoff window.
Never restart local object time at a sentence/subtitle boundary. Keep technical
clipStartSec absolute, with quantized integer frame cuts.

Choose support from narration meaning (or custom SVG/React), never a fixed H1-H5
preset order. Use coordinateSemanticMotion for primary/support scheduling and
necessity. A meaningful relationship focus may omit the secondary illustration
and summary strip. Preserve all variables, signs and theoretical/empirical state.
Do not add coefficients, p values, R² or analysis findings absent from the script.

Use adaptive live node boxes: enlarge the active construct/relation, retain earlier
constructs as readable context, and return to a complete model for the summary.
Live cubic connectors follow current node ports throughout reflow. Reserved
subtitle area y1520-1780 must not move with changing text.

Before render/export run TypeScript, source-bound real boundary/negative QA,
contract-verify --dom-mode actual and visual review covering all semantic phases.
For CapCut, use a new slug, four or other minimal meaningful technical clips,
showSubtitles:false (stable empty plate remains), and motionQuality.enabled plus
nativeCaptionTrack containing the same verified karaoke groups and audio hash.
Never claim CapCut Desktop acceptance without actual GUI inspection.

## Mandatory semantic title quality for new templates

Factory 1.5.1 adds titleQualityPolicy to every newly created template, independently of scene-based/continuous mode. Keep the template's own font, palette and motion. Use src/typography/SemanticTitleText.tsx, or consume layoutTitle with your actual font metrics and emit equivalent data-title-quality / data-title-layout / data-title-line / data-title-run-start metadata. A custom title renderer must preserve structured emphasis ranges/reasons and stable lines before masks animate. The shared component defaults to no color emphasis; provide an explicit target, role, reason and color when useful. Never select the first word solely by position.

Protected groups are detected from parentheses, scientific expressions and supplied titleProtectedGroups. If a title cannot fit within the readable font/line budget, fail explicitly and redesign the title region or supporting title; never overflow, truncate, strip content or force unreadably small text. Research uses Times New Roman, 44/48 px nominal and 38 px minimum, two semantic lines. Other templates retain their typography.

Before ordinary MP4 rendering scripts/video.mjs automatically runs scripts/title-quality-verify.mjs for enabled templates. This measures actual Chromium phase/title samples and writes .work/title-quality.json; errors block export. Contract verification also requires actual title metadata and applies title audits. No synthetic geometry can satisfy this requirement. Four explicit Factory gates cover typography, emphasis, motion stability and actual DOM evidence. Generic visualQaPass alone is insufficient. Motion stability needs consecutive-frame evidence beyond the preflight's static sampling. Existing templates remain opt-out unless deliberately migrated; Research is migrated.

Validate Vietnamese NFC/NFD, protected scientific terms, long English titles, approved intentional accents, reveal/handoff and actual encoded footage. Treat short-last-line warnings as review suggestions, not universal errors. Native title mapping must preserve frozen lines/style; hybrid titles must be verified in actual clips. Desktop CapCut stays PENDING_USER_VALIDATION until observed.
