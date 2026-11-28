# Motion Workbench cho cảnh demo web

Từ thư mục Tool-video1, chạy `npm run workbench -- <slug>` và mở địa chỉ localhost được in ra. Giữ terminal khi chỉnh sửa. Dừng server bằng Ctrl+C sau khi lưu. Chạy lại cùng lệnh để mở bản đã lưu.

Trong lát cắt này, video cần có cảnh web demo vệt sáng và renderer export `ResultsWebDemo`, nhận `spec`, `captions` và `title`. Khi tạo một slug đã chọn renderer này, Coder có thể thêm `"workbench": {"version": 1, "adapter": "web-demo-spotlight"}` vào `video.json`. Giữ `spec.json` và `public/timeline.json` của video. Nếu renderer chưa hỗ trợ, tiếp tục dùng Studio hoặc quy trình dựng cũ.

Dùng thanh Playhead để xem từng khung hoặc nhấn **Phát** để xem cùng thuyết minh. Ở bảng **Vệt sáng**, chỉnh **Khung bắt đầu** hoặc **Độ tối**, xem trước rồi nhấn **Lưu chỉnh sửa**. Camera, phụ đề và voice là track chỉ đọc. Vệt sáng giữ độ dài thiết kế 30 frame.

Workbench ghi phiên bản, hash nguồn, revision và hai thuộc tính dưới `config/workbench.json` bằng ghi thay thế nguyên tử. Nếu spec hoặc timeline thay đổi sau khi chỉnh, bản cũ được báo không khớp; giữ bản đó để đối chiếu. Muốn trở về spec gốc, đóng giao diện và chuyển `config/workbench.json` sang thư mục `.work/` của slug. File `spec.json` chưa bị sửa khi lưu.

Xuất bằng `npm run render -- <slug>`. Preview và lệnh xuất nhận cùng renderer và dữ liệu đã lưu. Ảnh và MP3 đến từ thư mục public của slug. Server biên tập và website nguồn có thể đóng trước khi xuất.
