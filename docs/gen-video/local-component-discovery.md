# Tìm component local theo nhu cầu hình ảnh

Trước khi lên ý tưởng chuyển động, dùng yêu cầu hình ảnh bằng tiếng Việt để tra:

```powershell
node scripts/ai-context.mjs --find-components "Cho số liệu hiện dần trên cùng một nền khi lời đọc tới"
node scripts/ai-context.mjs --component synthetic-number-visual
```

Lệnh đầu dùng khung 9:16 mặc định, có thể chọn `--aspect`. Kết quả là danh sách ngắn kèm cụm từ khớp. Đọc hướng dẫn chi tiết của mục được chọn bằng lệnh thứ hai. Nếu kết quả trống hoặc phong cách, thời điểm hay bố cục không phù hợp, tiếp tục đường sáng tạo của template.

Mục có `kind: "tool"` thực hiện bước chuẩn bị dữ liệu. Dùng `command` trong chi tiết mục và đưa đường dẫn đầu ra vào Spec. Với ảnh giao diện và vùng đích, xem [chụp web và camera](web-capture-camera.md). Với chuyển động theo đường dẫn, mô hình 3D, cảnh HTML hoặc công thức, xem [cách dựng cảnh và đưa vào timeline](scene-toolchain.md).

Ghi ID và props đã chọn trong spec hoặc plan, cùng nguồn cue. Coder import đúng export local và truyền props từ spec. Kiểm tra khung trước, trong và sau cue. Không lấy nội dung demo thay cho dữ kiện thật.

## Hiện số liệu theo cue

`NumberVisual` của Synthetic nhận `visual`, `time`, `width` và `height`. Ví dụ `visual`:

```json
{
  "id": "sample-size",
  "type": "number",
  "at": 0,
  "items": [
    {"id": "sample-count", "label": "Số mẫu", "value": 50, "unit": " mẫu", "at": 1.2, "duration": 0.6, "numberMotion": "count"}
  ]
}
```

`at` và `duration` ở ví dụ là tham số minh họa. Với video thật, đặt chúng theo cụm từ đã căn từ timeline. Dùng `useCurrentFrame()/fps` nếu cue theo giây toàn video. Giữ đơn vị và độ chính xác của giá trị đích. Component ẩn mục trước cue, nội suy trong khoảng xuất hiện rồi giữ giá trị đích. Có thể đặt vùng 900×290 trong khung 1080×1920 phía trên phụ đề. Với nhiều hàng hoặc nhãn dài, dành đủ chiều cao và kiểm khung ở kích thước thật. Component không tạo âm thanh.
