# Bộ quy tắc dựng video hiện hành — 3.11.0

Áp dụng DUY NHẤT creative/illustrated-paper-clean. Đọc canonical doc và trang này
trước khi làm. Đây là checklist thực thi, không phải lịch sử cập nhật. Các guide
frontend/data/motion giải thích chi tiết cùng hợp đồng, không đưa lựa chọn trái nhau.
Không copy bố cục/motion từ video hoặc báo cáo QA cũ.

## 1. Phân loại TẤT CẢ nội dung trước khi viết mã

| Thành phần | Cấu trúc thực thi | Kiểm chứng |
| --- | --- | --- |
| Mở đầu | OpeningHero: tiêu đề giữa → ảnh phác lớn giữa → thông tin dưới | Giữ nguyên hình học hiện hành, không thumbnail cạnh chữ |
| Tiêu đề thân bài | HandwrittenTitle | Tay tiêu đề không tính là hiệu ứng hình chính/phụ |
| Hình chính | SketchReveal theo visualPlan/sketchReveal | Đúng tay, quota thân bài, kết thúc bỏ mask; auto height cho HTML |
| Chữ/note/thẻ/CTA bên ngoài hình chính | IdeaReveal có id,role,mode,start,duration khớp secondaryPlan | Phải có chuyển động THỰC, không chỉ ghi metadata |
| Chú thích nằm trong chính bảng/hình | Đi cùng hình chính trong DataFigure/SketchReveal | Không bọc từng ô/nhãn thêm entrance chồng mask |
| Đổi trang | PaperTimeline theo relation/reason | Không dùng chuyển trang thay cho entrance của thẻ phụ |

Mọi PaperCard/PaperText ngoài hình chính phải thuộc IdeaReveal. Kể cả danh sách
ba thẻ cuối video: dùng stagger ba children thật/itemCount=3, hoặc ba reveal
khớp lời đọc. Một CTA có hiệu ứng không miễn ba thẻ còn lại. Không xóa marker,
đổi tên role/main/intrinsic hoặc bỏ guard để lọt kiểm tra. Wrapper luôn mount.

## 2. Bố cục theo một hệ chung

Giữ OpeningHero và vùng thân bài x72/y250/w936/h1230, kết thúc y1480. Dùng
PaperStack/Grid/Card/Text và PAPER_UI. Đặt theo normal flow, không absolute
note lên bảng. Tính đủ title + hình/legend/axes + note + gap + padding/viền.
Thẻ phụ bắt đầu sau ĐÁY THẬT của toàn hình, không theo chiều cao ước lượng.
Heading52/body36/note-data32/action40, chữ Việt rõ; không scale/nhỏ chữ để nhét.
Chật: wrap → một cột → chia bảng/cảnh theo audio, giữ dữ liệu/đơn vị/header.
Không crop/ellipsis/bỏ hàng, không đặt overlay trắng che phần khó bố trí.
Kiểm khoảng trống CẢ KHI vào: unfold-down đưa chữ từ dưới lên, dựng mép trên;
slide-down/wipe-down cần>=80px khoảng trên, nếu không đủ chọn kiểu khác.
Trượt ngang64px giữ cả viền trong lề72px. Không để khối phụ đi xuyên khối trước.

Biểu đồ = legend ngoài plot + plot + trục/đơn vị. Ưu tiên ChartFigure với legend
HTML nằm trên plot; trong SVG chỉ giữ nhãn trục/giá trị ngắn có khoảng riêng.
Không viết một câu dài băng qua đường cong/cột/spike. Dành tối thiểu 8px cách
nét/marker, kiểm tra hộp chữ thật sau font ready; có thêm chữ phải tính lại plot.
Không dùng mảng trắng phủ đường dữ liệu để làm chữ dễ đọc. Nếu cần callout,
đặt ngoài plot và nối vào khoảng trống, giữ điểm/đường không bị che.
Không bịa/chỉnh số để làm đẹp. Chân dung/ảnh phác giữ style hiện hành.

## 3. Motion phụ rõ nhưng không méo chữ

Chọn một recipe thực trong motion-catalog. Cả khối chữ/thẻ đi nguyên vẹn:
slide 64–72px; outline vẽ viền tạm; edge dựng mép/đường; stagger từng nhóm.
Opacity CHỈ tăng0→1 trong55% đầu entrance của TỪNG item, sau đó luôn1.
Group có thời điểm bắt đầu riêng cho từng child; không ép child vào cùng lúc.
Đây là cho phép rõ ràng cho entrance, không cho dim/flash/blur chữ đã hiện.
Không mask/scale/rotate/skew/perspective chữ ở bất kỳ giai đoạn nào.
Viền động là trang trí tạm, không highlight từ hoặc phủ mặt chữ. Tay phác
chính và chuyển trang giữ cơ chế riêng, không bị thay bằng opacity.

Các tên legacy scale/iris/reveal-center cùng recipe outline chỉ tính MỘT họ.
Mọi slide/wipe/fade/rise/pop/diagonal của chữ cùng họ slide; line/unfold cùng
họ edge. Stagger có nhiều item là họ riêng. Chỉ đổi tên/hướng không đủ đa dạng.
Kiểm cả toàn video lẫn thân bài: 3–5 khối>=2 họ;6–7>=3;8–11>=4;>=12>=5.
5–7 khối mỗi họ<=60%,không4 liên tiếp; từ8 khối<=40%,không3 liên tiếp.
Instant chỉ cho marker cực ngắn,
không cả thẻ/đoạn. Duration>=12, thường24–36; list30–48, theo audio.

## 4. Màu, nhấn, lời đọc

Giữ 7 ngân hàng semantic ×8 biến thể, chọn ổn định theo ý nghĩa/id/nội dung.
Không một màu/nhóm xuyên video; không đổi nền theo frame/random. Tránh hai
thẻ cạnh nhau trùng màu khi khác ý, chọn variant khác trong CHÍNH nhóm.
Nhấn mặc định tắt; <=1 cụm<=8 từ/cảnh, <=ceil(.4*N) cảnh khi N>=4, không3
cảnh liên tiếp. Giữ approved-script, caption/STT guards và voice hiện hành.
Caption đúng chữ không chứng minh phát âm đúng. Không tự sinh lại voice.

## 5. Cổng kiểm chứng bắt buộc

1. Spec liệt kê mọi nhóm thực: frontendPlan, visual/sketch, secondary, emphasis,
   transition/audio. Đối chiếu từng nhóm với JSX; không báo đủ vì chỉ có plan.
2. Chạy audit-secondary.mjs và audit-video.mjs đóng gói trên videos/<slug>.
   Runtime chặn thẻ phụ không wrapper, recipe bị ghi đè, chữ chồng nhãn/đường,
   bảng/cảnh tràn/cắt; không sửa thư viện chung để né lỗi của video.
3. Với MỖI reveal: xem trước start, start+1, 1/4, giữa, sau end. Tại start có
   opacity0 là đúng; chỉ xem ảnh cuối không chứng minh có entrance. Xem clip
   chuyển động thực để phân biệt các họ; kiểm seek ngược.
4. Với MỖI biểu đồ/bảng: xem sau phác và sau từng note, crop100%, kiểm mọi
   hàng/cột/nhãn cuối, khoảng nhãn với đường/marker, vùng phụ đề/watermark.
5. Report render-checks-passed chưa phải review thẩm mỹ hay nghe phát âm.
   Sửa geometry/source/spec rồi chạy lại; nếu không thể hoàn tất nói rõ.

Tất cả QA ở videos/<slug>/.work/qa; output chỉ video.mp4. Cập nhật template
phải đồng bộ installed + load-templates, không ghi đè video hiện có nếu chỉ
được yêu cầu sửa template. Không tác động các template khác.


## Recipe nhiều nhịp và ngân hàng màu hiện hành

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
