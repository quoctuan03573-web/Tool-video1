# Catalog chuyển động hiện hành — 3.11.0

Đọc generation-contract.md và canonical doc trước khi dựng. Chỉ áp dụng template
này. Giữ mở đầu title giữa → ảnh lớn giữa → thông tin dưới, main hand, dữ liệu,
caption/voice, vùng an toàn. Không dùng video cũ làm quy tắc.

## Chuyển trang do PaperTimeline dựng

| API | Hành vi | Quan hệ |
| --- | --- | --- |
| fade, wipe-left/right/up/down | Quét trang theo hướng, giữ chữ rõ | Tiếp nối/so sánh |
| slide-up/down/left/right | Trượt trang | next-step/previous-step/continuation |
| page-left/right/up/down | Lật quanh mép; page-up lật từ dưới lên | new-chapter/previous-step |
| roll-up/down | Cuộn mép rồi rút trang | new-chapter/contrast |
| peel-top-right/bottom-left | Bóc góc để lộ trang mới | new-chapter/contrast/previous-step |

Từ4 cảnh >=2 họ, đổi hướng không thêm họ; thường2–4 kiểu theo nội dung.
Page+roll+peel tổng<=ceil(nửa ranh giới), không3 liên tiếp. Thường18–24 frame,
không>1/3 cảnh. Không trừ overlap khỏi audio. Không clone timeline, bọc entrance
trang lần hai hoặc chèn SFX mỗi đối tượng. Giữ audioPlan hiện hành.

## Entrance phụ thực sự khác nhau, không cắt/méo chữ

Dùng IdeaReveal(revealId,role,mode,startFrame,durationFrames) khớp secondaryPlan.
contentKind="text" mặc định cho thẻ/chữ/bảng. Các mode sau là alias tương thích:

| Mode API | Recipe thực trên chữ/thẻ | Họ được tính |
| --- | --- | --- |
| fade, slide-left, wipe-left | Trượt từ phải64px + entrance opacity | slide |
| slide-right, wipe-right | Trượt từ trái64px + entrance opacity | slide |
| rise, slide-up, wipe-up, pop-up | Nâng từ dưới72px, không bounce/scale | slide |
| slide-down, wipe-down | Từ trên72px | slide |
| corner-reveal, reveal-diagonal | Chéo56×48px nguyên khối | slide |
| scale, reveal-center, iris-reveal | Chữ giữ kích thước/vị trí, viền tạm được vẽ | outline |
| unfold-down, unfold-right | Dịch phẳng64px và dựng mép trên/trái; unfold-down đi từ dưới lên | edge |
| line-reveal | Dựng đường mép trên, chữ vào nguyên khối | edge |
| stagger | Nhiều child lần lượt trượt lên, không một wrapper giả list | stagger |
| instant | Marker ngắn; cấm cả thẻ/đoạn | static, không tính đa dạng |

Opacity chỉ tăng0→1 trong55% đầu entrance của từng item, sau đó giữ1; không dim chữ đã
hiện/blur/glitch/flash. Chữ luôn nguyên khối, integer-pixel translation; không
mask/scale/perspective/rotate/skew chữ. Viền trang trí tạm nằm mép, không tô
highlight hay phủ đường dữ liệu. Kết thúc xóa transform/viền tạm hoàn toàn.
contentKind="visual" chỉ hình không chữ: giữ catalog visual mask/scale riêng;
không gắn visual cho bảng/thẻ để né readability. Main SketchReveal không đổi.

Cả video VÀ thân bài: 3–5 khối cần>=2 họ;6–7>=3;8–11>=4;>=12>=5. 5–7 khối mỗi họ<=60%,
không4 liên tiếp; từ8 khối mỗi họ<=40%,không3 liên tiếp. Alias đổi hướng/tên không thêm họ: scale+iris+center đều outline.
Không dùng một kiểu note/rise xuyên video. Chọn theo nội dung: giải thích nối
sơ đồ→slide, insight→outline, ghi chú→edge, danh sách→stagger. Không luân phiên
máy móc hoặc thêm nội dung thừa để đủ quota. Thường24–36frame,list30–48,min12.

Ví dụ ba thẻ thật dùng một stagger itemCount=3 với ba children. Không để ba
thẻ hiện sẵn rồi chỉ animate CTA. Mọi wrapper luôn mount và tựẩn trước start.
Không bao hình chính thêm entrance phụ, không phác lại từng nhãn của hình.

## Khoảng trống khi đang vào khung

Khối chữ phải không che khối trước cả lúc entrance. unfold-down dựng mép trên
nhưng đưa chữ từ dưới lên để giữ vùng đọc trước đó. slide-down/wipe-down từ trên
cần chừa>=80px giữa khối trước và khối mới; không đủ thì chọn slide/outline/edge
khác. Trượt ngang64px nằm trong lề72px, không cắt viền ở mép canvas. Runtime
kiểm cả card/text đang chuyển động, không chỉ sau endFrame.

## Kiểm chứng

Chạy audit-secondary.mjs rồi audit-video.mjs. Đối chiếu plan với JSX và style
render thật. Xem start-1,start+1,1/4,giữa,sauend và clip thực, không chỉ cuối
cảnh. Kiểm đủ bảng/nhãn/phụ đề và seek ngược. Giữ selective emphasis/caption
checks theo canonical doc, không coi frame đẹp là chứng minh phát âm.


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
