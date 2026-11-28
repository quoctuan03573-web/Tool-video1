# Vẽ viền bo góc theo lời đọc

Dùng `RoundedOutlineTrace` từ `src/motion/shotcraft/VisualAnnotations.tsx`. Truyền bề rộng và bề cao của vùng local, màu và độ dày nét. Đặt component lên trên một thẻ `position:relative` có khoảng trống ở các cạnh. Đường đi theo cung bo góc và đầu nét bám đúng đường.

`startFrame` là cue, `drawFrames` là số frame dương để khép viền. Trước cue không có viền, trong cue viền chạy, sau cue giữ viền và bỏ đầu nét. Đặt `width` và `height` lớn hơn bốn lần `strokeWidth`. Dùng màu của template và để caption, nhãn, kết nối mô hình ở ngoài phần overlay.
