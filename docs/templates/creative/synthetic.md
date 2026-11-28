> Phase 2B: start with docs/gen-video/compact-context.md. Load this full reference via design capability when needed; the progressive contract overrides eager full-read instructions below. No creative or QA rule is removed.

# Synthetic 2.0 — AI Creative Video Production System

## Cảnh mở đầu theo phong cách tranh giấy

Mọi video có lời đọc mở bằng tiêu đề ngắn căn giữa phía trên một hình minh họa chủ đạo. Hình xuất hiện trong giây đầu và dẫn vào chính tình huống hoặc câu hỏi đầu tiên của lời kể. Có thể vẽ người, vật, hiện tượng hoặc một nhóm vật thể. Dùng tranh tĩnh, SVG hoặc chuyển động như vẽ dần, mở, tách hay biến đổi theo lời đọc. Giữ bố cục thoáng và một điểm nhìn rõ như Illustrated Paper Clean. Tiêu đề, icon trang trí, bảng và biểu đồ đứng riêng không thay cho tranh mở đầu.

Storyboard ghi rõ chủ thể, hành động hoặc tình huống và cách hình dẫn vào ý tiếp theo. Dùng artwork local hoặc composition với asset minh họa; Synthetic cũng có thể dùng cảnh diễn bằng vật thể có objectKind/assetId. Kiểm tra khung mở đầu thực tế và đoạn chuyển vào nội dung. Cảnh sau mới triển khai bảng, biểu đồ hoặc tương tác theo thế mạnh của template.


- **Template ID:** `creative/synthetic` (cũng nhận diện qua tên `Synthetic`)
- **Behavior:** `creative`
- **Aspect Ratio:** `9:16` (`1080×1920`, `30 FPS`)
- **Default Output:** Editable CapCut draft (`videos/<slug>/draft_content.json` + `videos/CapCut Drafts/<slug>`) kèm clip Remotion 9:16 và (tùy chọn) `output/video.mp4` nối hoàn chỉnh.

## 1. Kiến trúc Nâng cấp Synthetic 2.0 (Intent-driven Production System)

**Synthetic 2.0** không phụ thuộc vào thư viện đồ vật cố định, mà vận hành theo quy trình **Kịch bản → Hiểu ý nghĩa → Tưởng tượng minh họa → Sinh tài nguyên mới → Dàn dựng card-free → Chuyển cảnh thật → Kiểm định MP4 & Tự sửa**:

- **Paper Design System (`#F6EFDF`)**: Nền giấy kem ấm chân thực (`R=246, G=239, B=223`), lưới kỹ thuật mờ, hạt giấy tất định và viền vignette ấm (`paper.tsx`), đồng bộ 1:1 với nền CapCut (`246, 239, 223`).
- **Dynamic Visual Asset Engine & Registry (`assetGenerator.mjs`, `assetRegistry.mjs`, `synthetic-assets.mjs`)**:
  - `searchSemanticAssets` phát hiện chính xác các thực thể chưa có trong 30 đồ vật nền (ví dụ: màng lọc RO, tấm pin mặt trời, bộ hòa lưới...) — tuyệt đối **không** thay bừa bằng `document` hay `laptop`.
  - Tạo mới SVG đa lớp có `data-part` & `data-motion` (`bob`, `pulse`, `spin`, `swing`, `level`) thông qua `buildSvgFromSpec` / `validateSvgAsset` và biên dịch an toàn thành AST (`src/generatedAssets.ts`), không dùng `dangerouslySetInnerHTML`.
  - Kiểm định an toàn component React tùy biến (`componentSafety.mjs`): chặn `fs`, `fetch`, `Date.now`, `Math.random`, `eval`, `require`, `dangerouslySetInnerHTML`.
- **Card-Free Object Interaction Engine (`InteractiveRig.tsx` + `FreeComposition.tsx` + `morphGeometry.ts`)**:
  - Đồ vật đứng tự nhiên trực tiếp trên nền giấy ấm (`presentation: "free"` mặc định); chỉ dựng card khi cần đóng khung (`framed: true`).
  - Hỗ trợ đầy đủ 21 hành động tương tác vật lý (`pick-up`, `drop`, `move-into` đi trọn quỹ đạo vào thùng chứa, `move-out`, `attach`, `detach`, `group`, `ungroup`, `split`, `merge`, `transform-into` với geometric path morphing thật, `open`, `close`, `expand`, `collapse`, `reveal-content`, `follow-path`, `connect-flow`, `reorder`, `filter`, `highlight`, `scan-detect`, `weigh-compare`).
- **Scene Transition Engine 2.0 (`TransitionEngine.tsx`)**:
  - Hỗ trợ 16 chuyển cảnh render đồng thời trên cả `outgoing` & `incoming`: `shared-element` (bay vật thể theo `semanticId`), `object-morph` (biến hình đường bao hình học thật), `object-to-chart`, `chart-to-object`, `table-to-kpi` (di chuyển thành phần với quỹ đạo dẫn), `camera-zoom`, `camera-pan`, `continuous-canvas`, `paper-slide`, `page-turn`, `page-roll`, `page-peel`, `mask-reveal`, `iris-reveal`, `directional-wipe`, `layered-dissolve`.
- **Visual QA 2.0 & Bounded Auto-Repair (`synthetic-verify.mjs`, `synthetic-frame-audit.py --mp4`, `synthetic-qa-report.mjs`, `synthetic-repair.mjs`)**:
  - Kiểm định 6 nhóm chỉ tiêu kỹ thuật thật (Layout, Motion, Transition, Visual Paper RGB, Narration Alignment, Asset Quality), trích xuất frame trực tiếp từ MP4 qua `ffmpeg`, và tự sửa tối đa 3 vòng mà tuyệt đối giữ nguyên số liệu/fact gốc.

## 2. Quy trình thực thi chuẩn với `/gen-video`

Khi người dùng chạy `/gen-video --template creative/synthetic ...` hoặc `/gen-video --template Synthetic ...`:

1. **Setup / Planner / Teller / TTS (`voice.mp3`) / Transcribe (`timeline.json`):** với video `creative/synthetic` có thuyết minh và xuất bản nháp CapCut, chạy STT qua wrapper hồ sơ chuẩn:
   ```bash
   node scripts/synthetic-transcribe.mjs <slug>
   ```
   *(Ghi nhận `status: "passed"` và `audioSha256` vào `public/timeline.caption-check.json` qua `transcription-core.mjs` theo `docs/gen-video/transcription-tools.md`.)*
2. **AI Creative Director 2.0:**
   ```bash
   node scripts/synthetic-direct.mjs <slug>
   ```
   Sinh `config/visual-director-brief.json` & `config/asset-needs.json`.
3. **Sinh tài nguyên mới (nếu `missingAssets` khác rỗng hoặc có thiết bị/đồ vật mới):**
   ```bash
   node scripts/synthetic-assets.mjs <slug> --create config/new-assets-spec.json
   ```
   *(Hoặc `--register-image` nếu dùng ảnh raster cục bộ hợp lệ; không gọi API tạo ảnh trả phí khi chưa có cấu hình.)*
4. **Lập kịch bản thị giác (`config/source-facts.json`, `config/chart-plan.json` với `schemaVersion: 2`) và kiểm định Storyboard:**
   ```bash
   node scripts/synthetic-direct.mjs <slug> --audit
   ```
5. **Chạy pipeline sản xuất thống nhất (Verify → Repair nếu cần → Render → MP4 Audit → QA Report 6 nhóm → CapCut Draft):**
   ```bash
   node scripts/synthetic-pipeline.mjs <slug>
   ```
   *(Thêm `--full-mp4` nếu cần xuất cả `videos/<slug>/output/video.mp4` hoàn chỉnh ngoài bản nháp CapCut.)*

## Typography and clear labels

Main and section headings use Times New Roman with metric-compatible serif fallbacks, including legacy handwritten title cues. Leave clearance between labels and graphics or connectors throughout motion. Rig labels try their original position and then alternate sides of their object. Layout QA rejects unresolved collisions. Recompose the scene when no placement fits.

## Optional Continuous Canvas Creative Motion

Read docs/gen-video/continuous-workspace.md only when this mode is selected. Orchestration is distinct from style. Existing projects retain scene-based behavior and transitions. The shared scalar/lifecycle engine supports stable object IDs and absolute updates; use template-specific SVG/data renderers, active primary construction/interactions, measured titles and native-caption safe regions. Keep source values/provenance. Common prepare, verify, capcut-render and capcut-draft entries route selected continuous workspaces to actual adapters. Factory scaffolds require authored custom renderers/caption adapters and verified readiness, not only a capability name.
