# Template Chart 2.0 — AI Visual Storytelling

ID/lệnh giữ nguyên: /gen-video --template creative/template-chart --gemini Achird --audio=sfx.
Đầu ra mặc định là CapCut. Không cần API key hay model mới.

Đọc docs/templates/creative/template-chart.md và template-chart-visual-director.md.
AI agent hiện tại lập hình từ nghĩa, không chọn một scene từ danh mục cố định.
Hệ thống cung cấp primitives tự do, registry component local, dữ liệu nguồn,
font/design tokens, cue timeline và kiểm tra chất lượng. Script direct chỉ tạo
brief/audit cho agent, không phải một LLM độc lập tự hiểu kịch bản.

Narration/subtitle/visual tách riêng; không auto chép lời đọc thành paragraph.
Không tự chèn nhãn góc cũ; nguồn/synthetic vẫn ở metadata và public context.

Nguồn chính theo template-package.json. Sửa cả bản nguồn và bản cài, bump version,
chạy npm run sync-templates -- --package template-chart. src/ ngắn là wrapper.
Mọi nguồn/asset/log/cache của một video ở videos/<slug>.

Demo mặc định mới có 9 câu chuyện khác cấu trúc và một component SVG tự viết;
đây là fixtures kiểm thử, không phải giới hạn các loại scene được phép sáng tạo.
node scripts/template-chart.mjs <slug-moi> --demo
node scripts/template-chart-verify.mjs <slug-moi>
node scripts/template-chart-preview.mjs <slug-moi>

Plan cũ vẫn render được, dùng --legacy khi chuẩn bị lại plan v1. Không dùng chế
độ legacy làm đầu ra mặc định cho video mới. Các clip MP4 cũ không được viết lại
chỉ vì cài template mới; phải dựng lại video khi muốn đổi hình đã bake.
