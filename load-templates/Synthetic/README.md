# Synthetic 2.0 — AI Creative Video Production System

Hệ thống sản xuất video giải thích kiến thức bằng AI hoàn chỉnh tại `load-templates/Synthetic`, tích hợp trực tiếp vào `/gen-video` (`creative/synthetic` và alias `Synthetic`).

## Thành phần hệ thống
1. **Paper Design System (`#F6EFDF`) & Illustration Tokens**: Nền giấy kem ấm chân thực, lưới mờ, hạt giấy, vignette, bảng màu mực & pastel hài hòa đồng nhất cả Remotion lẫn CapCut.
2. **AI Creative Director 2.0 (`storyboardPlanner.mjs`, `director.mjs`, `synthetic-direct.mjs`)**: Phân tích ý định kịch bản, đề xuất visual concept, phát hiện asset thiếu và kiểm soát chuyển động giả (`FAKE_MOTION_LOOP`).
3. **Dynamic Visual Asset Engine (`assetGenerator.mjs`, `assetRegistry.mjs`, `semanticAssets.mjs`, `componentSafety.mjs`, `synthetic-assets.mjs`)**: Tạo SVG động đa lớp an toàn, tìm kiếm theo ngữ nghĩa, đăng ký metadata chống trùng (SHA-256) và sandbox React component.
4. **Card-Free Interaction & Composition Engine (`InteractiveRig.tsx`, `FreeComposition.tsx`, `morphGeometry.ts`)**: 21 hành động tương tác vật thể, `move-into` trọn quỹ đạo và geometric SVG path morphing thật.
5. **Advanced Data Motion (`Charts.tsx`, `Diagrams.tsx`)**: Biểu đồ `axesAt`/`zoomFocus`, bảng lọc dòng & cột (`tableSteps` + `columnSteps`), số đếm/cuộn bảo toàn độ chính xác nguồn.
6. **Scene Transition Engine 2.0 (`TransitionEngine.tsx`)**: 16 kiểu chuyển cảnh render đồng thời 2 lớp ở composition & MP4, gồm `shared-element` flight, `object-morph` đường bao thật, `object-to-chart`/`table-to-kpi` migration và chuyển cảnh giấy.
7. **Visual QA 2.0 & Bounded Auto-Repair (`synthetic-verify.mjs`, `synthetic-frame-audit.py --mp4`, `synthetic-qa-report.mjs`, `synthetic-repair.mjs`, `synthetic-pipeline.mjs`)**: Kiểm định DOM + PNG + H.264 MP4 qua `ffmpeg`, báo cáo 6 nhóm chất lượng và tự sửa tối đa 3 lần (không sửa số liệu).

## Cài đặt / Đồng bộ & Sử dụng
```bash
node scripts/sync-templates.mjs --package Synthetic --skip-install
```
Lệnh `/gen-video`:
```text
/gen-video --template creative/synthetic --gemini Achird --audio=sfx <Kịch bản của bạn>
```
*(Hoặc `--template Synthetic`)*
