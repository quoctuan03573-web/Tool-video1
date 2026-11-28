# Phụ đề Việt tô sáng theo lời đọc

`ContinuousCaptions` trong `src/motion/ContinuousCaptions.tsx` nhận các cue đã căn, dòng chữ đã bọc và thời gian theo giây. Giữ chính tả, thứ tự từ và timestamp nguồn. Mỗi từ sáng trong khoảng `start <= time < end`; hai khoảng trùng nhau có thể cùng sáng. Dùng font và màu của template, ưu tiên kiểm trên nền thật.

Với khung 1080×1920, giữ vùng phụ đề riêng và bố trí vật thể phía trên. Research Model Intro Flow có renderer phụ đề riêng theo hợp đồng của mẫu đó. Chỉ dùng component này khi hợp đồng của template cho phép.
