# 04 — Four-Template Acceptance (Chart, Model, Synthetic, Clear)

## 1. Verified Acceptance MP4 Deliverables (All `1080×1920`, `30fps`, `h264/aac`, `voice-only`)

| Template | Deliverable MP4 | Duration / Size | Audio Streams / PCM `voice-only` Corr | Primary Active Ratio (Subtitles Masked) | Max Stall (`>3.5s`) | Gate & `TEXT_QA` |
|---|---|---|---|---:|---:|---|
| **Chart** (`creative/template-chart`) | `videos/2026-11-26-chart-cinematic/output/video.mp4` | `23.500s` · `1.50 MB` | `1` · **`0.9939`** | **`76.1%`** (`PASS`) | **`0s`** (`0` stalls) | `GATES PASS` · `TEXT_QA PASS` (`170` obj / `13` frames / `font=OBSERVED`) |
| **Model** (`creative/research-model-intro-flow`) | `videos/2026-11-26-model-cinematic/output/video.mp4` | `19.700s` · `1.17 MB` | `1` · **`0.9974`** | **`76.3%`** (`PASS`) | **`0s`** (`0` stalls) | `GATES PASS` |
| **Synthetic** (`creative/synthetic`) | `videos/2026-11-26-synthetic-cinematic/output/video.mp4` | `17.500s` · `1.38 MB` | `1` · **`0.9975`** | **`79.4%`** (`PASS`) | **`0s`** (`0` stalls) | `GATES PASS` · `TEXT_QA PASS` (`119` obj / `13` frames / `font=OBSERVED`) |
| **Clear** (`creative/illustrated-paper-clean`) | `videos/2026-11-26-clear-cinematic/output/video.mp4` | `16.800s` · `0.60 MB` | `1` · **`0.9977`** | **`45.5%`** (`WARNING`* — minimalist ink linework) | **`0s`** (`0` stalls) | `GATES PASS` |

*\*Clear uses intentionally minimalist ink strokes (`#25352E` / `#BC623D` on crisp `#FFFDF8` paper), so per-interval changed-pixel area is smaller than filled charts/shapes, yet `maxStallSec = 0s` confirms continuous progression with zero stalls.*

## 2. Independent Visual Identity Preserved Across All 4 Templates
- **Chart**: Warm grid editorial paper (`ChartPaperBackdrop`), teal/ochre/coral data storytelling, `Times New Roman` + `Segoe UI`, live comparison brackets, cascading histogram dots, growth spline.
- **Model**: Warm ivory academic paper (`#F5F0DF`), `RMIF_PALETTE` + `IV`/`MED`/`DV` styling, progressive node & hypothesis construction (`H1/H2/H3`) with traveling causal signal pulses, zero idle node shake.
- **Synthetic**: Illustrated editorial canvas (`SyntheticPaperBackdrop`), active survey scanner, ticking deadline clock, smooth 24-point statistical morph, interpolated `Lens` pipeline travel.
- **Clear**: Crisp `#FFFDF8` minimalist paper, `#25352E` forest-charcoal ink, `#BC623D` terracotta accents, `#F3D99B` highlighter, `Segoe Print` / `Segoe UI`, `PaperFittedTag` + `PaperCaptions`.

## 3. Visual Evidence (`evidence/`)
- Before-fix overflow evidence: `before-bug1-node-overflow.png`, `before-bug2-badge-overflow.png`.
- After-fix verified stills: `after-bug1-chart-node.png`, `after-bug2-chart-badge.png`, `after-model-progress.png`, `after-synthetic-morph.png`, `after-clear-clean.png`.

## 4. Honest Environment Limitations
- Headless environment without GUI video player: acceptance verified via native-resolution Chromium stills, Remotion `TEXT_QA` (`font=OBSERVED`), `ffprobe` stream validation, 24kHz PCM cross-correlation (`>= 0.9939`), and ffmpeg 2fps primary-region motion analysis.
- Note on reference folders: the two earlier `2026-11-25-*` folders were no longer present in `videos/` at the start of this pass (only `.gitkeep` remained); their exact defects and narratives were reproduced directly in `2026-11-26-synthetic-cinematic` and verified in negative fixtures `CC01`–`CC06`.

