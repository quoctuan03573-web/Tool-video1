# Chụp trang web và phóng vào vùng kết quả

Tra theo yêu cầu tiếng Việt bằng `node scripts/ai-context.mjs --find-components "<yêu cầu>"`. Nếu cần ảnh và tọa độ, chọn khả năng chụp trước. Nếu đã có ảnh và layout tương thích, chọn camera và dùng lại dữ liệu đã lưu.

Trong slug, tạo `config/capture-<id>.json` với URL trang được phép sử dụng và CSS selector của trang ấy. `scope` là vùng ảnh; bỏ trường này để chụp cả trang trong giới hạn kích thước. Mỗi selector phải khớp đúng một phần tử có kích thước và nhìn thấy được. Ví dụ:

```json
{
  "url": "https://example.com/results",
  "viewport": {"width": 760, "height": 880},
  "deviceScaleFactor": 2,
  "scope": "#report-panel",
  "regions": {"sig-column": "#sig-column", "sig-cell": "#sig-cell"}
}
```

Chạy `node scripts/capture-web.mjs <slug> <id>`. Tool ghi cặp PNG và layout dưới `public/captures/<id>/`. Dùng ID mới khi cần chụp lại. `regions.<key>.page` tính từ góc trang; `viewport` tính từ góc màn hình tại `scroll` đã ghi; `capture` tính từ góc PNG nhưng ở đơn vị CSS pixel. Kích thước `image` là pixel vật lý. Khi PNG 2x, giữ CSS pixel trong camera; không nhân bounding box lên hai lần.

Template có thể lưu hợp đồng tên vùng semantic, selector trong cấu hình nguồn của từng slug và cue gắn với lời đọc. Spec tham chiếu `image.src`, kích thước `capture` và `regions.<key>.capture` lấy từ layout. Thay trang chỉ cần selector tương ứng và một lần chụp mới. Coder truyền các giá trị này vào `WebCaptureCamera` từ `src/motion/WebCaptureCamera.tsx`. Khung camera ở phía trên phụ đề. Overlay `RoundedOutlineTrace` là child đặt theo vùng ô đích, dùng chung phép biến đổi với ảnh; chuyển chữ hoặc caption ra ngoài lớp camera.

Thử trước, giữa, sau cue và một frame render độc lập. Với trang dài/rộng, chụp đúng panel có chữ cần trình bày để toàn bảng đủ đọc. Render chỉ dùng PNG đã lưu, không cần mở lại trang. Utility `record-demo.mjs` vẫn dùng cho clip thao tác/cuộn web. Với clip quay sẵn, dùng asset local theo template và tắt tiếng nguồn. Quay cửa sổ ứng dụng native là một công việc khác.

Fixture HTTP tại `127.0.0.1` cần `VIDEO_TEST_RUN=1` và `testLoopback: true` trong config. Trang công khai dùng chính sách URL HTTP(S) công khai của utility ghi web.
