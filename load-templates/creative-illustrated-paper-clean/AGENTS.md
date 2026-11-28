# Current reusable template instructions — 3.11.0

EVERY agent using creative/illustrated-paper-clean must read the full current
canonical docs/templates/creative/illustrated-paper-clean.md before generation.
Then read frontend-guide.md, data-layout-guide.md and motion-catalog.md in the
private source; for artwork read sketch-art-guide.md and open supplied references.
These are the current rules for ALL future videos, never chat history/old reports.

Keep OpeningHero centered title → large centered required sketch image → normal
information alignment. Keep exact hand PNG, approved script/data/voice/captions,
main body sketch quota, varied transitions and registered supporting entrances.
Do not fake software screenshots, generation, sources or listening. Missing image
means needsInput before render. Never replace the required opening with code/text.

HTML/table/card SketchReveal uses auto height after fonts/images. Numeric height
only for genuinely fixed SVG/media geometry. Overbudget means reflow/split, never
crop/shrink. Completed custom sketches MUST unmask the full original content;
the obsolete keep-final-custom-mask instruction is removed. Measure every label,
row/column/note and outer clip/foreground; >=32px data text, no dense three columns.
Selective emphasis across the VIDEO: max one <=8-word justified phrase per scene,
at most ceil(.4*N) scenes from N>=4, no three consecutive. No manual CSS bypass.

After Spec and before delivery run the packaged audit-secondary.mjs and
audit-video.mjs on the video folder. Fix all errors in video source/spec, never
edit shared runtime/disable checks/fake reports. Integrity checks catch shared
runtime changes. The full audit renders risk frames of EVERY scene. Inspect those
frames manually; render-checks-passed alone is not visual review or pronunciation.
All QA stays in videos/<slug>/.work/qa. Other templates are unaffected. Do not
modify old video source/MP4 when the request is template-only.

Captions: run the packaged transcribe.mjs <slug> from the project root. Version2
alignment accepts only documented lexical/numeric equivalents and preserves
approved text. Bounded independent STT retries precede audio-review diagnostics.
Never alias arbitrary guesses to script words, drop negations/numeric symbols,
feed the script as an ASR prompt or loosen guards. Keep all attempts under the
video .work/stt. A passed spelling check does not verify pronunciation.

Layering (3.11.0): common scripts/transcription-core.mjs API v1 owns provider
transport, timestamp validation, bounded execution and storage. This template's
caption-profile.mjs owns alignment/terms and opts only this selection into extra
recognition. Private transcribe.mjs is a thin wrapper, not a duplicate core.
Both private CLIs still require this template selection. Common defaults never
load this profile. Missing/incompatible core requires a host workflow update,
not a copied old provider implementation. Other templates retain their behavior.

Read generation-contract.md FIRST with the canonical doc. It is the current
executable checklist, not a change log. Supporting recipes are slide/outline/
edge/stagger. Opacity rises only during entrance, then stays1. No text masks,
scale or rotations. Every supporting card/text needs a registered IdeaReveal;
custom raw div text is checked too. Center/iris/scale names share ONE recipe,
not three diversity families. ChartFigure allocates HTML legends outside the
plot; SVG labels must not cross paths, strokes, markers or their SVG boundary.
Keep 35 semantic surface variants (5/group), chosen stably per idea, no random.
Inspect early entrance frames AND clips, not only settled screenshots.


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
