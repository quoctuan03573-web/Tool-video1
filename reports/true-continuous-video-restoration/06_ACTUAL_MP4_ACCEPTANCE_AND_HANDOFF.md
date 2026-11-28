# 06 – Actual MP4 Acceptance & Handoff

## 1. Verified Acceptance MP4 Deliverables (Non-Overwriting)

1. **Synthetic True Continuous MP4:**
   - Path: `videos/2026-11-24-giai-ma-cau-truc-du-lieu-true/output/video.mp4`
   - Specs: `1080×1920 @ 30fps | 91.433s | 9.94 MB | h264 | ffprobe PASS`
   - Render Performance: `total=129.32s` (`bundle=5.42s, render=121.93s [22.50 fps], mux=1.14s, verify=0.06s`) — faster than prior `143.18s`!
   - Audio Verification (`voice-only` narration-only, zero SFX): PCM correlation vs raw `public/voice.mp3` = **`0.998604`**, `rms_diff = 0.00518`, `extra_energy_seconds = []`.
   - Semantic Sync Verified via Chromium Stills: `syn_true_f255.png` (`8.5s` — subtitle highlights `"SPSS"` at the exact moment `SPSS Output` card builds bullet #1), `syn_true_f450.png` (`15.0s` — title condenses + cards peel up + `CẤU TRÚC DỮ LIỆU TIỀM ẨN` unfolds on `"nằm sâu bên trong"`).

2. **Chart True Continuous MP4:**
   - Path: `videos/2026-11-24-chart-production-true/output/video.mp4`
   - Specs: `1080×1920 @ 30fps | 85.067s | 5.06 MB | h264 | ffprobe PASS`
   - Render Performance: `total=173.25s` (`bundle=5.45s, render=166.12s [15.36 fps], mux=0.95s, verify=0.06s`) — faster than prior `177.26s`!
   - Audio Verification (`voice-only` narration-only, zero SFX): PCM correlation vs raw `public/voice.mp3` = **`0.998998`**, `rms_diff = 0.00731`, `extra_energy_seconds = []`.
   - Semantic Sync Verified via Chromium Stills: `chart_true_f450.png` (`15.0s` — ONLY Nhóm A `78` bar & KPI card built while narrator introduces Nhóm A), `chart_true_f810.png` (`27.0s` — Persistent Analytical Context Bar `Nhóm A: 78 · Nhóm B: 64 · Nhóm C: 49` docked cleanly during Bars → Histogram handoff).

## 2. Honest Observation Limits & Rollback

- **Observation Limits:** This environment does not play real-time video/audio directly to a speaker/screen; verification was performed via `ffprobe`, full-track PCM waveform correlation (`ffmpeg` 24kHz float32), targeted Chromium frame sequences at semantic timestamps, and live production workflow traces. Final subjective viewing/listening acceptance remains with the user.
- **Preserved Prior Videos:** `2026-11-24-giai-ma-cau-truc-du-lieu-stable` and `2026-11-24-chart-production-stable` were NOT overwritten.
- **Rollback:** Revert `scripts/production-quality-gates.mjs`, `scripts/engineering-knowledge.mjs`, `engineering-knowledge/known-issues.json`, and `engineering-knowledge/production-invariants.md`.

