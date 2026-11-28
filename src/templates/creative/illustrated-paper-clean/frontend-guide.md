# Hệ giao diện chung — bắt buộc cho MỌI video tương lai

BẤT BIẾN HIỂN THỊ: mọi nội dung phải hiện trọn vẹn ở trạng thái hoàn chỉnh,
kể cả hàng/cột cuối và chú thích. Đo cả figure và tổ tiên cắt nội dung
(SketchReveal SVG/foreignObject/overflow) rồi đặt phần phụ sau toàn bộ hình.
Không coi overflow bên trong bằng 0 là bằng chứng không bị khung ngoài cắt.
SketchReveal mặc định height="auto" cho HTML/bảng/thẻ; đo sau font/ảnh ready,
không đoán một số height rồi rút nội dung cho vừa. maxAutoHeight là ngân sách:
vượt thì chia/reflow, không auto-shrink. SVG có viewBox/kích thước thật mới
dùng height số. Tất cả mask kể cả custom được bỏ khi phác kết thúc; không
giữ một đường quét thưa làm crop cố định. Chạy audit-video.mjs cho toàn video,
xem khung thật sau mỗi endFrame thay vì kiểm mỗi một bảng mẫu.
QA ít nhất sau phác, trước/sau các khối phụ và cuối cảnh; đối chiếu số hàng/
cột với dữ liệu. Không chấp nhận “có component đúng” nhưng hình bị che khuất.

Đây là design system của creative/illustrated-paper-clean, không phải bản sửa
một video hay một mẫu bảng. Planner/Spec/Coder/QA đều đọc trước khi dựng cảnh.
Áp dụng cho chữ, ghi chú, bảng, biểu đồ, sơ đồ, hình minh họa, so sánh và CTA.
Không thay OpeningHero, kịch bản, dữ liệu, giọng, tay phác hay đa dạng motion.

## Một ngôn ngữ thị giác, nhiều cách kể

- Mở đầu GIỮ OpeningHero: tiêu đề giữa → ảnh lớn giữa → thông tin bên dưới.
- Thân bài dùng PaperContent: vùng x72/y250/w936/h1230, kết thúc trước y1480.
  PaperStack cho nhịp dọc; PaperGrid tối đa hai cột cho thông tin ngắn ngang
  hàng; toàn chiều rộng cho bảng, biểu đồ hoặc giải thích nhiều chữ. Không
  tự tạo bộ lề khác từng cảnh. Watermark/phụ đề giữ hệ vùng riêng hiện có.
- Dùng PAPER_UI và component Frontend.tsx: khoảng cách 16/24/32, padding thẻ
  24, bo góc 16, viền mảnh 2px. Giữ cùng hệ viền/bo góc; nền phân màu theo vai trò nội dung xuyên video.
  PaperCard là tùy chọn cho nhóm thông tin thực sự cần thẻ; không bọc mọi thứ
  trong thẻ, không lồng thẻ nhiều lớp hoặc thêm đổ bóng nặng.
- PaperText phân vai: heading52, body36, note/data32, action40; line-height
  1.2 cho heading, 1.35 cho phần còn lại; font body thống nhất theo token.
  Cùng vai trò cùng cỡ/font/trọng lượng. Tiêu đề viết tay và phụ đề tiếp tục
  dùng component riêng. Không font-weight800/900, không tô vàng tùy tiện.
- Căn trái đoạn văn; căn theo cột cho số; giữa cho marker/nút hoặc thành phần
  có chủ đích. Không giữa toàn bộ đoạn dài. Không căn vị trí bằng dấu cách,
  emoji hay offset đoán. Icon dùng cùng kích thước, không thay thế ký hiệu số.

## Quyết định bố cục trước khi viết JSX

Mỗi cảnh ghi trong spec.frontendPlan:
layout (stack / comparison / diagram-notes / data-full / steps / closing),
hierarchy (title → main → supporting theo nội dung), textRoles, groups,
spaceBudget (chiều rộng/cao thực tế từng nhóm), overflowStrategy (wrap/split).
Không dùng tên layout để chứng minh đẹp: runtime và QA phải xem JSX/frame thật.
Lập kế hoạch toàn video một lần: cùng bảng style, các vai trò và độ ưu tiên;
không để mỗi cảnh tự bịa CSS. Đây là yêu cầu lập kế hoạch; frontendPlan không
thay geometry guard và không tự động xác minh tính thẩm mỹ.

Chọn bố cục theo ý nghĩa: so sánh dùng hai vùng ngang khi đủ chỗ; sơ đồ dùng
hình chính lớn + chú giải; dữ liệu dùng bảng/biểu đồ toàn chiều rộng; quy trình
dùng bước; CTA dùng hành động ngắn. Không bắt mọi cảnh cùng một layout. Motion
vẫn theo motion-catalog và secondaryPlan, không dùng cùng entrance mặc định.

## Nội dung dài: đổi bố cục, giữ chữ đọc được

1. Tính chiều rộng THỰC bên trong padding/viền. Grid hai cột còn (936-24)/2
   =456px/cột; card padding hai bên làm phần chữ nhỏ hơn nữa. Không nhét bảng
   năm cột hoặc câu dài vào card hẹp. Component SurveyTable nhận INNER width.
2. Đo sau font ready; tính đủ chiều cao tiêu đề, bảng, dòng wrap, padding,
   khoảng nhóm và chú thích. SketchReveal width/height phải chứa hết hình
   chính hoàn chỉnh. Tránh chiều cao cứng thiếu chỗ như bảng cũ 460px.
3. Chật thì chuyển một cột, xuống dòng hoặc chia cảnh theo đoạn audio. Không
   giảm dưới32px, scaleX/scaleY, crop, ellipsis, bỏ dữ liệu hoặc rút câu thoại.
   Không tăng chiều cao đè vào phụ đề. Không ép mọi câu vào một khung.
4. Hình bitmap giữ contain/tỷ lệ gốc; biểu đồ/bảng giữ viewBox/hệ cột. Đọc
   data-layout-guide cho dữ liệu: shared colgroup/grid, geometric markers,
   DataFigure/đánh dấu nhãn; không dùng flex từng hàng độc lập/emoji radio.

## Wiring và kiểm tra chung

Body: PaperContent → PaperStack/PaperGrid → hình chính hoặc nhóm PaperCard.
Khối nội dung phụ dùng IdeaReveal đúng secondaryPlan bên trong hệ bố cục này.
Hình chính dùng SketchReveal như hiện có. Không dùng PaperText thay tiêu đề
viết tay, không dùng PaperCard để ép hình chính thành một thẻ bé. Mở đầu KHÔNG
bọc PaperContent quanh OpeningHero vì chúng có hệ vùng khác nhau.

Các component có data-paper-ui để runtime đo overflow, vùng thân bài và chữ
sau chuyển động; DataFigure/table có kiểm tra hình học riêng. Không bỏ marker
hay thay thành div tự do để né lỗi. Custom layout có lý do thực sự vẫn phải
theo token/vùng/QA; không sửa component dùng chung trong lúc tạo video.

QA mọi cảnh: đầu/giữa/cuối entrance, khi tay phác và trạng thái hoàn chỉnh;
xem cả canvas và crop100%. Kiểm tra căn lề, nhịp khoảng trắng, cột thẳng, chữ
Việt, không chồng/cắt/tràn, không kéo méo, rõ hình chính, phụ đề không lấn.
So nhiều cảnh cạnh nhau để kiểm tra cùng phong cách, không chỉ xem một bảng.
Sửa nguyên nhân ở layout/component rồi render lại; không che lỗi bằng hiệu ứng.
Runtime chỉ kiểm tra hình học đã đăng ký, không hiểu mọi CSS/ảnh hay tự đánh
giá vẻ đẹp. Không cam kết mọi AI đều không thể sai; phải tuân thủ cả code và QA.

## Entrance phụ và biểu đồ

Đọc generation-contract.md: mọi thẻ/chữ phụ có IdeaReveal thật; không có
wrapper sẽ bị chặn. Entrance được phép opacity0→1, chỉ trong giai đoạn vào;
không scale/xoay/mask chữ. Chọn họ slide/outline/edge/stagger/rail/hierarchy có chuyển động
khác nhau. ChartFigure tách legend khỏi plot; không viết câu dài lên đường
biểu đồ. Kiểm cả motion clip, không chỉ frame hoàn chỉnh.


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
