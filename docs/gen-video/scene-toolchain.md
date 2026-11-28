# Cảnh GSAP, Three.js, HyperFrames, Manim và Blender MCP

Dùng resolver hiện có trước khi chọn cách dựng. Nếu chỉ cần camera 2D, biểu đồ hoặc hiệu ứng local đã có, tiếp tục dùng capability tương ứng. Template lưu kiểu cảnh, capability, props ngữ nghĩa và quy tắc đặt cue. Nguồn, dữ liệu, mốc frame và MP4 trung gian thuộc slug. Coder dùng cue đã căn lời đọc để đặt Sequence và giữ phụ đề ngoài khung hình minh họa.

- **GSAP.** Import `GsapPathMotion` từ `src/motion/toolchain/GsapPathMotion.tsx`. Đặt trong Sequence theo cue. Component tính tiến độ từ frame hiện tại và seek timeline GSAP đã pause.
- **Three.js.** Import `ThreeModelRotation` từ `src/motion/toolchain/ThreeModelRotation.tsx`. Component dùng hình học, camera và phép chiếu 3D của Three.js. Đầu ra là SVG với hình hộp lồi và tô mặt phẳng.
- **HyperFrames.** Đặt HTML cùng các dependency cục bộ tại `src/external/hyperframes/index.html`. Dùng timeline pause, khai báo duration và kích thước. File được check bằng CLI trước khi kết xuất.
- **Manim.** Đặt mã `VideoScene` tại `src/external/manim/scene.py`. Adapter dùng Cairo ở kích thước 900×720 và 30 fps. Có thể dùng Manim Text và hình học để dựng công thức mà không cần cài TeX.
- **Blender MCP.** Đặt mã dựng cảnh Python do workflow tạo tại `src/external/blender/scene.py`. Cấu hình camera, timeline từ frame 1 và fps 30. Adapter mở một phiên Blender riêng để gọi MCP và lưu .blend, sau đó chạy Blender background để render scene đã lưu. Chạy từ phiên Windows có desktop và GPU hỗ trợ Blender. Chỉ chạy nguồn cảnh cục bộ đáng tin cậy.

```powershell
node scripts/toolchain-scene.mjs <slug> hyperframes
node scripts/toolchain-scene.mjs <slug> manim
node scripts/toolchain-scene.mjs <slug> blender
```

Chạy riêng lệnh được chọn. Mỗi asset qua FFmpeg và ffprobe trước khi đưa vào `public/toolchain/<engine>.mp4`. Đưa asset vào `OffthreadVideo` với `muted`, thông qua `staticFile` và Sequence phù hợp độ dài clip. Giữ asset trong slug để render lại MP4 khi các công cụ dựng cảnh đã đóng. Lệnh xuất cuối là `npm run render -- <slug>`. Audio mặc định lấy từ MP3 thuyết minh chính.

## Cài lại runtime trên Windows

```powershell
npm ci
npm install --prefix .toolchain/hyperframes --save-exact hyperframes@0.8.149
python -m venv .toolchain/manim
& .toolchain/manim/Scripts/python.exe -m pip install manim==0.19.0
python -m venv .toolchain/blender-mcp
& .toolchain/blender-mcp/Scripts/python.exe -m pip install mcp-for-blender==2.3.3
```

Dùng Blender 4.5.17 bản ZIP từ trang phát hành Blender và xác minh SHA-256 do Blender công bố. Giải nén dưới `.toolchain/blender/blender-4.5.17-windows-x64` hoặc đặt biến môi trường `TOOL_VIDEO_BLENDER_EXE` trỏ tới executable tương thích. Kiểm tra bằng `blender --version`, `ffmpeg -version`, `ffprobe -version`, `python -m manim --version` trong venv và `node .toolchain/hyperframes/node_modules/hyperframes/bin/hyperframes.mjs --version`.
