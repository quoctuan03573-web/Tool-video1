# 01 – Confirmed Root Causes

## 1. Synthetic Global Timeline Compression (`2.17x` Fast-Forward — Confirmed)

- **Location:** `videos/2026-11-24-giai-ma-cau-truc-du-lieu-stable/src/Video.tsx` (line 77)
- **Root Cause:** `const t = (realT / dur) * 198.5;` compressed a stale `198.5s` visual storyboard into a `91.41s` audio track (`2,743` frames @ `30fps`), running all animations at **`2.17×` speed** while `AcademicKaraokeSubtitle` ran on `1.0×` `realT`. A `1.5s` animation lasted only `0.69s` on the MP4, causing rapid visual-narration drift and fast-forward feel.

## 2. Chart Percentage-Based Phase Timing (`dur * 0.20..0.84` — Confirmed)

- **Location:** `videos/2026-11-24-chart-production-stable/src/Video.tsx` (lines 89–93)
- **Root Cause:** Phase boundaries were computed as arbitrary percentages of total duration (`b1 = dur * 0.20 = 17.0s`, `b2 = 30.6s`, `b3 = 44.2s`, `b4 = 57.8s`, `b5 = 71.4s`) instead of real narration alignment. Because the narrator actually speaks about Group B (`16.92–21.58s`) and Group C (`21.58–24.54s`) after `17.0s`, the Bar Chart vanished mid-explanation!

## 3. Chart Crossfade Slideshow Behavior (`layerAlpha` — Confirmed)

- **Location:** `videos/2026-11-24-chart-production-stable/src/Video.tsx` (lines 95–99)
- **Root Cause:** All 6 stages used a uniform opacity crossfade (`layerAlpha`) between independent layouts with no persistent series/dataset context bar, making the video feel like crossfaded slides on a shared backdrop rather than continuous data storytelling.

## 4. Audio SFX & Chart "Beep/Tut" Investigation (Confirmed vs. Audited)

- **Synthetic Unauthorized SFX (Confirmed):** `2026-11-24-giai-ma-cau-truc-du-lieu-stable` carried `audio.txt = sfx` and 14 hardcoded `SFX_CUES` playing `assets/creative/sfx/tech-ping.wav` and `cursor-click.wav` via `<Audio>` tags.
- **Chart Audio Pipeline Audit (Verified):**
  - Grep across `src/templates/creative/template-chart/*.tsx` and `videos/2026-11-24-chart-production-stable/src/*.tsx` confirmed **zero** `<Audio>`, `sfx`, `ping`, `click`, or `.wav` references.
  - Direct PCM waveform comparison (`ffmpeg` 24kHz mono float32) between raw `videos/2026-11-24-chart-production-stable/public/voice.mp3` and final `output/video.mp4` measured **`correlation = 0.998998`**, `rms_voice_mp3 = 0.16302`, `rms_mp4_aac = 0.16236`, and **`ANOMALY_WINDOWS_EXTRA_ENERGY: []`** (zero 1-second windows with extra audio energy in the MP4).
  - **Conclusion:** Neither Remotion nor FFmpeg muxing added any beep/SFX to Chart; the 14 `tech-ping.wav` / `cursor-click.wav` transition sounds came from Synthetic's `SFX_CUES`, and any subtle non-speech artifact in Chart would originate solely in raw Gemini TTS speech synthesis. Both restored `-true` deliverables strictly enforce `voice-only` narration-only output.

