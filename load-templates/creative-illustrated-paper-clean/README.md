# Illustrated Paper Clean — v3.11.0

Reusable Remotion template. Read docs/templates/creative/illustrated-paper-clean.md
in full and its mandatory frontend/data/motion/artwork guides before generating.
Current 3.11.0 keeps general service/timestamp/storage and bounded-execution code
in scripts/transcription-core.mjs (host API v1). The package supplies its private
aligner/profile and a thin CLI wrapper. Common defaults never opt other templates
into this profile. Private CLI selection guards remain. Update the host workflow
if core v1 is missing; this package never overwrites common scripts on install.

Existing opening, exact hand, readability, selective emphasis and visual audit
rules remain. This is an independent simulation, not original Trạm AI source.

## Install new package

Copy this folder under load-templates and run:

    /sync-templates --package creative-illustrated-paper-clean
    /gen-video --template creative/illustrated-paper-clean <content or link>

## Upgrade an already installed version

From the package folder, use its updater with backup:

    node scripts/upgrade-installed-template.mjs --project "C:\premium-workflow-create-video\premium-workflow-create-video\premium-text-to-video" --dry-run
    node scripts/upgrade-installed-template.mjs --project "C:\premium-workflow-create-video\premium-workflow-create-video\premium-text-to-video"

Do not edit shared source while generating a video. Content belongs under that
video's own folder. Runtime checksum changes must be restored from the official
package, not ignored to finish a render. Dependencies are existing Remotion tools;
this package contains no AI image-generation provider or paid account setup.

## Required verification for future videos

From the project root:

    node src/templates/creative/illustrated-paper-clean/audit-secondary.mjs videos/<slug>/spec.json
    node src/templates/creative/illustrated-paper-clean/audit-video.mjs videos/<slug>

Review the full audit report and generated risk frames for every scene. A zero
render-error count does not replace visual review or pronunciation checks. Fix
video source/spec, never guards. All QA stays under videos/<slug>/.work/qa.
Current surface/readability audit is verification/RELEASE-v3.11.0.md. Shared-core
checks are recorded in RELEASE-v3.8.3.md; prior visual repairs in RELEASE-v3.8.0.md. Historical
reports/clips are not generation instructions. Existing MP4s do not auto-change.

Current generation instructions are the canonical doc plus private
`generation-contract.md`, frontend/data guides and motion-catalog. These agree
on actual supporting motion (slide/outline/edge/stagger/rail/hierarchy), entrance-only opacity,
fully opaque settled text, no glyph masks/scaling and separate chart legends.
Runtime blocks unwrapped supporting content and chart-label/stroke collisions.
Other templates, caption alignment, opening layout and main hand retain their contracts.
Private voice direction now spells P/L/S separately after the sample exposed an ambiguous name.


## Bổ sung hiện hành 3.11.0: motion đa nhịp và màu tươi

KHÔNG xem nhiều tên API là nhiều hiệu ứng. Alias cũ giữ tương thích nhưng cùng
họ vẫn chỉ đếm một. Các recipe mới dùng trực tiếp IdeaReveal, không tự dựng CSS:
- bracket-in: bốn góc khung tiến vào và bắt góc; cả chữ giữ nguyên, cùng họ outline.
- rail-in: thanh dẫn dọc chạy xuống với đầu tròn, cả khối dịch40px từ phải; họ rail.
- cascade: >=2 children thật lần lượt vào từ trái; cùng họ stagger.
- alternating-in: >=2 children thật lần lượt vào trái/phải xen kẽ; cùng họ stagger.
- label-first: ĐÚNG2 children, nhãn ngắn trước, phần giải thích sau38% duration;
  nhóm thứ hai nâng lên nguyên khối. Họ hierarchy, không thêm nhãn/ý thừa.
Group luôn khai itemCount đúng trong secondaryPlan. Nhóm con nguyên vẹn;
không đặt toàn thẻ vào một child rồi khai2. Không bọc mỗi từ hoặc từng ô bảng.
Để hai children PaperCard riêng cho hai nhịp, hoặc nhãn PaperText + thẻ giải thích.
Dùng min36frame cho label-first, 36–60frame cho danh sách; chỉ bắt đầu sau hình
chính và tay đã rời12frame. Chừa72px dưới khối đang vào từ dưới,64px ngang.
Viền/rail trang trí chỉ nằm ngoài mép, không che chữ, không highlight từ.

Cổng đa dạng kiểm riêng thân bài và toàn video: 3–5 khối>=2 họ,6–7>=3,
8–11>=4,>=12>=5. Từ8 khối mỗi họ<=40%, không3 cùng họ liên tiếp;
5–7 giữ<=60%,không4 liên tiếp. Không tăng số thẻ chỉ để đủ quota.
Không mặc định note nào cũng rise/outline. Chọn recipe theo cấu trúc thông tin,
và so clip thật theo thời gian; không chỉ kiểm tên/ảnh cuối. Runtime kiểm cả
timing/pose của từng child để tránh nhóm chỉ xuất hiện cùng lúc.

Mỗi7 nhóm semantic có8 biến thể nền sáng TƯƠI: blue/cyan/violet/mint,
amber/apricot/rose/lilac/lime/aqua theo ý nghĩa. Màu nền phân nhóm không phải
highlight chữ. Tự chọn ổn định theo id+nội dung; variant0–7 cho lựa chọn cụ thể.
Nhiều thẻ trong một cảnh cần khác sắc độ/hue hợp lý, không chỉ một nền nhạt
suốt video. Ink#25352E, tương phản>=7:1; nền giấy, ảnh phác và typography giữ
nguyên. Không dùng cảnh báo đỏ chỉ để làm đẹp; không đổi màu theo frame.
