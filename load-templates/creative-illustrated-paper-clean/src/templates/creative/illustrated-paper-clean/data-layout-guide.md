# Bảng, biểu đồ và hình học dữ liệu — mọi AI bắt buộc đọc

Từ3.8.0, HTML/table/card trong SketchReveal dùng height="auto" (mặc định)
để đo sau font/ảnh ready; không copy height460/480. maxAutoHeight vượt ngân
sách thì dừng yêu cầu chia/reflow. SVG fixed viewBox có thể height số thật.
Mọi mask, gồm custom, bị gỡ khi phác xong để hoàn hình; không giữ mask thưa
để giấu nét/nhãn. Chữ HTML custom và SVG text trong DataFigure đều >=32px;
SVG text được đo cả khi không tự gắn data-paper-label. Không bỏ DataFigure
hoặc đổi target để né. audit-video.mjs phải chạy qua mọi cảnh và nhịp reveal.

## Bất biến: ĐỌC ĐƯỢC ĐẦY ĐỦ, KHÔNG BỊ KHUẤT

Không chỉ bảng tự nó đúng: toàn bộ header, MỌI hàng/cột, đơn vị, nhãn và chú
thích phải nằm trong vùng chứa/phác, không bị cắt bởi SVG/foreignObject,
overflow hidden/clip hay thẻ khác. Đo chiều cao THẬT sau font ready rồi mới
chốt SketchReveal.height. Không copy 480px cho bảng năm hàng + chú thích.
Phần phụ bắt đầu SAU đáy hình chính hoàn chỉnh + khoảng cách chuẩn. Khi thêm
hàng hoặc đổi chữ/font, phải đo và tính lại height/spaceBudget/tọa độ phần phụ.
Nếu tổng chiều cao vượt safe area: chia bảng/cảnh theo nội dung đã duyệt,
giữ header/nhãn đối chiếu trên mỗi phần; không bỏ hàng, thu chữ hay crop.

Runtime đo cả khung cắt ngoài và lớp foreground đè lên; kiểm tra hình chính
ngay sau tay phác xong, không chờ note/CTA xuất hiện hết. Hình phụ đang có
entrance chỉ được hoãn kiểm tra đến hết entrance CỦA CHÍNH nó. QA phải có
frame sau phác nhưng trước note và frame sau TỪNG note để bắt việc che bảng.
Kiểm đếm số hàng/cột hiện đầy đủ so với dữ liệu; phải thấy hàng CUỐI và chú
thích CUỐI. Mask custom/clip-path phức tạp/ảnh bitmap vẫn cần kiểm tra pixel
bằng mắt; geometry không chứng minh mọi pixel đã hiện hoặc không bị che.

Áp dụng từ 3.7.2 cho template này. Bổ sung vào hợp đồng hiện hành; không đổi
OpeningHero, giọng, dữ liệu, tay phác hay đa dạng chuyển cảnh/nội dung phụ.

## Lỗi đã gặp và cách dựng đúng

Bảng Straight-lining cũ dùng nhiều hàng flex độc lập: cột câu hỏi dài làm thay
đổi độ rộng, header và câu trả lời lệch nhau. Emoji ⚪/🔘 có kích thước/font khác
nhau; dải chỉ dẫn đỏ right:32 không được tính từ tâm cột. Không copy cách đó.

1. Dữ liệu dạng hàng/cột: dùng ResultTable hoặc SurveyTable. Một HTML table
   với colgroup dùng CHUNG cho header và mọi hàng. Custom grid phải dùng cùng
   gridTemplateColumns cho tất cả hàng và minWidth:0, không flex theo nội dung
   độc lập. Mỗi cell/header cùng cột gắn data-paper-column với cùng khóa và
   data-paper-cell để runtime đo. Bọc custom grid/biểu đồ trong DataFigure id.
2. Câu hỏi/cột chữ rộng hơn cột lựa chọn. Chữ dài xuống dòng ở ranh giới từ;
   header giữ nguyên ý, đủ padding, số không tách từng chữ số. Không thu chữ
   dưới 32px tại 1080×1920. Không ép nhiều bảng cạnh nhau đến mức khó đọc;
   chia cảnh/bảng theo lời dẫn, giữ cùng dữ liệu và đơn vị. Không ellipsis/crop
   hoặc scaleX/scaleY khác nhau để nhét vừa. Cần khoảng cao lớn hơn thì tăng
   vùng hình chính và chỉnh lại nội dung phụ theo safe area; không kéo giãn.
3. Nút lựa chọn là CSS/SVG hình học: width=height, boxSizing:border-box,
   flex-shrink:0, cùng kích thước cho mọi hàng. Không emoji radio/check làm
   ô chọn. Marker nằm giữa cell; nhãn dưới đúng tâm cột. CSS border-radius:50%
   trên hộp chữ nhật không phải hình tròn. SVG giữ viewBox/preserveAspectRatio;
   không preserveAspectRatio=none cho bảng/biểu đồ có ký hiệu tròn.
4. Không đặt dải/circle/arrow theo right:32 hoặc magic offset rồi hy vọng
   khớp cột. Nếu cần chú thích phải lấy tâm/biên từ CHÍNH cùng cấu trúc cột.
   Chỉ nhấn theo emphasisPlan có lý do, không tự tô đỏ cả cột. SurveyTable
   chỉ hiện lựa chọn được cung cấp, không tự thêm highlight/dải cảnh báo.
5. Dữ liệu/đáp án từ kịch bản/nguồn đã duyệt. Minh họa khảo sát không phải
   screenshot Google Forms/SPSS và không phải dữ liệu nghiên cứu thật. Truyền
   illustrative=true cho ví dụ giả định và giữ nhãn minh họa. Không tự sửa
   thang đo, đáp án, nhãn/giá trị hay ngưỡng để làm đẹp.

## Component chuẩn cho bảng lựa chọn

```tsx
// Thay câu hỏi/lựa chọn/đáp án bằng nội dung đã duyệt, không copy dữ liệu mẫu.
<SurveyTable id="survey-choice" questions={approvedQuestions}
  options={approvedOptions} answers={approvedZeroBasedAnswers}
  width={936} questionWidth={376} fontSize={32} illustrative={true}/>
```

answers có một index từ 0 đến options.length-1, hoặc null nếu chưa chọn, cho
mỗi câu. Component không chọn thay người viết. Dùng trong SketchReveal cho
hình chính; đo CHIỀU CAO THẬT sau font ready để đặt height của vùng phác,
không mặc định 460px như bảng cũ. Nếu thêm caption/phụ chú dưới bảng, tính cả
chiều cao đó. Child hình chính ở trạng thái hoàn chỉnh, không thêm entrance
cho từng cell bên trong mask phác. Chừa y<1480 cho toàn bộ hình và lời chú.

ResultTable tiếp tục phù hợp bảng kết quả native; không nhét bảng khảo sát vào
ảnh AI. Biểu đồ custom dùng <DataFigure id="..."><svg .../></DataFigure>,
nhãn HTML cần đo chồng gắn data-paper-label="unique-id" (SVG text được đo tự động). Marker tròn HTML gắn
data-paper-round-mark; circle SVG được đo tự động. Không gắn nhãn đo trùng
vào cả container lẫn con của cùng một nhãn. Hàng/cột thống kê khai báo
visualPlan.target=table/chart đúng bản chất, không gọi illustration để né.

## Kiểm tra bắt buộc trước giao

- Đợi font và các entrance/tay phác kết thúc. Runtime live scene đo native
  table/DataFigure: độ rộng/tâm cột, text overflow, cỡ chữ trong cell, hình
  tròn, marker trong cell, scale không đều và nhãn được đánh dấu bị chồng.
  target table/chart thiếu phần hình học đo được thì dừng. Frozen outgoing
  page không phải live scene, không áp đo khi đang lật giấy.
- Render một frame khi tay đang phác và ít nhất một frame hoàn chỉnh SAU
  mọi hiệu ứng. Xem toàn canvas + crop bảng 100%, kiểm tra cả hàng đầu/cuối,
  header dài, tâm marker, dấu Việt, chữ xuống dòng, khoảng trống và phụ đề.
- Nếu sai: sửa cấu trúc cột/geometry/chiều cao, render lại. Không tắt guard,
  xóa DataFigure/attributes, relabel target hoặc giảm số liệu/chữ để qua test.
- Runtime không hiểu ngữ nghĩa mọi CSS/ảnh bitmap. Custom flex không được
  đánh dấu, nhãn không khai báo và nội dung ẩn trong ảnh vẫn cần source/QA
  bằng mắt. Không hứa tự động bắt mọi lỗi hay kết luận đẹp chỉ từ metadata.


## Plot và legend tách vùng

Ưu tiên ChartFigure(id,legend,width) cho biểu đồ: legend HTML normal-flow ở
trên plot, không nằm trên đường cong/cột/spike/marker. Chỉ nhãn trục/giá trị
ngắn ở vùng trống trong SVG; chừa8px giữa hộp nhãn thật với nét dữ liệu. Không
white patch đè lên data. Runtime kiểm SVG text với path/line/polyline/polygon/
circle/ellipse và biên SVG sau font ready, kể cả nhãn không gắn marker.
Ví dụ câu “Toàn điểm5: Biến thiên=0” thuộc legend, không textAnchor=end ngang
spike điểm5. Đổi câu dài/ngôn ngữ phải đo lại, tăng height/reflow/split, không
thu font/dời dữ liệu để né. Đọc generation-contract.md cho trình tự QA.
