> Phase 2B: start with docs/gen-video/compact-context.md. Load this full reference via design capability when needed; the progressive contract overrides eager full-read instructions below. No creative or QA rule is removed.

# Template Chart — AI Visual Storytelling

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


ID: `creative/template-chart`. Lệnh `/gen-video --template creative/template-chart`
vẫn dùng bình thường; đầu ra mặc định là dự án CapCut. Nguồn chính nằm trong
`load-templates/template-chart/`, không dùng thư mục template-chart ngoài dự án.

## Hợp đồng mặc định mới (schemaVersion 2)

Đây là ngôn ngữ thiết kế và hệ thống chất lượng, không phải danh mục scene để điền
chữ. AI quyết định hình thức diễn đạt theo ý nghĩa. Không bắt buộc dùng chart,
flowchart, card hay một số layout đặt tên trước. Các component chart cũ là công cụ
có thể dùng khi thích hợp; không phải ranh giới sáng tạo.

**Tự động đọc `docs/templates/creative/template-chart-visual-director.md` trước
Planner/Spec/Coder của mọi video mới dùng template này.**

Ba lớp tách biệt:

- `scene.narration.text`: lời đọc nguyên bản, metadata để đối chiếu; không tự render.
- Subtitle: timeline đã duyệt, phụ đề CapCut chỉnh sửa được và chia cụm theo ngữ cảnh.
- Visual Content: đối tượng, chuyển động, quan hệ và nhãn ngắn giúp hiểu lời đọc.

Không chuyển lời thuyết minh thành đoạn theory. `theory` mặc định vắng; nếu dùng,
chỉ là kết luận/từ khóa/thông tin bổ sung thực sự cần thiết. Không xóa hoặc rút gọn
narration/subtitle để đạt tiêu chí ít chữ. Công thức, thuật ngữ và trích dẫn chính
xác được giữ nguyên với `director.textExceptions` có target/kind/reason.

Không dựng giải thích bằng một câu chữ trên nền trống. Scene chữ thuần có chủ đích
được khai `director.textOnly` (opening/question/emphasis/breath + lý do), không dùng
để hợp thức hóa hàng loạt đoạn văn. Độ ngắn của chữ là định hướng biên tập, không
phải trần số từ; lint có heuristic và AI vẫn phải xem xét ý nghĩa.

## Visual Director và nguồn dữ liệu

Mỗi scene có `director.coreMeaning`, `visualIntent`, `rationale`, `beats`.
`visualIntent` là mô tả tự do, không phải enum mẫu. Beat có at/reveal/why: người xem
cần hiểu gì, đối tượng nào đến khi lời đọc nói đến ý đó, chuyển trạng thái nào có ý
nghĩa. Không đi từ câu hỏi “đặt đoạn văn này vào đâu?”.

`node scripts/template-chart-direct.mjs <slug>` đóng gói approved script, timeline
và source facts thành `config/visual-director-brief.json`. Đây là brief cho AI agent
đang chạy workflow, **không phải một dịch vụ AI khác hoặc script tự hiểu ngữ nghĩa**.
Agent viết `config/chart-plan.json`, và code scene riêng nếu cần. `--audit` kiểm tra
plan đã viết. Không thêm model/API key mới.

Facts khai `{id,label,value,unit?,decimals?,kind,synthetic?,source,quote?}`. `kind`
là measurement/correlation/causal/hypothesis/synthetic. Giữ trạng thái synthetic
riêng nếu một ví dụ giả định cũng cần biểu diễn quan hệ correlation/hypothesis.
Các số liệu phải lấy từ source facts hoặc câu trích nguyên văn của approved script.
Không phát minh kết quả nghiên cứu. `config/source-facts.json` là dữ liệu nguồn đã
đối chiếu trước khi lập hình, không sửa nguồn để làm plan pass.

Các đại lượng trong component/chart/table v2 tham chiếu `factRef` và phải khớp
value nguồn. Marker và dimension binding đọc trực tiếp fact; keyframe số liệu mới
tham chiếu fact đích. Chữ số thống kê tĩnh không có nguồn bị lint/runtime báo lỗi;
nhãn thang đo hoặc công thức cần giữ nguyên dùng exception có lý do.
`relation:causal` không được gán cho fact correlation/hypothesis.

Không còn footer/watermark bằng dòng “Số liệu minh họa” hoặc biến thể tự chèn.
`evidence` và facts vẫn lưu nguồn/trạng thái conceptual/synthetic/source trong
metadata. Nếu publication.audience=public và có dữ liệu giả định, khai
`publication.syntheticContext` ở narration, scene hoặc description. Context là
nội dung có ý nghĩa theo tình huống, không phải một watermark mặc định. Kênh
narration/scene được kiểm tra có thật; kênh description lưu publication-context.txt
để đi cùng khi xuất bản, không tự đăng lên nền tảng.

## Hai cách dựng không phụ thuộc danh sách scene

### Composition bằng primitive

Visual `type:composition`, `items:[]`, `stage:{height,nodes,flow?,gap?}`. Height là
đề xuất kích thước vùng, vẫn phải nằm trong safe area của canvas. Nodes có id/kind,
at/end/duration, layout và thuộc tính hình. Primitive gồm text, label, marker,
shape, path, line, arrow, connector, icon, image, SVG paths, group, container, mask.
Đó là công cụ đồ họa, không phải danh sách ý tưởng/kịch bản.

`layout` đề xuất x/y/width/height theo pixel hoặc `{fraction:0.5}` của vùng cha.
Có rightOf/leftOf/above/below/alignX/alignY/gap/anchor. Quan hệ layout cùng cấp;
connector có thể nối các node con khác nhánh theo id. Group lồng nhau tùy nhu cầu.
`flow` row/column/wrap chỉ là tiện ích, `free` giữ ý đồ bố cục gốc. Engine đo chữ,
giữ quan hệ, sửa đề xuất tràn/va chạm khi có chỗ; không kéo mọi composition về
hai layout cũ. Không đủ chỗ thì báo lỗi để AI đổi cách biểu đạt hoặc chia beat,
không thu chữ nhỏ hay giấu phần tràn.

Chồng lấn có chủ đích khai `overlapWith:[id]` + `overlapReason`. Dùng đúng cặp cần
chồng (ví dụ nét ghi trên tờ giấy), không whitelist tất cả. Container và nội dung
con là quan hệ bao chứa. SVG là danh sách path có cấu trúc, không nhúng HTML/script.
Image dùng src local tương đối với public/; icon lấy tên export của Lucide đã cài,
hoặc AI tự vẽ path/SVG mới. Không tải asset từ URL lúc render.

`tracks` gồm property/at/duration/to/ease. Thuộc tính x/y/width/height/scale/opacity/
rotate/draw/radius/value; to là số hoặc `{factRef}`. Width/height có thể ánh xạ
`binding:{property,factRef,domain:[min,max],range:[minPx,maxPx]}`. Giữ tỷ lệ và thang
đo có nghĩa; không dùng khoảng giá trị tùy tiện để phóng đại chênh lệch.
Enter fade/draw/pop/none, seek hai chiều có tính xác định. Children reflow theo
kích thước cha thay đổi. Connector route tránh đối tượng không liên quan.

### Component nguyên bản do AI viết

Nếu ý tưởng vượt ngôn ngữ JSON (mô phỏng mới, biến hình phức tạp, camera, shader…),
viết component trong `videos/<slug>/src/visuals/` và export `customVisuals` từ
`index.tsx`. Visual `type:custom` khai renderer (key tự do), description,
preferredHeight và items:[]; không phải đăng ký preset toàn hệ thống.

Root import registry local và truyền vào ChartComposition. Callback nhận
visual/scene/time/width/height/facts/previous. Dùng VisualStage, VisualObject,
TextBlock và DataText trong API công khai của template. Annotate bounding box,
graphic=true cho hình có ý nghĩa, khai đúng cặp overlap nếu cần. SVG/img/canvas/video
không có owner box sẽ fail. Tự viết code không được bỏ qua validation, đổi style
hoặc kéo file nguồn sang shared src/. Không eval code từ JSON.

Chuyển động dựa trên time/frame, không random không seed, Date.now hay network ở
runtime. Dùng factValue/DataText cho số liệu. Ví dụ EvidenceDial chỉ là code của
video demo, không phải dạng scene bắt buộc hoặc component mới phải lựa chọn.

## Design system, bố cục và khả năng đọc

Import trực tiếp tokens từ Illustrated Paper Clean: ink #25352E, accent #BC623D, Segoe UI/Arial. Chart dùng giấy ngà #FBF9F3
và vân nhẹ, đặt trên nền kem #F6EFDF. Không vẽ lưới nền thay thế. Typography phân cấp và
đo bằng Canvas sau font readiness; giữ nguyên từ tiếng Việt. Không break-all hoặc
thu font/cắt chữ để làm vừa.

Header, vùng hình và caption có khoảng cách bảo vệ. Caption ở vùng thấp riêng.
Một free stage có thể tổ chức nhiều đối tượng theo bố cục mới. Khi thật sự cần
nhiều visual, `scene.regions` nhận các đề xuất normalized x/y/width/height cho mỗi
visual và vẫn kiểm tra bounds/va chạm/sức chứa. Component cũ giữ auto layout; không
bắt free stage dùng các strategy của chart cũ.

Ưu tiên giữ đối tượng và đổi trạng thái trong cùng scene. `carryFrom` tiếp tục
hỗ trợ visual cùng loại từ cảnh liền trước; composition giữ vị trí các root node
cùng id qua carryDuration. Morph topology bất kỳ không tự suy ra: viết code
component riêng khi cần. Phải kiểm tra frame giữa chuyển động, không chỉ hai đầu.

Ảnh phác họa vẫn là lựa chọn mở đầu được ưu tiên khi phù hợp kịch bản/sở thích đã
chốt, nhưng không bắt mọi ý tưởng phải nhét vào cùng một ảnh hoặc layout cố định.

## Workflow tự động cho AI sau này

1. Setup/Teller/TTS/STT và approved caption theo workflow chung. Giữ cả narration
   và subtitle đầy đủ, đúng số/chữ, không thay bằng nhãn đồ họa.
2. Đọc Visual Director guide; tạo brief bằng template-chart-direct.mjs. Lập ý đồ
   hình ảnh cho từng beat; đối chiếu nguồn số liệu. Viết chart-plan.json v2.
3. Nếu cần viết hình mới: tạo src/visuals/index.tsx và các module local trước prepare.
4. `node scripts/template-chart.mjs <slug>` resolve cue, audit, tạo Root và edit plan.
   Không ghi đè code custom đã viết. Plan mới mặc định phải v2; `--legacy` chỉ để
   nhập lại plan cũ, không phải cách tránh yêu cầu visual-first.
5. `node scripts/template-chart-verify.mjs <slug>` kiểm tra cue/giữa motion, story
   audit, DOM bounds, nguyên văn bị chép, số liệu/nguồn và việc có hình có ý nghĩa.
   Lỗi phải sửa. Lưu report và ảnh trong .work/qa/chart, hash cả runtime dùng chung,
   source local/custom renderer và ảnh local. Sửa code/asset phải QA lại.
6. `node scripts/capcut-render.mjs <slug>` render các hình phức tạp thành clip hybrid
   strict mode; narration/subtitle/theory ngắn vẫn là lớp riêng trong CapCut.
7. `python -B scripts/capcut-draft.py <slug>` xuất dự án editable ở videos/<slug>,
   discovery junction trong videos/CapCut Drafts. Không tự render MP4 cuối nếu chưa
   được yêu cầu. Đồ họa nằm trong clip vẫn cần render lại clip nếu đổi data/code.
8. Xem hình thực, nghe khớp audio thật khi có TTS và kiểm tra app nếu có quyền.
   Không báo pixel-perfect native text chỉ từ QA trình duyệt.

Plan có cue `{phrase,occurrence?,edge?,offset?}` cho at/end/titleAt/labelAt, bao gồm
primitive/track/beat. Resolve bằng word timeline; thiếu/mơ hồ dừng. Segment-only
phải công khai độ gần đúng và rà lại cue, không giả làm word timing thật.

## Kiểm thử và demo

`node scripts/template-chart.mjs <slug-moi> --demo` chuẩn bị 9 ví dụ visual-first
khác cấu trúc, có một component nguyên bản local. Đây là fixture kiểm thử, không
phải danh mục các mẫu được phép dùng cho video mới.
Chạy verify và template-chart-preview.mjs để render 45 giây toàn bộ, không audio.
Demo có narration metadata/mốc tự soạn; không chứng minh TTS đã khớp. Có thể export
CapCut bằng capcut-render rồi `capcut-draft.py <slug> --silent-demo`, không tạo
caption approval giả. Nhánh này từ chối video có voice.mp3.

Kiểm tra: khái niệm trừu tượng; quy trình; hệ số; so sánh; liên hệ mô hình; tình huống
thực tế; lập luận dài; ví dụ→bảng; bảng→kết luận. Thêm unit tests cho source facts,
copy narration, source-less labels, causality, cue, layout tự do, overlap chủ đích,
binding và seek. Render toàn clip strict để kiểm tra mọi frame; sample QA không
thay thế full render. QA PNG/log chỉ giữ nội bộ .work/, output chỉ chứa MP4 giao.

Giới hạn phải nói rõ: guard không phải một mô hình hiểu ngữ nghĩa và không chứng
minh mọi hình sẽ đẹp/đúng ý; AI phải lập luận và xem lại. Graph quá dày, motion bất
khả thi, custom code không annotate hoặc typography native thay đổi có thể cần
sửa/test thêm. Không hứa “tự do vô hạn” về tài nguyên hay render tự thành công.


## Chuyển động có tiến triển và phụ đề

Mỗi hành động cần thay đổi điều người xem hiểu. Dùng các cue giữ đối tượng xuyên
cảnh, dựng dần, nhấn có chủ đích, đổi trạng thái và chuyển tiếp theo lời. Ghi
khoảng giữ để đọc trong director.holds với at/end/why. QA ghi rhythm.json gồm
các khoảng tĩnh từ 2,5 giây, số từ nói trong khoảng và các cue đã lập. Báo cáo
này gợi ý điều chỉnh, không ép cảnh phải chuyển động liên tục. Component riêng
khai visual.actions với at/duration/purpose để nêu rõ chuyển động dự kiến.

Dùng director.beats[].focus để đánh dấu lúc cần chuyển trọng tâm trong một
visual. Trường focus chứa visual ID, targets và tùy chọn duration. Khi resolve
các mốc phrase, engine chuyển focus thành cue hoạt động. Visual cũng có thể
khai focus trực tiếp, với targets rỗng để trở lại trạng thái đầy đủ. Camera
nhận scale/x/y theo cue, và vẫn qua kiểm tra giới hạn vùng. Tham chiếu
axesAt/thresholdAt để vẽ trục và mốc đúng lúc. Items và keyframes chọn ease
smooth, numberMotion chọn count/static/roll/morph tùy nội dung. Giữ mã biến
và mã năm dạng nhãn. Khi đổi một giá trị thống kê, xác minh nguồn của cả hai đầu.

Table nhận scan với row/at/duration để quét, focus để nhấn cột hoặc hàng,
và tableSteps với rows là thứ tự ID còn lại. Hàng bị loại thu lại trước khi
các hàng giữ lại dồn chỗ. Khi đổi thứ tự, hàng mờ qua điểm đổi để chữ dễ đọc.
Đổi bố cục nhiều hơn hoặc biến bảng thành chart qua composition hay module
local, giữ cùng factRef và đặt mốc theo lời. Primitive label có textPurpose
và attachesTo để đặt cạnh một đối tượng cùng cấp và theo vị trí của nó.

Plan v2 mặc định segment theo khoảng nghỉ, dấu câu, chiều rộng ước tính, thời
gian đọc và nhóm nghĩa. Các cụm thường từ 1 đến 5 từ. Khai subtitles.phrases
để giữ thuật ngữ cùng nhau, subtitles.keywords với text/color (teal hoặc amber)
để chọn điểm nhấn. Mode phrase hiện cả cụm, word hiện dần, karaoke chuyển màu
theo từ đang nói. Bản xem trước có fade nhẹ. CapCut tạo text segment native
đậm với style theo khoảng ký tự, thay trạng thái theo cue từ. Giữ nguyên chính
tả và timestamp đã duyệt. captionWords cũ chỉ áp dụng cho plan legacy.


### CapCut caption layers (2.1.4)

The comparison clips previously included burned-in captions as well as native editable captions. That caused duplicate text; multi-range styling was not established as the cause. For hybrid clips, set showSubtitles=false and subtitles=[] at BOTH selectComposition and renderMedia. Scene compositions default to captions off. The full preview may include captions. Never split a captioned preview into hybrid scene clips. Check actual rendered pixels in the subtitle band before publishing a draft. Native editable captions retain per-word style ranges.


## Verified pipeline changes — 2.3.0

Actual motion is checked from rendered PNGs in the illustration band, excluding title and caption bands. Small grayscale changes and repeated states are insufficient. The check accumulates changes since the last meaningful image state so a slowly drawn line is not missed just because individual samples are close together. Missing rendered samples fail the audit. Review actual-motion.json and the actual clip: pixel motion does not prove semantic or aesthetic quality. The story audit also flags long single-reveal explanations and camera-only still-image direction.

DataNumber receives previous/target text, the actual latest cue and duration from every bar/KPI/cell renderer. Rolling uses clipped digit reels, morph uses bounded glyph displacement, and count interpolation remains numeric and seek-safe. Static numbers and identifiers can stay exact.

One- and two-column tables that sort reserve side lanes: rows first separate, exchange ranks, then return, preserving font size. Wider tables retain spatial interpolation and require visual review of temporary crossings; use a custom composition or split the table if the exchange is not readable. Group changes interpolate coordinates, removal compacts rows. A table-to-chart transition can preserve primitive IDs and animate their bounds; a dedicated closed list of chart transformations is not imposed.

Compact content is centered using measured height. Unsafe carry paths use a sequential old-scene fade-out / new-scene fade-in, preventing a visible teleport into a protected zone. Safe carries retain shared-element interpolation.

Chart uses a flat warm cream base (#F6EFDF), matching the Synthetic base RGB in both rendered scenes and the native CapCut backing layer. No changes are made to the reference template. Captions retain Times New Roman Bold; native word reveal keeps the full text footprint with future word styles transparent, matching preview layout.

Run Node/Vitest regressions and tests/actual-motion.test.py with a videos/<slug>/.work output directory. Full acceptance also requires render inspection. Offline word-chunk TTS in the proof video is only a controlled caption timing test; it is not the production voice quality or a substitute for approved TTS/transcription.

## Optional Continuous Canvas Creative Motion

Read docs/gen-video/continuous-workspace.md only when this mode is selected. Orchestration is distinct from style. Existing projects retain scene-based behavior and transitions. The shared scalar/lifecycle engine supports stable object IDs and absolute updates; use template-specific SVG/data renderers, active primary construction/interactions, measured titles and native-caption safe regions. Keep source values/provenance. Common prepare, verify, capcut-render and capcut-draft entries route selected continuous workspaces to actual adapters. Factory scaffolds require authored custom renderers/caption adapters and verified readiness, not only a capability name.

## Chart header: no auxiliary corner statistic

Do not render or author a top-right metric/stat badge in Chart titles (for example +42 điểm (+100%)). The chart-headline grammar ignores legacy metricStat props and reserves no empty row for them. Keep the main heading and meaningful values inside the chart itself. This applies to future Chart generations and rerenders.
