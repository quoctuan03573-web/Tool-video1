# Gói tái sử dụng v3.0.0 — 2026-10-14

Mục tiêu: áp dụng mọi yêu cầu đã chốt cho video tương lai và mọi AI đọc workflow,
đóng gói source/tool đầy đủ, không phụ thuộc patch riêng của Phần 1/Phần 2.

Đã hợp nhất tài liệu canonical hiện hành; loại ví dụ spec cũ thiếu visualPlan.
Policy JSON gồm tay chính xác, phác hình theo ngữ cảnh, chữ rõ, nhãn không đè,
highlight có lý do/giới hạn, phụ đề từ script, bố cục/ảnh/font đa dạng, số liệu
có nguồn, màn hình phần mềm thật và ranh giới provider tạo ảnh.

Công cụ Node caption-align.mjs được đóng gói trong source private; mapping
manifest cài nó cùng template. Không phụ thuộc script thêm riêng của host.
CLI hợp lệ giữ raw và sinh chữ canonical; CLI lỗi giữ input và xuất diagnostic.
Đã kiểm tra cả hai bằng Node CLI từ đường đã cài.

Runtime: PaperTimeline đòi visualPlan mọi cảnh, đủ hình generated được chọn,
đối chiếu actual primary sketch/timing/direction với kế hoạch và tách hai tay.
Scope còn đối chiếu actual emphasis với emphasisPlan. Layout đòi approvedScript
và kiểm toàn bộ chữ/timestamp phụ đề khi bật subtitles.

Browser proof từ example trong package: thiếu main sketch, sai Cronbach's và
highlight ngoài kế hoạch đều bị chặn; trường hợp hợp lệ capture được. Các lỗi
console trong proof là các tình huống cố ý sai, không phải lỗi video hiện tại.
Demo.tsx đã viết lại theo API v3, 2 cảnh mô hình/kết quả minh họa; 4 snapshot
native thành công, đã xem trạng thái hoàn chỉnh của cả hai. Các demo primitive
cũ được ghi rõ không dùng làm blueprint tạo video.

TypeScript đạt. Full suite 79 test đạt; kiểm tra liên quan sau bổ sung guard
cho story/illustration đạt. Đã render/check 12 frame Phần 2 theo API v3;
caption reference đúng, 4 hình được phác, final state đủ và không chạm phụ đề.
20 payload files bản cài khớp byte với manifest của package; helper bản private
khớp helper workflow; repeat sync 3.0.0 không tạo registry/dependency trùng.
5 entrypoints (AGENTS, router, Claude, Cursor, Kiro) dẫn tới canonical doc đầy đủ.

Không có bảo đảm AI bỏ qua tài liệu vẫn tuân thủ. Semantic importance, honesty
of asset classification, statistical validity and pronunciation vẫn cần QA.
Guard không được gỡ để hoàn tất; sửa source/spec. Không thay mẫu khác/default
workflow. Chưa phát hành video mới trong lượt này; đây là cập nhật gói/template
và kiểm tra tương thích, các MP4 đã giao giữ nguyên.
