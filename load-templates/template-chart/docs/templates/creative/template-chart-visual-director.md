# AI Visual Director — Template Chart

## Cảnh mở đầu theo phong cách tranh giấy

Mọi video có lời đọc mở bằng tiêu đề ngắn căn giữa phía trên một hình minh họa chủ đạo. Hình xuất hiện trong giây đầu và dẫn vào chính tình huống hoặc câu hỏi đầu tiên của lời kể. Có thể vẽ người, vật, hiện tượng hoặc một nhóm vật thể. Dùng tranh tĩnh, SVG hoặc chuyển động như vẽ dần, mở, tách hay biến đổi theo lời đọc. Giữ bố cục thoáng và một điểm nhìn rõ như Illustrated Paper Clean. Tiêu đề, icon trang trí, bảng và biểu đồ đứng riêng không thay cho tranh mở đầu.

Storyboard ghi rõ chủ thể, hành động hoặc tình huống và cách hình dẫn vào ý tiếp theo. Dùng artwork local hoặc composition với asset minh họa; Synthetic cũng có thể dùng cảnh diễn bằng vật thể có objectKind/assetId. Kiểm tra khung mở đầu thực tế và đoạn chuyển vào nội dung. Cảnh sau mới triển khai bảng, biểu đồ hoặc tương tác theo thế mạnh của template.


## Required generation contract — 2.3.0

- Opening: a centered headline ABOVE a real local paper/sketch illustration asset; no left-aligned opening title, no icon-only substitute. Runtime centers the first title; production story audit requires the illustration.
- Plan progressive states against actual audio cues BEFORE coding. For each explained idea, name the initial state, the change that teaches something, the spoken trigger and the resulting state. Reveal -> compare/highlight -> update/filter/group -> hand off is an example, not a fixed recipe. Compose primitives or write a local component when necessary.
- Default cue motion: about 0.25–0.55 seconds for a reveal/focus, 0.45–0.9 seconds for a numeric/layout transformation, smooth easing. Adjust to speech and reading needs; do not slow every entrance, stretch a fade over the whole sentence, or reveal an entire chart then abandon it.
- Do not force continuous wiggles. Keep useful objects and transform them for the next explanation. An axis builds, a named series grows on its cue, a reference draws when discussed, then focus/value/state changes follow the argument. Numbers, labels and data must not appear ahead of speech.
- Rhythm is now a blocking QA check: an unexplained stationary gap >=2.5s containing >=4 spoken words fails STATIC_NARRATION_GAP. Repair actual rendered motion or declare a specific reading/observation hold with at/end/why. A generic "clean layout" or "keep stable" excuse is not an acceptable hold. Do not fake cue/action metadata for a static render.
- Subtitles: Times New Roman Bold (700), exact approved wording, adaptive phrase lengths and per-word highlighting. Preview uses Times New Roman; CapCut uses a local per-video copy of Windows timesbd.ttf. Missing font is an export error, never a silent fallback. Never bake subtitles into the hybrid visual clips.
- Completion requires measured layout AND rhythm checks, inspection of multiple frames/clip playback, and a synced package/runtime version. A static screenshot or a file-copy success alone does not prove motion quality. Report remaining gaps honestly.


Áp dụng tự động cho mọi /gen-video chọn creative/template-chart. Đây là trách
nhiệm của AI agent đang làm video, không phải một danh sách preset để điền chữ.
Đọc cùng template-chart.md và pipeline audio/caption hiện có.

## Đi từ nghĩa đến hình (Example-First Storytelling)

> Với mỗi ý narration, trước khi chọn table/chart, hãy tự hỏi: có thể minh họa bằng một ví dụ trực quan, tình huống, object interaction hoặc visual metaphor nào không?

Không mặc định đi theo chuỗi khô cứng **Title → Table/Chart → Conclusion**. Hãy ưu tiên:

**Visual example / situation → Transformation / explanation → Table/Chart/KPI summary**

- **Bước 1 (Visual example / situation)**: đưa ra ví dụ trực quan (bảng mini, thẻ khảo sát, nhóm đối tượng, primitive scene) để người xem hiểu ngay tình huống.
- **Bước 2 (Transformation / explanation)**: quét (`scan`), highlight lỗi, lọc/loại dòng (`tableSteps` tự reflow), gom nhóm (`grouping` / `keyframes.group`), hoặc biến đổi trạng thái.
- **Bước 3 (Table/Chart/KPI summary)**: chốt lại bằng thanh tổng kết (`visual.summary`), KPI, hoặc chuyển tiếp mượt (`carryFrom` cùng cảnh hoặc liên cảnh) sang biểu đồ/bảng kết quả.

Cho mỗi ý, tự trả lời:

1. Người xem cần hiểu quan hệ, biến đổi, đối chiếu hay khái niệm nào?
2. Hình thức thị giác nào làm ý đó dễ hiểu hơn việc đọc lại câu?
3. Có thể dùng trạng thái không gian/chuyển động/đối tượng nào để giải thích?
4. Những nhãn/số/công thức nào không thể thiếu? Bỏ chữ lặp nội dung đã có trong hình.
5. Số liệu lấy từ đâu? Đang biểu diễn liên hệ, giả thuyết hay bằng chứng nhân quả?
6. Những đối tượng nào giữ lại để ý sau nối tiếp ý trước?
7. Chính xác từ/cụm nào trong audio kích hoạt mỗi thay đổi?

Nghĩ ra hình phù hợp trước, sau đó mới chọn công cụ. Bar/line/table/model là một
phần của toolkit. Icon/shape/path/mask/group/image, mô phỏng tự viết hay một cách
biểu đạt chưa có tên đều hợp lệ nếu giúp hiểu nội dung và qua QA.

Ví dụ câu “Thiết kế bảng hỏi cần rõ nghĩa, chọn đúng đối tượng khảo sát và kiểm tra
độ tin cậy”: có thể dùng ba biểu tượng, nhưng không bắt buộc. Cũng có thể giữ một
đối tượng khảo sát thay đổi trạng thái, kể một tình huống, hoặc diễn tả mối quan hệ
khác phù hợp. Không chép câu này thành đoạn chữ dưới một hình trang trí.

## Viết plan

Mặc định schemaVersion=2. Ghi full lời đọc từng scene ở narration.text để audit,
nhưng không đưa trường này vào TextBlock. Caption lấy nguyên approved timeline
riêng. Viết director gồm coreMeaning, visualIntent, rationale và beats:

```json
{"coreMeaning":"Khảo sát cần được chuẩn bị từ đầu",
 "visualIntent":"Ý tưởng thị giác do AI đề xuất, không cần tên mẫu",
 "rationale":"Hình và sự thay đổi giúp giải thích quan hệ nào",
 "beats":[{"at":{"phrase":"rõ nghĩa"},"reveal":["questionnaire"],"why":"Đưa nghĩa câu hỏi vào trọng tâm"}]}
```

Beat targets là id visual hoặc primitive. Tên/rationale không được viết cho có;
đối tượng thực trong render phải giải thích đúng ý. Chia một lập luận dài thành
những thay đổi thị giác ngắn. Không dùng cảnh chỉ một đoạn văn làm fallback.
Scene chữ có chủ đích phải có textOnly purpose/reason; không lạm dụng exception.

## Dựng bất kỳ hình thức cần thiết

- JSON composition: tự đặt nhóm lồng nhau, đề xuất vùng và quan hệ như rightOf,
  below, alignX, flow nếu tiện. Engine đo chữ và giải constraints; không viết tọa
  độ để né safe area. Cặp overlap phải nêu rõ lý do, không disable guard toàn scene.
- Ý tưởng chưa biểu diễn tốt bằng primitives: viết một React/Remotion component
  local mới, đăng ký key tự do trong src/visuals/index.tsx. Dùng VisualObject để
  khai bbox và graphic=true, TextBlock/DataText để chữ đo thật và số bám nguồn.
  Không được biến registry custom thành một danh sách scene mới mà AI chỉ được chọn.
- Đổi hình thức có thể đòi hỏi thêm logic ở component local; chỉ đưa vào toolkit
  khi thật sự dùng chung. Không sửa thư viện template mỗi lần làm một video.

Không fake screenshot kết quả phần mềm. Nếu cần ảnh nhân vật/vật thể, dùng asset
được cấp hoặc công cụ tạo ảnh thực; không nói đã tạo ảnh khi chỉ dựng hình khối.
Nhập ảnh local và giữ đúng nguồn trong public của video.

## Dữ liệu và provenance

Tách việc chốt dữ liệu nguồn khỏi lập hình. source-facts.json nhận các giá trị đã
đối chiếu với approved script/tài liệu. Plan tham chiếu facts; không sửa nguồn chỉ
để qua kiểm tra. Với số viết bằng chữ, đối chiếu thực rồi ghi fact rõ ràng; không
đoán từ phát âm TTS. Ngưỡng, đơn vị, dấu âm và tỷ lệ phải giữ nguyên nghĩa.

Dữ liệu giả định lưu synthetic, audience=demo/internal hoặc có contextual disclosure
khi public. Không tự chèn watermark mặc định vào bất cứ góc nào. Correlation không
trở thành causal vì AI chọn một mũi tên đẹp. Có thể vẽ giả thuyết nhưng phải ghi đúng
trạng thái giả thuyết trong metadata và lời giải thích.

## Tự kiểm tra trước khi gọi render

- Nếu bỏ audio, hình đang giải thích điều gì, hay chỉ là trang trí cạnh đoạn chữ?
- Có toàn câu lời đọc/phụ đề bị sao chép vào nội dung hình không?
- Có thông tin tương lai hiện trước cue không?
- Độ dài, vị trí, chuyển động và hướng mũi tên có trung thành dữ liệu không?
- Chữ có thực sự cần, hay đang lấp khoảng trống?
- Có phải một cảnh chỉ chữ do lười dựng, hoặc một chart được chọn chỉ vì có sẵn?
- Có giữ được đối tượng để nối ý mà không đổi toàn cảnh liên tục?
- Mọi tài nguyên/code/log/cache thuộc videos/<slug> chưa?

Sau đó chạy audit/verify và xem ảnh/clip thật. Khi layout không fit, đổi cách biểu
đạt, chia beat, dựng component tốt hơn hoặc sửa constraints. Không giảm font hoặc
tắt guard để báo đạt. Giữ captions/narration nguyên bản dù thay đổi visual content.

Ví dụ minh họa trong gói chỉ dùng để hiểu API và kiểm thử. Video mới không được
copy cả 9 scene rồi thay chữ. Sự sáng tạo nằm ở reasoning và code của AI, còn
pipeline cung cấp ngôn ngữ đồ họa, dữ liệu nguồn, design system và kiểm tra chất lượng.


## Nhịp hình ảnh, Micro-Beats, Data Motion và Continuity

- **Micro-beats (0.35–0.8s)**: mỗi cảnh giải thích cần chuỗi hành động `reveal → highlight → transform → compare → resolve`. Reveal nhỏ khoảng `0.2–0.45s`, nhấn mạnh `0.2–0.35s`, biến đổi/reflow `0.35–0.7s`.
- **Animated Tables**: dùng `scan` (khung quét + kính lúp), `tableSteps` (loại bỏ dòng lỗi với hiệu ứng gạch/trượt ra và tự động reflow các dòng sạch còn lại), và `summary` (thẻ chốt kết quả ở đáy bảng).
- **Data Motion (`numberMotion`)**: chọn kiểu chuyển động số phù hợp ngữ cảnh: `count` (đếm tăng/giảm có nhịp pop), `roll` (cuộn chữ số), `morph` (biến đổi giá trị cũ sang mới), `pulse` (nhấn mạnh ngưỡng/cảnh báo), `emerge` (số kết quả trồi lên từ dữ liệu thành phần), hoặc `static` (cho mã biến/năm).
- **Continuity (`carryFrom`)**: ưu tiên giữ mạch thị giác giữa các visual trong cùng cảnh hoặc giữa các cảnh kế tiếp (`carryFrom` hỗ trợ cả cùng loại và khác loại như `table → bars`, `grouping → table`, `bars → number`).

Với một đoạn giải thích, lên chuỗi trạng thái của đối tượng đang dùng. Ví dụ,
bảng được điền, ô bất thường được phát hiện, hàng bị loại, hàng còn lại dồn chỗ.
Điều chỉnh chuỗi theo kịch bản thực. Chọn hold để đọc, focus để hướng chú ý,
và giữ vật thể qua ranh giới cảnh khi nó còn phục vụ ý tiếp theo. Dùng
director.beats[].focus và visual.actions để QA đối chiếu lời và hành động.
Đọc rhythm.json cùng clip để sửa đoạn nói dài mà hình chưa có tiến triển.

Đặt nhãn theo chức năng và gắn với đối tượng bằng attachesTo trong bố cục
primitive, hoặc bằng quan hệ hình học trong module riêng. Chỉ thêm tiêu đề
phụ khi nó giúp định vị ý mới. Chọn vài từ khóa quan trọng và thuật ngữ không
nên tách trong subtitles.keywords và subtitles.phrases. Caption lấy đủ lời
đã duyệt và không trộn với nhãn minh họa.


## Verified pipeline changes — 2.3.0

Actual motion is checked from rendered PNGs in the illustration band, excluding title and caption bands. Small grayscale changes and repeated states are insufficient. The check accumulates changes since the last meaningful image state so a slowly drawn line is not missed just because individual samples are close together. Missing rendered samples fail the audit. Review actual-motion.json and the actual clip: pixel motion does not prove semantic or aesthetic quality. The story audit also flags long single-reveal explanations and camera-only still-image direction.

DataNumber receives previous/target text, the actual latest cue and duration from every bar/KPI/cell renderer. Rolling uses clipped digit reels, morph uses bounded glyph displacement, and count interpolation remains numeric and seek-safe. Static numbers and identifiers can stay exact.

One- and two-column tables that sort reserve side lanes: rows first separate, exchange ranks, then return, preserving font size. Wider tables retain spatial interpolation and require visual review of temporary crossings; use a custom composition or split the table if the exchange is not readable. Group changes interpolate coordinates, removal compacts rows. A table-to-chart transition can preserve primitive IDs and animate their bounds; a dedicated closed list of chart transformations is not imposed.

Compact content is centered using measured height. Unsafe carry paths use a sequential old-scene fade-out / new-scene fade-in, preventing a visible teleport into a protected zone. Safe carries retain shared-element interpolation.

Paper now directly reuses PAPER_COLORS.paper from Illustrated Paper Clean (#FFFDF8). That reference is flat and has no texture/grid. No changes are made to the reference template. Captions retain Times New Roman Bold; native word reveal keeps the full text footprint with future word styles transparent, matching preview layout.

Run Node/Vitest regressions and tests/actual-motion.test.py with a videos/<slug>/.work output directory. Full acceptance also requires render inspection. Offline word-chunk TTS in the proof video is only a controlled caption timing test; it is not the production voice quality or a substitute for approved TTS/transcription.

## Minh họa SVG và chuyển cảnh

Khi dữ liệu cần hình minh họa riêng, tạo config/chart-assets.json gồm các spec SVG của Synthetic: id, viewBox, layers và shapes. Mỗi shape dùng fill/stroke theo token paper, ink, teal, blue, amber, accent hoặc none. Prepare kiểm định SVG và ghi public/chart-assets/<id>.svg. Dùng đường dẫn chart-assets/<id>.svg cho artwork hoặc primitive image; dùng tracks để gắn chuyển động vào lời đọc. Gắn từng nhịp minh họa với nguồn số liệu và hình đang thay đổi.

Scene sau có thể khai transition với kind reveal hoặc dissolve và duration theo giây (tối đa 1.2). Chuyển cảnh nằm ở đầu clip hình của scene đến, giữ chung nền giấy. Phụ đề và audio vẫn xuất thành track riêng. Hãy xem frame đầu, giữa và cuối chuyển cảnh trước khi duyệt.

## Optional Continuous Canvas Creative Motion

Read docs/gen-video/continuous-workspace.md only when this mode is selected. Orchestration is distinct from style. Existing projects retain scene-based behavior and transitions. The shared scalar/lifecycle engine supports stable object IDs and absolute updates; use template-specific SVG/data renderers, active primary construction/interactions, measured titles and native-caption safe regions. Keep source values/provenance. Common prepare, verify, capcut-render and capcut-draft entries route selected continuous workspaces to actual adapters. Factory scaffolds require authored custom renderers/caption adapters and verified readiness, not only a capability name.
