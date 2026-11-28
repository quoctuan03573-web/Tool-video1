# `/create-template` — Controlled Template Creation Workflow

Create a new, independent video template from a natural-language description, inherit all compatible Shared Core engines via Shared Template Contract `v1.0.0`, implement custom visual components, verify with Real Chromium `ACTUAL_DOM` QA + Scene Asset Cache + Editable CapCut Draft export, and track readiness cleanly via `.factory-state.json`.

---

## Progressive Context Loading (Read ONLY What You Need)

Do **NOT** load Phase 1–5E historical reports or every template's source code. Load only:
1. This file (`docs/SKILL-CREATE-TEMPLATE.md`)
2. `reports/synthetic-performance-phase5e/09_TEMPLATE_FACTORY_USER_GUIDE.md` (when checking spec fields)
3. `scripts/shared-template-contract.mjs` or `scripts/create-template.mjs` (only if inspecting schema/adapter signatures)

---

## User Input Format

Users may describe a template naturally in Vietnamese or English, for example:

```text
/create-template
Tên: modern-statistics
Phong cách: Minh họa nghiên cứu khoa học bằng biểu đồ động, vật thể và typography hiện đại.
Chuyển động: Liên tục, thay đổi theo nội dung lời đọc.
Màu sắc: Kem nhạt, xanh teal, vàng.
Yêu cầu: AI tự tạo SVG và minh họa, kế thừa shared engines, xuất CapCut chỉnh sửa được.
```

Never force the user to write Capability Manifest JSON or adapters manually. Ask follow-up questions ONLY if missing input affects feasibility, safety, or a major design conflict.

---

## Step-by-Step Execution Workflow

### Step 1: Natural Language → Spec + Dry-Run (Zero Writes)
Review `spec.localComponentCandidates` from the original request before designing a new effect.
Load only the chosen component with `node scripts/ai-context.mjs --component <id>`.
Record its ID, props and timing source in the authored spec and use its local export in Step 3.
See [local component discovery](gen-video/local-component-discovery.md). An empty shortlist leaves the existing design workflow available.

Convert the user request to a versioned Template Specification (`specVersion: "1.0.0"`), validate capabilities truthfully, check visual differentiation against existing templates, and run `--dry-run`:

```powershell
node scripts/create-template.mjs --from-text "<user-prompt>" --dry-run
```
- If `capabilityEvaluation.unsupported` is non-empty (e.g., `true-3d-webgl-engine`, `true-fluid-simulation`, `custom-webgl-shader`):
  - Report the exact missing capability, reason, and `suggestedFallback`.
  - Never pretend 2D parallax or SVG bezier flow is true 3D or WebGL.
- If `conflicts` is non-empty: stop and inform the user (idempotent — never silently overwrite an existing template).

### Step 2: Safe Factory Creation (Delegates to `scripts/template-factory.mjs`)
```powershell
node scripts/create-template.mjs --from-text "<user-prompt>" --create
```
- Creates capability manifest, adapter, starter visual files, docs, `.factory-state.json` (`lifecycleState: "SCAFFOLDED"`), and registers the template in `src/templates/registry.ts`.
- Automatic rollback restores clean state on registration failure.

### Step 3: AI Creative Visual Implementation (Mandatory — Do NOT Stop After Bootstrap!)
If the design calls for reusable web demos, store scene roles and the renderer
in the [web demo binding](gen-video/template-web-demo-binding.md).

Author an independent visual component under `src/templates/creative/<slug>/` with:
- Distinct visual identity (palette, background treatment, typography hierarchy, scene grammar, motion language, transitions)
- Custom SVG / React compositions and Motion Behavior Engine integration (`src/motion/behaviors.mjs`)
- Semantic `data-qa-id` and `data-qa-role` attributes on major foreground text/title/object elements so Real Chromium `ACTUAL_DOM` QA can measure actual bounding boxes, overflow, clipping, safe-area, and collisions.

### Step 4: New-Content Verification Video via `/gen-video` Pipeline
Create a real 30–60s narrated test video under `videos/<test-slug>/` on a NEW topic (not the bootstrap fixture):
1. Generate voiceover (TTS) + word-level STT alignment (`public/voice.mp3`, `public/timeline.json`).
2. Author at least 3 distinct scenes using the new template's visual grammar and Motion Behaviors.
3. Run Contract Verify with Real Chromium `ACTUAL_DOM`:
   ```powershell
   node scripts/contract-verify.mjs <test-slug> --qa-cache on --dom-mode actual
   ```
   Verify `checks.domLayoutAudit.evidenceSource === "ACTUAL_DOM"` and `checks.domLayoutAudit.actualDomVerified === true`.
4. Render with Scene Asset Cache & verify 1-scene-edit scoped invalidation + cache-off equivalence:
   ```powershell
   node scripts/capcut-render.mjs <test-slug> --cache on --qa-cache on --cross-stage-qa on
   ```
5. Export editable CapCut Draft & validate structure:
   ```powershell
   python -B scripts/capcut-draft.py <test-slug>
   node scripts/contract-verify.mjs <test-slug> --qa-cache on --dom-mode actual
   ```

### Step 5: Lifecycle Promotion (14 READY Gates)
Promote `.factory-state.json` using measured evidence:
```powershell
node scripts/create-template.mjs --promote <slug> --evidence <evidence.json>
```
- If all 14 technical gates pass and CapCut Desktop GUI has not yet been inspected by the user:
  - `technicalStatus: "TECHNICALLY_READY"`
  - `lifecycleState: "PENDING_USER_VALIDATION"`
  - `guiValidation: "PENDING_USER_VALIDATION"`
- Never mark `USER_ACCEPTED` or `READY` before all 14 gates pass and the user confirms CapCut Desktop playback.

---

## Recovery & Status Commands

- Check template status: `node scripts/create-template.mjs --status <slug>`
- Resume incomplete template (without deleting user-edited visuals): `node scripts/create-template.mjs --resume <slug>`


## Optional continuous motion quality (additive)

For new continuous-canvas templates the Factory adds motionQualityCapabilities.
Read gen-video/continuous-motion-quality.md before visual implementation. Use the
shared absolute-time handoff and semantic directors, implement a role-aware title
language and adaptive layout in the new template's own style. Do not copy the
Research Model renderer or force existing scene-based templates to migrate.
The enabled contract requires fresh seven-frame boundary evidence, negative tests,
seek/clip restoration, title/layout checks and an explicit visual-review record.
Factory readiness must remain blocked when that evidence is missing. Generic
visualQaPass alone is insufficient. Keep all synthetic test output under .test-work/.

## Mandatory semantic title quality for new templates

Factory 1.5.1 adds titleQualityPolicy to every newly created template, independently of scene-based/continuous mode. Keep the template's own font, palette and motion. Use src/typography/SemanticTitleText.tsx, or consume layoutTitle with your actual font metrics and emit equivalent data-title-quality / data-title-layout / data-title-line / data-title-run-start metadata. A custom title renderer must preserve structured emphasis ranges/reasons and stable lines before masks animate. The shared component defaults to no color emphasis; provide an explicit target, role, reason and color when useful. Never select the first word solely by position.

Protected groups are detected from parentheses, scientific expressions and supplied titleProtectedGroups. If a title cannot fit within the readable font/line budget, fail explicitly and redesign the title region or supporting title; never overflow, truncate, strip content or force unreadably small text. Research uses Times New Roman, 44/48 px nominal and 38 px minimum, two semantic lines. Other templates retain their typography.

Before ordinary MP4 rendering scripts/video.mjs automatically runs scripts/title-quality-verify.mjs for enabled templates. This measures actual Chromium phase/title samples and writes .work/title-quality.json; errors block export. Contract verification also requires actual title metadata and applies title audits. No synthetic geometry can satisfy this requirement. Four explicit Factory gates cover typography, emphasis, motion stability and actual DOM evidence. Generic visualQaPass alone is insufficient. Motion stability needs consecutive-frame evidence beyond the preflight's static sampling. Existing templates remain opt-out unless deliberately migrated; Research is migrated.

Validate Vietnamese NFC/NFD, protected scientific terms, long English titles, approved intentional accents, reveal/handoff and actual encoded footage. Treat short-last-line warnings as review suggestions, not universal errors. Native title mapping must preserve frozen lines/style; hybrid titles must be verified in actual clips. Desktop CapCut stays PENDING_USER_VALIDATION until observed.

## Optional Continuous Canvas Creative Motion

Read docs/gen-video/continuous-workspace.md only when this mode is selected. Orchestration is distinct from style. Existing projects retain scene-based behavior and transitions. The shared scalar/lifecycle engine supports stable object IDs and absolute updates; use template-specific SVG/data renderers, active primary construction/interactions, measured titles and native-caption safe regions. Keep source values/provenance. Common prepare, verify, capcut-render and capcut-draft entries route selected continuous workspaces to actual adapters. Factory scaffolds require authored custom renderers/caption adapters and verified readiness, not only a capability name.
