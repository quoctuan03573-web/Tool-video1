# Tranh phác có màu trên nền trắng — hợp đồng cho Antigravity và mọi AI

Áp dụng cùng tài liệu chính docs/templates/creative/illustrated-paper-clean.md.
Đây là chỉ dẫn hiện hành. MỌI VIDEO phải
có ảnh phác theo mẫu ở cảnh đầu; chọn chủ thể theo kịch bản. Thân bài vẫn linh hoạt.

## Mẫu thị giác đã được người dùng chọn

Trước khi viết prompt cho ảnh phác, MỞ XEM ít nhất một ảnh tham chiếu và ảnh thử
bằng công cụ xem ảnh của agent. Tất cả nằm trong public/assets/illustrated-paper-clean/style-references/:

- house-car-reference.png: tỷ lệ tương đối thật, viền bút rõ, màu nhẹ trên chủ thể, nền trắng.
- opening-layout-reference.png: hình và chữ là các khối riêng, không phải một poster nhuộm vàng.
- car-people-reference.png: vật liệu xe và người được tô tự nhiên, vẫn có nét phác.
- research-colored-sketch-sample.png: ảnh thử mới bằng image_gen, minh họa phong cách với chủ đề nghiên cứu.
- reference-manifest.json: vai trò, hash, prompt và nguồn nội bộ thực tế.

Chỉ học CÁCH VẼ từ ảnh mẫu. Nhà, xe, người nghiên cứu không phải chủ thể cố định.
Các chữ, con số, logo, giao diện TikTok trong ảnh người dùng là phần tham chiếu
bố cục, không copy/hiển thị trong video mới. Không lấy những tệp này làm ảnh minh
họa mặc định, không copy cả bộ vào từng video, không dùng ảnh thử thay chân dung tác giả thật.

## Diễn đạt chính xác phong cách

Tên profile: clean-colored-sketch. Phác họa tương đối thật bằng bút chì/mực
mảnh, hình khối có phối cảnh, tô màu chì hoặc màu nước nhẹ CỤC BỘ bên trong chủ
thể. Giữ màu vật liệu, da, quần áo tự nhiên; có bóng tiếp xúc nhỏ. Nền trắng
trung tính, thoáng và sạch. Cần thấy nét vẽ và khối, không thành ảnh chụp hoặc
clipart vector phẳng. Đủ rõ ở kích thước điện thoại.

Màu vàng/nâu vốn có của gỗ/da/đồ vật vẫn được phép; điều cần tránh là nhuộm vàng
cả ảnh/nền, giấy cũ, sepia, hạt nặng, vết bẩn, viền cổ. Không biến yêu cầu này
thành cấm màu ấm, ép toàn ảnh xanh teal, hoặc ép mọi vật thành công nghệ tương lai.
Giữ nền template sáng hiện tại; không thêm filter sepia vào PaperImage/CSS.

modern-portrait-sketch dùng cùng chất nét/màu sạch nhưng giữ đúng người/tuổi/thời
kỳ theo tham chiếu. modern-data-sketch/future-data-sketch chỉ là biến thể khi nội
dung dữ liệu/tương lai cần, không thay mặc định bằng hologram hoặc sơ đồ số giả.
Ảnh supplied/capture ở THÂN BÀI giữ nguyên khi phù hợp; ảnh mở đầu bắt buộc
đúng chất phác theo mẫu, không gán ảnh chụp/capture thường là tranh phác.

## Thực hiện qua Planner → Spec → Coder

1. Cảnh đầu LUÔN có ảnh phác: chọn chủ thể theo kịch bản. Chữ đủ, ít thêm ý,
   thiếu công cụ không được bỏ ảnh. Không có ngoại lệ bỏ ảnh bằng metadata
   hoặc một chuỗi mô tả do agent tự viết. Thân bài dùng ảnh khi phù hợp.
2. Ảnh phác người dùng đúng mẫu phù hợp thì dùng mở đầu; ảnh chụp/capture giữ
   ở vai trò thân bài. Chưa có ảnh phác thì tạo thật. Thiếu công cụ/ảnh phải
   dừng trước render, báo thiếu, không bịa ảnh hay thay thành chỉ chữ. Không tạo screenshot/
   bảng output SPSS/SmartPLS; số liệu và bảng/biểu đồ chính xác dựng native.
3. Khai báo generatedArtwork={subject,style,visualConcept,purpose,whySimplerInsufficient}
   trong spec VÀ SceneBrief. visualConcept nêu chủ thể/góc nhìn/bố cục riêng của
   cảnh; whySimplerInsufficient nói giá trị hình, không phải khẳng định chữ hoàn
   toàn không thể diễn đạt cùng sự thật. Không copy lý do mẫu sang mọi kịch bản.
4. Mở đầu dùng clean-colored-sketch/modern-portrait-sketch; data/future dùng
   ở thân bài khi hợp ý. Chạy bộ tạo PROMPT dưới đây sau khi xem
   tham chiếu. Lưu input riêng từng ảnh dưới videos/<slug>/. Lệnh chỉ xuất prompt,
   KHÔNG sinh ảnh. Dùng prompt đó với công cụ tạo ảnh thực tế, truyền ảnh tham
   chiếu làm style reference nếu công cụ hỗ trợ. Bổ sung bố cục riêng khi cần,
   không xóa yêu cầu nền trắng/màu tự nhiên và không đưa chữ vào bitmap.

       node src/templates/creative/illustrated-paper-clean/artwork-prompt.mjs videos/<slug>/artwork-plan.json

   Helper nhận trực tiếp object generatedArtwork hoặc object kế hoạch chứa
   trường generatedArtwork. Ví dụ bên dưới dùng dạng kế hoạch chứa trường đó.

5. Lưu ảnh được dùng dưới videos/<slug>/public/illustrations/ và provenance thực
   tế trong video. Chỉ đưa ảnh đã tồn tại vào JSX. Hình ảnh không cần nhãn nguồn
   hay nhãn AI trên màn hình; nhật ký nguồn chỉ nội bộ.
6. Riêng hiệu ứng tay: ảnh trông như phác không tự có tay. Chọn sketch khi có
   ích/được yêu cầu, khai báo openingPlan.sketchReason và thực hiện SketchReveal
   thật. Tách nhịp khỏi tiêu đề; không gọi ảnh bitmap là mode=code để né guard.
   Ảnh mở đầu không thay thế tỷ lệ tay phác ở hình chính trong thân bài.

Ví dụ input helper cho nội dung so sánh hai lựa chọn (không phải nội dung bắt buộc):

```json
{
  "userChoice": null,
  "suppliedSuitable": false,
  "generationAvailable": true,
  "sketchAddsMeaning": true,
  "sketchReason": "Cho thấy lần lượt hai lựa chọn khi lời đọc nêu từng phương án",
  "generatedArtwork": {
    "subject": "concept",
    "style": "clean-colored-sketch",
    "visualConcept": "Hai vật thể thuộc đúng hai lựa chọn trong kịch bản, tách rời với khoảng trắng giữa, tỷ lệ nhìn cân đối và phối cảnh tự nhiên",
    "purpose": "Làm tình huống lựa chọn đầu video dễ hình dung",
    "whySimplerInsufficient": "Chữ nêu được tên nhưng chưa cho cùng khả năng hình dung và đối chiếu hai vật thể"
  }
}
```

Thay mô tả chung bằng các vật thể cụ thể của kịch bản trước khi tạo ảnh. Nếu cần
tay phác/đổi thứ tự từng vật độc lập, ưu tiên hai asset riêng cùng nét và tỷ lệ.
Chữ kiểu “500 TRIỆU”, “MUA NHÀ?” dựng riêng bằng code, không gửi vào ảnh AI.
openingPlan cần artworkStyle và assetPath thật; needsInput nghĩa là chưa
được render. Ví dụ chỉ dùng các trường của hợp đồng hiện hành.

## QA phải nhìn ảnh thật, không chỉ JSON

- Đúng: hình có viền mảnh, khối khá thật, màu tự nhiên cục bộ, nền trắng sạch,
  khoảng trống tốt; người/vật/cảnh hợp kịch bản. Ảnh mở đầu phác có thể hấp dẫn.
- Sai: toàn khung vàng/nâu, giấy cũ/sepia, người luôn ngồi giá sách cổ, cùng một
  laptop cho mọi bài, vector phẳng thay chất phác, công nghệ tương lai ép buộc.
- So sánh ảnh tạo với tham chiếu trước Coder; nhìn cả ảnh và khi đặt trong frame.
  Kiểm tra tóc/mặt/tay/vật thể, nền không có chữ rác, không có UI/số bịa. Nếu lệch
  thì sửa prompt/tạo lại đúng lỗi, không xóa hết minh họa hay đổi spec để che lỗi.
- Guard chỉ xác minh schema và wiring. Không tự nhận diện được giấy ố hay độ
  giống chân dung bằng metadata. Test pass không chứng minh Antigravity đã chạy
  hay model nào cũng sẽ tạo đúng hình; agent vẫn phải xem kết quả thực tế.

Bố cục mở đầu bắt buộc: tiêu đề video căn giữa → ảnh phác lớn căn giữa → các thông tin khác bên dưới với cách trình bày/căn lề bình thường. OpeningHero nhận title bắt buộc và tự đặt các vùng, không dựng tiêu đề ngoài component. Toàn bộ JSX/kích thước/hành vi hiện hành nằm ở mục 2 tài liệu chính; không copy ví dụ của báo cáo cũ.
