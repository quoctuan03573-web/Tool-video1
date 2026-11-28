# Kiểm tra v2.2.0 — đường bút theo nội dung

Ngày: 2026-10-13. Windows, React 18, Remotion 4.0.451.

- 15 giá trị direction: 14 preset (gồm ngang/chéo cũ) và custom.
- Quét bốn hướng, từng hàng/cột, cột từ dưới lên, cong/cung/zigzag, so sánh
  hai thứ tự. Region stroke clip riêng để không lộ phần kế bên.
- Custom theo hình học thật: từng cột có chiều cao riêng, bám điểm của biểu đồ
  đường, mở hai vùng biến rồi nối liên kết. Không tự dò contour ảnh bất kỳ.
- Tay/mask dùng cùng tiến độ; nhấc bút giữa nét không mở hình trên đường đi.
- Giữ tay PNG đúng ảnh người dùng. Các phần đã hiện giữ opacity 1; không blur
  hay dim. Phụ đề/chú thích phụ ngoài wrapper giữ trình bày thông thường.
- Custom giữ mask hoàn chỉnh để tránh lộ nội dung ngoài đường nét ở cuối.
  Preset bỏ mask khi xong; tay rời khung trong 12 frame.
- TypeScript đạt. 19 test đạt: hình học, tiến độ không lùi, hướng/thứ tự,
  nhấc bút, custom không hợp lệ, primary-only, đọc rõ và tay đúng nguồn.
- Integration: cài mới, sync lặp, preview nâng cấp, backup, nâng cấp v1/v2,
  sync sau nâng cấp đạt. Chạy fixture tạm, không cài vào registry dự án chính.
- Đã xem contact sheet gồm trạng thái giữa và hoàn tất của cả 14 cảnh.
  Bảng đầy đủ, đường/marker đầy đủ, hai biến/liên kết đầy đủ; chú thích rõ,
  tay không chạm vào tiêu đề hoặc chú thích. Không tràn vùng an toàn.
- Render: sketch-variety-v2.2.0.mp4, 2100 frame / 30fps / 70 giây nội dung,
  H264 540×960, khoảng 3.8 MB. Container 70.058667 giây do padding AAC.
  Demo không có lời đọc/nhạc (track AAC im lặng do renderer).

AI chọn theo lời dẫn/ý nghĩa và tọa độ layout. Validator kiểm tra khai báo và
đường hợp lệ, không tự xác minh tầm quan trọng, kết luận thống kê hoặc độ phủ
pixel. Custom phải có đủ nét cho hình chính; labels/axes đặt ngoài wrapper
hoặc có region stroke riêng. Số liệu demo chỉ minh họa hiệu ứng.

Gói cập nhật tại thư mục giao ban đầu; chưa tự cài/nâng cấp dự án chính.
