# Quét vùng sáng trên bảng giao diện

Dùng `SweepingSpotlight` từ `src/motion/shotcraft/VisualAnnotations.tsx`. Bọc vùng giao diện trong một panel `position:relative; overflow:hidden`, sau đó vẽ lớp sáng ở cuối panel. Chữ, biểu đồ, logo và màu gốc do template giữ. Dùng asset của dự án hoặc giao diện tự dựng.

`from` và `to` là tâm và hai bán kính của ellipse trong pixel, tính từ góc panel. Chọn ellipse bao được nội dung quan trọng. Dùng `startFrame`, `sweepFrames`, `holdFrames`, `releaseFrames` để đi từ điểm đầu đến điểm cuối, giữ rồi trả bảng về độ sáng ban đầu. Các thời lượng chuyển động là số frame dương. Nếu cue bám timeline toàn video, truyền frame tuyệt đối kể cả khi ở trong Sequence. Giữ lớp này ngoài vùng phụ đề. Không đẩy mạnh độ tối đến mức mất thông tin nền cần đọc.
