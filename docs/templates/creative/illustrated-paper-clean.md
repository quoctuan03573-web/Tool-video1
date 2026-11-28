# creative/illustrated-paper-clean — v3.11.0

## Hợp đồng hiện hành cho MỌI video chọn template này

Đọc toàn bộ tài liệu trước Planner/Spec/Coder/QA. Đây là bản mô phỏng độc lập,
không phải source gốc Trạm AI. Chỉ áp dụng cho template được chọn; giữ các mẫu
khác. Nguồn hiện hành là tài liệu này + component/guide trong
src/templates/creative/illustrated-paper-clean/. Không copy video cũ, ví dụ
trong báo cáo verification hay chỉ dẫn từ lịch sử chat làm hợp đồng mới.

Pipeline giữ Setup → Planner → Teller → Audio → Transcribe → Spec → Coder →
Render theo docs/SKILL-GEN-VIDEO.md. Đọc docs/gen-video/storage.md: mọi nguồn,
asset, giọng, phụ đề, bundle, QA của video nằm trong videos/<slug>/. Dùng
scripts/video.mjs để chạy, không thay shared Root.tsx hay lưu vào public chung.
Không sửa thư viện template trong lúc tạo video để né lỗi. audit-video.mjs
kiểm tra checksum runtime; nếu file chung đã bị sửa phải phục hồi gói chính thức.

BẮT BUỘC đọc generation-contract.md trước: đây là bộ checklist thực thi thống nhất,
phân loại từng thành phần, recipe thật và cổng QA. Sau đó đọc các guide cùng thư mục source theo vai trò:
- frontend-guide.md: lề, typography, nhóm nội dung và không gian TOÀN video.
- data-layout-guide.md: bảng, biểu đồ, sơ đồ, độ rõ và đầy đủ.
- motion-catalog.md: chuyển trang và khối phụ theo ngữ cảnh.
- sketch-art-guide.md + mở ảnh style-references: phong cách ảnh phác.
Các guide bổ sung cho nhau. Không áp guide dữ liệu để đổi bố cục mở đầu.

## 1. Chữ và dữ liệu là nguồn được duyệt

Kịch bản hoàn chỉnh do người dùng đưa: giữ nguyên chữ, số, thuật ngữ, ý nghĩa;
bỏ nhãn Hook/CTA, timestamp và hướng dẫn hình khỏi lời đọc. Đầu vào chủ đề/
bài viết thì soạn theo workflow và nguồn được phép. Không tự sửa lời đọc cho
khớp lỗi STT, không thêm lời hứa hay kết luận nghiên cứu.

Không tự tạo p-value, hệ số, ngưỡng, cỡ mẫu, số liệu hoặc tiêu chuẩn dịch vụ.
Bảng/ví dụ giả định phải được phép, numericEvidence=illustrative và có nhãn
minh họa trên hình. Số liệu thực tế giữ nguồn/đơn vị và nhãn đúng. Không thêm
một khoảng Std.Dev như “0.6–1.2” vào hình chỉ vì nghe có vẻ chuẩn khi nguồn
không cung cấp. Source/provenance kỹ thuật lưu nội bộ, không chèn Nguồn/URL/
tên tool/model/AI lên màn hình theo lựa chọn người dùng. Giữ watermark cấu hình.

Bảng, biểu đồ, mô hình dùng native HTML/SVG/code. Hướng dẫn phần mềm dùng
capture thật; không dùng AI giả screenshot SPSS/SmartPLS/output/giao diện.
Thiếu capture thì minh họa KHÁI NIỆM rõ, không giả thao tác hay kết quả thật.
Ảnh local dùng staticFile public-relative trong video; không URL remote khi render.

## 2. Mở đầu bắt buộc: tiêu đề → ảnh phác lớn → thông tin

Mọi video đều có ảnh phác ở cảnh đầu. Không none/code/userOverride/
userChoiceRequest; lệnh /gen-video, lựa chọn voice/audio không miễn ảnh.
Ảnh phù hợp có sẵn thì supplied, chưa có thì THỰC SỰ tạo bằng công cụ đã
được cấu hình/cho phép. Thiếu công cụ/ảnh: needsInput và dừng trước render;
không bịa đã sinh, không dùng ảnh tay/style-reference làm ảnh kịch bản.
Không tự cài provider trả phí/account. Gói không kèm model sinh ảnh.

Phong cách: clean-colored-sketch, chủ thể tương đối thật, nét chì/mực mảnh,
màu tự nhiên cục bộ, nền trắng trung tính; không vàng/sepia/giấy cũ hoặc ép
sci-fi/teal. Tác giả/nhân vật CHÍNH dùng modern-portrait-sketch đúng danh tính;
nhắc tên thoáng qua không ép chân dung. Chủ thể theo bài, không lặp nhà/xe/
laptop/người cầm bút cho mọi video. Chữ/số dựng riêng bằng code.

Dùng OpeningHero trực tiếp, title bắt buộc, KHÔNG thêm tiêu đề ngoài nó:
- Title từng dòng căn giữa: x72/y244/w936/h132, 56px, tối đa hai dòng.
- Ảnh căn giữa: x72/y400/w936/h640, contain, không kéo méo/cắt chủ thể.
- Thông tin: x72/y1080/w936/h400, giữ căn lề theo vai trò, thường căn trái.
Không bọc OpeningHero trong PaperContent hoặc thẻ ngang. Không thu ảnh thành
thumbnail cạnh chữ. Ảnh nên 3:2, chủ thể chiếm 75–90% chiều rộng, lề vừa phải.
Ảnh bắt đầu hiện trong nửa đầu cảnh; runtime đo title/image/info sau font/ảnh ready.

SceneBrief/spec đầu có relation=opening, openingPlan:
{mode:supplied|ai-generated,artworkStyle,assetPath,reason}; visualPlan
{target:illustration,assetKind:generated,treatment,reason}. Ảnh tạo mới thêm
generatedArtwork {subject:concept|portrait|environment,style,visualConcept,
purpose,whySimplerInsufficient}, style khớp openingPlan. assetPath là local
PNG/JPEG/WebP trong public của video; giữ provenance thật nội bộ.

<OpeningHero title="TIÊU ĐỀ ĐÃ CHỐT" src="illustrations/opening.png"
  imageStartFrame={45} imageDurationFrames={36}>
  {/* IdeaReveal có revealId/role/timing khớp secondaryPlan cho thông tin dưới ảnh */}
</OpeningHero>

Chất phác của bitmap và TAY phác là hai quyết định riêng. Mở đầu có thể ordinary
reveal; nếu chọn tay, khai báo openingPlan.sketchReason và truyền hand khớp
sketchReveal vào OpeningHero. Tách title/image hand beats. Mở đầu không tính
vào tỷ lệ phác thân bài. hook-choice.mjs/artwork-prompt.mjs chỉ hỗ trợ kế hoạch/
prompt, không chứng minh đã có ảnh; inspect ảnh thật theo sketch-art-guide.md.

## 3. Frontend chung và độ đầy đủ

Thân bài PaperContent: x72/y250/w936/h1230, kết thúc y1480; phụ đề riêng từ
y1510. PAPER_UI và PaperStack/Grid/Card/Text thống nhất typography, spacing
16/24/32, padding24, bo16, viền mảnh. Cùng vai trò cùng cỡ/font/trọng lượng:
heading52/body36/note32/data32/action40; không 800/900. Tiêu đề viết tay và
phụ đề giữ component riêng. Màu giấy #FFFDF8, mực #25352E, accent #BC623D;
font Việt Segoe UI/Arial, viết tay theo token. Tối đa hai font family.

Mỗi nhóm ý nghĩa là MỘT TẬP HỢP MÀU, không khóa vào một màu duy nhất.
PaperCard có 7 nhóm semantic, MỖI NHÓM 8 biến thể nền sáng tươi, bão hòa rõ hơn: info xanh dương/
cyan/periwinkle/mint/lilac; data teal/xanh lam/xanh lá nhạt; note kem/vàng/peach/lavender/xám xanh/beige;
warning amber/coral/apricot/rose ấm; danger rose/crimson nhạt/rust; success mint/
sage/lime nhạt/aqua; quote lavender/lilac/mauve. Giữ chữ mực đậm và nền giấy
trắng. Không nhuộm ảnh, không đổi màu theo frame hay random mỗi lần render.
PaperCard tự chọn variant ổn định theo revealId + nội dung, hoặc dùng
variant={0|1|2|3|4|5|6|7}, paletteKey="id-on-dinh". Nếu nhiều thẻ cùng tone đứng cạnh
nhau trùng màu, Coder chủ động chọn variant khác trong ngân hàng cùng nhóm;
không ép cùng vai trò một màu suốt video. Cùng khái niệm nhắc lại giữ lựa chọn
đã chốt; các khái niệm khác trong cùng nhóm có thể khác màu. tone warning/danger
chỉ cho cảnh báo/lỗi thật, không đổi nghĩa để có màu mới. Nền toàn thẻ không
miễn ngân sách highlight chữ. Neutral plain/soft chỉ cho nội dung trung tính.

Spec mỗi cảnh có frontendPlan {layout,hierarchy,textRoles,groups,spaceBudget,
overflowStrategy}. Layout theo ý nghĩa: opening/stack/comparison/diagram-notes/
data-full/steps/closing. Hai cột chỉ cho nội dung ngắn; bảng và đoạn dài dùng
full width. Không ba cột chữ dày/22px. Không thẻ lồng nhiều lớp hoặc cùng một
layout cho mọi ý. Căn trái đoạn văn, theo cột cho số, giữa marker/nút có chủ đích.

ĐẦY ĐỦ là bất biến: header, tất cả hàng/cột, nhãn, đơn vị và chú thích cuối
phải hiện trọn. Không crop, ellipsis, kéo méo, cắt hoặc bỏ hàng/giảm chữ để nhét.
Khi chật: wrap, một cột, chia bảng/cảnh theo audio và giữ dữ liệu/đơn vị.
Kiểm tra cả tổ tiên SVG/foreignObject/overflow và foreground che lên, không
chỉ chiều cao riêng bảng. Nhãn SVG và chữ custom data cũng phải >=32px.

Bảng dùng ResultTable/SurveyTable, chung colgroup cho header+body. Custom grid
có chung columns và data-paper-cell/data-paper-column; custom chart/sơ đồ dùng
DataFigure, nhãn HTML đánh dấu data-paper-label. SVG text được đo tự động, gồm va chạm với đường/marker.
Dùng ChartFigure tách legend normal-flow khỏi plot; không viết câu dài lên nét
biểu đồ hoặc phủ ô trắng che data. Chừa8px quanh nhãn, kiểm biên SVG.
Marker tròn CSS/SVG kích thước cố định, không emoji radio. Không magic-offset
dải đỏ. Hình bitmap giữ tỷ lệ/contain, SVG giữ viewBox; không preserveAspectRatio=none.

## 4. Tay phác và mask

HandwrittenTitle cho tiêu đề/ý lớn, không mọi dòng. Dùng đúng PNG
assets/illustrated-paper-clean/writing-hand-reference.png; giữ ngòi bút/alpha,
nhấc khi xuống dòng, không reveal lúc di chuyển, rời khung trong12 frame.
Body title mặc định trái/tối đa3 dòng; OpeningHero giữ giữa/tối đa2 dòng.

SketchReveal cho MỘT hình chính/cảnh, không toàn trang hay mọi chữ phụ.
Mỗi cảnh có visualPlan {target,treatment,assetKind,reason}; target là text/
chart/table/illustration/diagram, treatment sketch/ordinary, assetKind generated/
real-capture/text-only. Text-only chỉ chữ thuần story/service, tối đa2 cảnh
nếu video>=3, không gọi bảng/công thức/3 trụ cột là text-only để miễn phác.
Capture thật miễn. THÂN BÀI bỏ cảnh đầu: cần min(N,max(2,ceil(.6*N))) hình
chính generated được phác. Tay tiêu đề không tính. N=1 phác1; N=0 không ép.

SketchReveal có height="auto" (mặc định) cho HTML/table/card: component đợi
font/ảnh, đo chiều cao nội dung thật và đặt viewport. maxAutoHeight là ngân
sách; vượt thì chia/reflow, không cắt. Không đặt child height:100% để giả đầy
khung auto. Hình SVG có viewBox/kích thước cố định thật có thể dùng height số.
Height auto KHÔNG tự làm toàn cảnh vừa: frontend guard vẫn chặn lấn phụ đề.

MỌI mask, kể cả custom, CHỈ tồn tại khi đang phác. Đến endFrame bỏ mask hoàn
toàn để toàn hình/nhãn hiện rõ. Chỉ dẫn cũ “custom giữ mask hoàn chỉnh” ĐÃ BỎ.
Không vẽ một path tượng trưng rồi giữ nó như crop cố định của cả hình.
Bảng/hình dựng sẵn dùng rows/columns/curve/sweep phủ vùng; custom phải theo
geometry thật và phủ nhãn. Không dùng 3 nét mảnh không liên quan để giả tracing.
Tay/mask cùng một clock, không reveal lúc nhấc; kết thúc phải khớp hình không mask.

sketchReveal trong SceneBrief: enabled=true, importance=primary, target,
direction,startFrame,durationFrames,reason,bands/strokes khi cần. Cách chọn:
rows/columns cho hàng/cột; bars-up cho cột; custom/regionStroke cho hình học
thật; curve/arc/zigzag/diagonal cho minh họa, sides-* cho so sánh, directional
cho hướng đọc. Trajectory lặp cần repetitionReason cụ thể; không random.
Tách title hand và main hand +12 frame rời tay. Giữ thời gian đọc cuối.
Component child native ở trạng thái hoàn chỉnh, không tự chạy entrance chồng
mask; nếu ResearchModel đang animate thì Freeze CHỈ child ở frame hoàn chỉnh.

## 5. Chuyển trang, nội dung phụ và nhấn có chọn lọc

PaperTimeline bắt buộc scenes/sceneBriefs/audioPlan khớp, theo audio không trừ
overlap. Không copy timeline hoặc bọc PaperScene thành entrance thứ hai.
Đọc motion-catalog: slide/wipe bốn hướng, page trái/phải/lên/xuống, roll lên/
xuống, peel chéo. Relation/reason phải có nghĩa. Từ4 cảnh >=2 họ chuyển cảnh;
page+roll+peel cộng lại tối đa nửa ranh giới làm tròn lên, không3 liên tiếp.
Đổi hướng không tính là họ mới; dùng 2–4 kiểu phù hợp, không toàn trang sách.

Mỗi SceneBrief có secondaryPlan. MỌI PaperCard/PaperText ngoài hình chính
phải nằm trong IdeaReveal thực; không chỉ animate một CTA rồi để các thẻ khác hiện sẵn. Khối phụ thật dùng IdeaReveal có revealId,
role,mode,start,duration khớp JSX. [] cần secondaryOmissionReason thật, không
che lời chú/CTA đang có. Intrinsic library animations không tính; không dùng
IntrinsicMotionScope trong mã video để né đăng ký. Wrapper luôn mount,
component tự ẩn trước startFrame. Stagger có children/itemCount thật.
Đếm họ thực slide/outline/edge/stagger/rail/hierarchy (alias không thêm họ).
3–5 khối động>=2 họ;6–7>=3;8–11>=4;>=12>=5; kiểm riêng cả video và thân bài.
5–7 khối mỗi họ<=60%,không4 liên tiếp; từ8 khối<=40%,không3 liên tiếp; instant không pha loãng.
Ít nhất12 frame/entrance, thường24–36, list30–48, không bật cả thẻ một frame.
Chọn theo vai trò, không dùng một rise cho mọi note hay thêm thẻ rỗng để đủ họ.

IdeaReveal mặc định contentKind="text": cả chữ/thẻ/bảng phụ xuất hiện nguyên
khối bằng chuyển động, KHÔNG mask chéo/tròn/wipe cắt qua dòng chữ hoặc hàng
cuối. Mode dùng recipe rõ: slide64–72px; center/iris/scale vẽ viền tạm;
unfold dựng mép + dịch64px; stagger từng child. Không scale/méo chữ. contentKind="visual" chỉ cho hình không chữ, không dùng để né kiểm tra
bảng/thẻ phụ. PaperImage giữ visual wipe; tay phác hình chính vẫn theo mục4.
Mọi mask/transform entrance kết thúc phải được gỡ, wrapper không co theo flex.
Kiểm tra cả giữa entrance và sau endFrame: không chỉ ảnh cuối cảnh. Nếu bảng phụ
quá cao, chia nhóm hàng có header lặp hoặc cảnh kế theo audio; không đặt height/
maxHeight/overflow hidden, không bỏ hàng/thu chữ. DOM guard áp cho chữ/card/phụ
cùng bảng chính; vượt vùng phụ đề thì reflow/chia cảnh. Không tắt guard.

Entrance phụ được phép opacity0→1 trong55% đầu duration của từng item; từ đó giữ opacity1.
Không blur/dim/flash/glitch/bounce/scale/xoay/skew chữ đã hiện.
Unfold của chữ/thẻ dùng dịch chuyển phẳng rồi đứng yên, chỉ hình không chữ mới có thể nghiêng; IdeaSwap đổi nguyên ý không trộn câu.

Mặc định emphasisPlan=[]. Tối đa1 cụm <=8 từ/cảnh, có lý do nội dung cụ thể,
InkEmphasis khớp phrase/kind/reason/timing. Từ4 cảnh chỉ tối đa ceil(.4*N)
cảnh có emphasis, không3 cảnh liên tiếp. Không “mỗi cảnh một cụm” hay tô cả
tiêu đề/đoạn/cột; không background/strong/SVG thủ công để né. ResultTable
focus/PaperComparison emphasis cũng theo ngân sách. Focus bằng viền nhỏ/màu
mực khi phù hợp. Word-highlight phụ đề là chức năng đồng bộ riêng.

## 6. Voice, captions, transition audio

TTS template: node src/templates/creative/illustrated-paper-clean/tts.mjs
videos/<slug>/script/script.json <slug>. Giữ provider/model/voice override,
.env/audio.txt; không thêm dịch vụ hay âm thầm đổi provider. Giữ voice-profile
và voice-direction, không chèn style-tag vào transcript. Cùng voice name không
bảo đảm mọi lần sinh y hệt; metadata thật ghi hash/script/provider/model/profile.
Voice có sẵn reuse, không --force/tạo metadata giả hoặc tự sinh lại giọng.

**Phân biệt chữ và số theo ngữ cảnh (Planner/Teller, Spec và QA).** Với
video mới, chuẩn hóa cách hiển thị trước khi chốt approved script. Từ phủ
định giữ nguyên chữ, ví dụ “Không có dữ liệu” và “không khác gì”. Chỉ dùng
`0` khi nói về giá trị số. Khi lời đọc nói “không chấm bốn” với nghĩa số
thập phân, hiển thị `0.4` trong nội dung trên màn hình và phụ đề. Ví dụ
“không chấm bốn, không khác gì” hiển thị “0.4, không khác gì”.
Giữ nguyên giá trị, dấu âm, dấu so sánh và đơn vị. Không thay hàng loạt từ
“không” hoặc sao chép cách Whisper viết số. Nếu cần phiên âm cho TTS, lưu
riêng đầu vào lời đọc. Phụ đề lấy chữ từ approved script đã chốt, STT chỉ
cấp mốc thời gian. Rà lại các cụm có cả số và từ phủ định trong bản dựng.

Captions lấy approved script, STT chỉ căn thời gian. Copy approvedScript.json
không đổi chữ, truyền chuỗi thoại đầy đủ vào IllustratedPaperLayout. Chạy tool
đóng gói (KHÔNG tự viết lại aligner hay chạy thẳng API để né bước kiểm tra):
node src/templates/creative/illustrated-paper-clean/transcribe.mjs <slug>
Tool này dùng đúng key trong .env hiện có, Groq model cấu hình trước; nếu lỗi
API HOẶC alignment chưa khớp thì thử model Groq độc lập còn lại đúng một lần:
whisper-large-v3-turbo ↔ whisper-large-v3; không lặp lại cùng model;
cuối cùng api.stt.ai CHỈ khi đã cấu hình key đó. Không retry vô hạn, không gửi
approved script làm prompt ép STT nói theo, không ghép vài transcript để ép pass.
Giữ nguyên giọng và nhà cung cấp. Nếu STT vẫn không xác minh được bản thu chưa duyệt, tự thử lại TTS theo docs/gen-video/common-pipeline.md và tiếp tục khi phụ đề đạt.

Aligner v2 chuẩn hóa tương đương hẹp: Std. Deviation ↔ Standard Deviation,
SmartPLS ↔ Smart PLS, Straight-lining ↔ straight lining; số đọc một chữ số,
phẩy/chấm và từng chữ số thập phân, âm/dương, phần trăm. Phụ đề vẫn giữ đúng
chữ/số/dấu/case của approved script, thời gian nằm trong khoảng STT thật.
Không dùng alias đoán như “máy ồ”=Bio, “trái”=chạy hay “giữa”=dưới; không
bỏ phủ định, số hoặc dấu so sánh để qua kiểm tra. “0 không?” ↔ “0,0” còn mơ hồ
thì retry, nếu vẫn không rõ phải nghe tại mốc diagnostics. Std đọc đầy đủ hợp lệ
không phải lý do tạo lại voice. Không nới ngưỡng hay sửa script để ép pass.

Giữ timeline.raw.json + timeline.caption-check.json; mọi lần thử và hash
script/audio nằm trong videos/<slug>/.work/stt/<run>/. Caption-check.status phải
passed, verbatim=true; running/failed/review_required không được dùng báo cáo
pass cũ. pronunciationVerified=false vẫn có nghĩa chưa kiểm chứng phát âm.
Nghe tên/thuật ngữ/số/corrections; nếu âm thanh sai thật thì sửa voice theo phạm
vi được phép, nếu STT sai thì xác nhận từ âm thanh, không thêm alias bừa bãi.

Nếu cần xuất module sau khi đã có timeline hợp lệ:
node src/templates/creative/illustrated-paper-clean/caption-align.mjs
videos/<slug>/public/timeline.json videos/<slug>/script/script.json
videos/<slug>/src/scenes/timelineData.ts
Từ3.8.3 chia hai lớp: scripts/transcription-core.mjs (API v1) chung xử lý
provider, kiểm tra timestamp, vòng thử có giới hạn và lưu kết quả. Profile riêng
caption-profile.mjs chọn aligner, thuật ngữ, retry-on-alignment và danh sách model
cho CHÍNH template này. Wrapper transcribe.mjs gọi core chung; không giữ một bản
provider/storage lớn riêng. Profile không sửa default chung, không tự đăng ký
vào mọi template. Các mẫu khác tiếp tục common aligner/provider behavior hiện có.

Tool riêng kiểm tra template.txt trước khi chạy: khác template hoặc thiếu lựa
chọn thì dừng, không gọi API/ghi output. Workflow host phải có core API v1; thiếu
hoặc sai version thì báo cập nhật WORKFLOW chung, không tự copy tool cũ/nới
kiểm tra. Không cài đè scripts/ từ gói template. Các mẫu cài sau chỉ opt-in
profile của CHÍNH chúng khi tài liệu của mẫu đó yêu cầu. Không dùng bản cũ từ
video/report, không sửa core chung để né một lỗi nội dung riêng.
Chỉ tắt subtitles khi được yêu cầu hoặc demo không lời, không để né kiểm tra.

PaperTimeline tự dựng PaperTransitionAudio theo audioPlan và audio.txt.
full/sfx cho phép cue có ích; music/voice-only cues=[]; template mặc định không
bật SFX nếu chưa chốt. Gain mặc định .12, tối đa .18, attack/release về0,
ngắn theo file thật, không cue mỗi phần tử. Không dùng soft-whoosh.wav tone180Hz,
tech-ping/cursor-click làm tiếng giấy; không tự sinh sin/noise để lấp thiếu.
Nếu không cue có ích, cues=[] + omissionReason hợp lệ. Giữ voice/music chung.
QA nghe nguồn và mix quanh cue, đo clipping/hum; không nói nghe sạch từ test số.

## 7. Cổng kiểm tra trước giao — không chỉ test vài component

Sau Spec và trước render:
node src/templates/creative/illustrated-paper-clean/audit-secondary.mjs videos/<slug>/spec.json
node src/templates/creative/illustrated-paper-clean/audit-video.mjs videos/<slug>

Công cụ thứ hai kiểm checksum runtime, plans, render mốc rủi ro của TẤT CẢ
cảnh: đầu/giữa/cuối, trước/trong/sau phác, trước/giữa/sau từng khối phụ.
Đọc report.json; failed>0 phải sửa source/spec video rồi chạy lại. Không tắt
guard, sửa thư viện chung hay giả report để hoàn tất. Render-checks-passed
chỉ là đã render qua checks, CHƯA phải bằng chứng đẹp hoặc audio đúng.

Mở xem frame thật: toàn canvas + crop100%, kiểm title/image/info opening,
hình chính rõ/đủ, hàng/cột/nhãn cuối, cỡ chữ, dấu Việt, không che/chồng/cắt,
các khối phụ khác kiểu có chủ đích, vùng phụ đề/watermark. Xem nhiều cảnh
cạnh nhau để kiểm thống nhất. Kiểm mask sau endFrame bằng đối chiếu hình gốc
không mask; custom cũ không được còn che nhãn. Lỗi phát hiện phải sửa nguồn
component/geometry và render lại, không che bằng hiệu ứng.

Spec/SceneBrief đầy đủ id,start,duration,contentKind,relation,layoutConcept,
illustrationKey,transition,transitionReason,ideaMotion,visualPlan,secondaryPlan,
emphasisPlan; results thêm numericEvidence; sketch thêm sketchReveal; AI bitmap
thêm generatedArtwork; opening thêm openingPlan. Timing khớp audio-derived
scenes và JSX. Không miễn guard bằng một chuỗi lý do tự viết.

Custom CSS/ảnh bitmap/âm thanh vẫn cần source + pixel/listening QA; không
hứa mọi AI không thể sai. Giao đúng video đã kiểm; QA ở .work/qa, output chỉ
MP4. Không tự sửa video cũ khi người dùng chỉ yêu cầu cập nhật template.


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


## Chuyển động dữ liệu và phụ đề CapCut

Khi lời thoại nêu số tăng/giảm, biểu đồ hoặc quan hệ giữa các biến, dùng
AnimatedNumber, AnimatedBars, AnimatedModel từ src/components/DataMotion.tsx.
Chọn dữ liệu đúng kịch bản và mốc chuyển động theo lời đọc; giữ vùng an toàn,
màu giấy/mực của template. Render cảnh động bằng capcut-render.mjs rồi đặt
vào timeline CapCut. Nội dung bên trong clip động thay đổi bằng render lại.
Phụ đề CapCut mặc định nhóm 3 từ, xuất hiện theo thời gian từng nhóm.
Đặt captionWords=1 hoặc captionWords=3 trong config/capcut.json để chọn
một từ hoặc ba từ mỗi lần. Các clip phụ đề dùng chữ đã duyệt và mốc STT.


## Minh họa chủ động và lý thuyết theo lời đọc

AI chủ động dựng biểu đồ, đồ thị, mô hình, bảng và tranh minh họa từ nội dung.
Chọn minh họa theo ý cần giải thích. Số liệu lấy từ kịch bản; dữ liệu tự đặt
để minh họa phải có nhãn “Số liệu minh họa”, không đóng vai kết quả thực tế.
Tất cả tài nguyên lưu trong public/ của chính video.

Nội dung lý thuyết chia thành các ý hoặc nhóm chữ ngắn. Nói tới cụm nào mới
hiện cụm đó, lấy mốc từ timeline từ-level; không hiện trước nội dung tiếp theo.
Ghi config/capcut.json theory=[{text,start,end},...] để xuất lớp Theory chỉnh
sửa được. Các khối nối tiếp không chồng thời gian. Tiêu đề cảnh chỉ ngắn gọn.
Nếu render bằng Remotion, dùng chính mốc lời đọc để mở từng khối trong clip.
Không đặt trước toàn bộ lời giải thích vào ảnh nền. Biểu đồ và đường nối cũng
phải chạy theo đoạn đang nói. Kiểm tra frame trước/trong/sau từng lần hiện chữ.
