# 04 — Four-Template MP4 Acceptance

## 1. Verified Acceptance MP4 Deliverables (`1080×1920`, `30fps`, `h264/aac`, `voice-only`)

| Template | Final MP4 Path | Duration / Size | Title Font Verified | Primary Active Ratio (Subtitles Masked) | Max Stall (`>3.5s`) | Gate & `TEXT_QA` |
|---|---|---:|---|---:|---:|---|
| **Chart** (`creative/template-chart`) | `videos/2026-11-26-chart-cinematic/output/video.mp4` | `23.500s` · `1.50 MB` | `Times New Roman` (`OBSERVED`) | **`76.1%`** (`PASS`) | **`0s`** | `GATES PASS` · `TEXT_QA PASS` (`170` obj) |
| **Model** (`creative/research-model-intro-flow`) | `videos/2026-11-26-model-cinematic/output/video.mp4` | `19.700s` · `1.17 MB` | `Times New Roman` | **`76.3%`** (`PASS`) | **`0s`** | `GATES PASS` |
| **Synthetic** (`creative/synthetic`) | `videos/2026-11-26-synthetic-cinematic/output/video.mp4` | `17.500s` · `1.38 MB` | `Times New Roman` (`OBSERVED`) | **`79.4%`** (`PASS`) | **`0s`** | `GATES PASS` · `TEXT_QA PASS` (`119` obj) |
| **Illustrated Paper Clean (Clear)** (`creative/illustrated-paper-clean`) | `videos/2026-11-26-clear-refined/output/video.mp4` | `16.800s` · `0.65 MB` | **`TimesNewRomanPS-BoldMT`** (`OBSERVED`) | **`87.9%`** (`PASS`) | **`0s`** | `GATES PASS` · `TEXT_QA PASS` (`136` obj · `47` containment pairs) |

*(Original `videos/2026-11-26-clear-cinematic/output/video.mp4` preserved untouched for before/after comparison.)*

## 2. Visual Evidence (`evidence/`)
- `evidence/before-clear-handwritten-title.png` (before: `Segoe Print` handwritten heading)
- `evidence/after-clear-times-new-roman.png` (after: native `TimesNewRomanPS-BoldMT` choreographed heading + active Alpha/EFA/OLS ink graphics)

## 3. Honest Limitations
- Headless environment without interactive GUI video playback; verification relies on Chromium native-resolution stills, CDP font face observation, `ffprobe` decode checks, 24kHz PCM `voice-only` correlation (`>= 0.9939`), and ffmpeg 2fps primary-region motion analysis.

