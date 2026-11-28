# 06 — Actual Video Acceptance & Handoff

## 1. Non-Overwriting Acceptance Deliverables (Verified MP4 + `voice-only` Audio)

All original reference folders (`2026-11-25-du-lieu-sach-spss-van-fail`, `2026-11-25-spss-hay-smartpls`, `2026-11-24-chart-production-true`) were preserved untouched. Three new active-motion MP4 deliverables were built, visually verified, rendered, and audited with `ffprobe` + 24kHz float32 PCM correlation against `public/voice.mp3`:

| Video Deliverable | Template / Mode | Resolution & FPS | Duration | Size | `TEXT_QA` | Audio Streams | PCM `voice-only` Corr | Gate Status |
|---|---|---|---|---:|---|---:|---:|---|
| `videos/2026-11-25-du-lieu-sach-spss-van-fail-active/output/video.mp4` | `creative/synthetic` · `continuous-canvas` | `1080×1920` · `30fps` (`h264/aac`) | `222.600s` | `13.69 MB` | **PASS** (`2,837` obj / `191` frames / `font=OBSERVED`) | `1` | **`0.9977`** | **PASS** |
| `videos/2026-11-25-spss-hay-smartpls-active/output/video.mp4` | `creative/synthetic` · `continuous-canvas` | `1080×1920` · `30fps` (`h264/aac`) | `180.733s` | `11.62 MB` | **PASS** (`2,243` obj / `159` frames / `font=OBSERVED`) | `1` | **`0.9993`** | **PASS** |
| `videos/2026-11-24-chart-production-active/output/video.mp4` | `creative/template-chart` · `continuous-canvas` | `1080×1920` · `30fps` (`h264/aac`) | `81.500s` | `4.62 MB` | **PASS** (`171` obj / `13` frames / `font=OBSERVED`) | `1` | **`0.9978`** | **PASS** |

## 2. Visual Evidence Index (`reports/narration-driven-active-motion-restoration/evidence/`)
- **Video 1 (`du-lieu-sach-spss-van-fail-active`)**: `v1-149.7s-handoff.png` (clean non-overlapping transition), `v1-150.5s-pipeline.png` (clean mini-Sheet without tiny 9.54px text), `v1-159.8s-lens-travel.png` (mid-motion interpolated Lens travel).
- **Video 2 (`spss-hay-smartpls-active`)**: `v2-30s-no-empty.png` (zero empty gap), `v2-53.2s-morph-efa.png` (mid-flight 24-point smooth morph into EFA clusters), `v2-125s-gauge.png` (live mediation pulses + 2-stage diagnostic gauge), `v2-140s-no-empty.png` (zero empty gap on myth cards).
- **Video 3 (`chart-production-active`)**: `v3-19s-bars-brackets.png` (live `+14 đ` and `+29 đ` brackets), `v3-30s-hist-dots.png` (cascading dots + fixed single-line title & padded `60–80` badge), `v3-56s-table-scanner.png` (live column-highlight scanner synced to karaoke).

## 3. Environment Notes & Honest Limitations
- Interactive real-time audio/video playback was not performed in a GUI player in this headless environment; acceptance relies on direct Chromium keyframe inspection (`10` PNGs), Remotion `TEXT_QA` (`5,251` total text objects audited across `363` sampled frames with `font=OBSERVED`), `ffprobe` container/stream validation, and 24kHz PCM cross-correlation (`>= 0.9977`) confirming strict `voice-only` narration fidelity.
- No CapCut drafts were generated (MP4-first default respected).

