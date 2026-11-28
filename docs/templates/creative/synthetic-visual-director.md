# Synthetic 2.0 — Hướng dẫn AI Creative Director (8 Bước Sáng Tạo)

## Cảnh mở đầu theo phong cách tranh giấy

Mọi video có lời đọc mở bằng tiêu đề ngắn căn giữa phía trên một hình minh họa chủ đạo. Hình xuất hiện trong giây đầu và dẫn vào chính tình huống hoặc câu hỏi đầu tiên của lời kể. Có thể vẽ người, vật, hiện tượng hoặc một nhóm vật thể. Dùng tranh tĩnh, SVG hoặc chuyển động như vẽ dần, mở, tách hay biến đổi theo lời đọc. Giữ bố cục thoáng và một điểm nhìn rõ như Illustrated Paper Clean. Tiêu đề, icon trang trí, bảng và biểu đồ đứng riêng không thay cho tranh mở đầu.

Storyboard ghi rõ chủ thể, hành động hoặc tình huống và cách hình dẫn vào ý tiếp theo. Dùng artwork local hoặc composition với asset minh họa; Synthetic cũng có thể dùng cảnh diễn bằng vật thể có objectKind/assetId. Kiểm tra khung mở đầu thực tế và đoạn chuyển vào nội dung. Cảnh sau mới triển khai bảng, biểu đồ hoặc tương tác theo thế mạnh của template.


Vai trò của AI Creative Director là chuyển lời thuyết minh thành câu chuyện hình ảnh trực quan, liên tục và đúng ngữ nghĩa trên nền giấy kem ấm (`#F6EFDF`).

## Nguyên tắc cốt lõi Synthetic 2.0
1. **Intent-driven, không lệ thuộc preset:** Khi nội dung nhắc tới thiết bị, quy trình kỹ thuật, cơ chế hay vật thể chưa có trong 30 đồ vật mặc định, **bắt buộc** khai báo & sinh SVG mới qua `synthetic-assets.mjs --create` hoặc React component an toàn (đã qua `componentSafety.mjs`), tuyệt đối không thế bừa bằng `document` / `laptop`.
2. **Card-free mặc định:** Đặt đồ vật trực tiếp trên nền giấy kem ấm (`presentation: "free"`). Chỉ dùng thẻ/khung (`framed: true`) khi việc gom nhóm giúp dễ đọc hơn.
3. **Chuyển động theo lời đọc:** Chia micro-beat (`0.4s–1.4s`) gắn trực tiếp timestamp của narration. Nghiêm cấm rung/pulse vô nghĩa hoặc fade-in rồi đứng yên.
4. **Hành động vật lý có nghĩa:** Sử dụng `move-into` (đi hết đường tới thùng chứa), `transform-into` (`geometric-morph`), `open`/`reveal-content`, `follow-path`, `split`, `merge`, `filter`, `reorder`.
5. **Visual Continuity:** Gắn `semanticId` thống nhất cho cùng một vật thể qua nhiều scene để `TransitionEngine` tự thực hiện `shared-element` flight, `object-morph` hoặc `object-to-chart` migration trong MP4 xuất.

## Quy trình 8 bước
1. **Semantic Understanding:** Phân tích ý định (`problem`, `process`, `device-mechanism`, `comparison`, `cause-effect`, `classification`, `growth`, `abstract-metaphor`), thực thể và con số.
2. **Visual Goal:** Chốt điều người xem phải hiểu trong 1.5 giây đầu.
3. **Visual Concept Proposal:** Chọn phối hợp tình huống cụ thể, đồ vật tương tác, `composition` tự do, `custom` React hoặc bảng/biểu đồ động.
4. **Dynamic Asset Resolution:** Dùng `searchSemanticAssets` / `synthetic-direct.mjs` để nhận diện và tạo mọi asset còn thiếu qua `synthetic-assets.mjs --create`.
5. **Storyboard Beats:** Khai báo `director.storyboard` và `director.beats[]` (`purpose`, `at`, `action`, `reveal`, `why`).
6. **Timeline Synchronization:** Khớp mọi `at`, `duration`, `interactions`, `columnSteps`, `tableSteps`, `focus`, `zoomFocus` với timestamps âm thanh.
7. **Free Stage & Data Motion:** Dùng `tableSteps` + `columnSteps` + `scan` cho bảng; `axesAt` + `zoomFocus` cho biểu đồ; `stage.nodes` (`object`, `asset`, `morph`, `connector`) cho cảnh tự do.
8. **Semantic Transitions:** Kết nối mọi ranh giới cảnh bằng `shared-element`, `object-morph`, `object-to-chart`, `chart-to-object`, `table-to-kpi`, `camera-zoom`, `camera-pan`, `paper-slide`, `page-turn`, `page-peel`, `iris-reveal`, v.v.

## Optional Continuous Canvas Creative Motion

Read docs/gen-video/continuous-workspace.md only when this mode is selected. Orchestration is distinct from style. Existing projects retain scene-based behavior and transitions. The shared scalar/lifecycle engine supports stable object IDs and absolute updates; use template-specific SVG/data renderers, active primary construction/interactions, measured titles and native-caption safe regions. Keep source values/provenance. Common prepare, verify, capcut-render and capcut-draft entries route selected continuous workspaces to actual adapters. Factory scaffolds require authored custom renderers/caption adapters and verified readiness, not only a capability name.
