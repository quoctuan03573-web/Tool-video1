# 04 – Audio Policy & Verification

## 1. System-Wide Narration-Only Default (`voice-only`)

- **Default Policy:** Every new video and template defaults strictly to **narration-only (`voice-only`)** — zero `tech-ping.wav`, `cursor-click.wav`, `paper-turn.wav`, whooshes, or BGM unless explicitly requested by the user for the current job.
- **Runtime Enforcement (`scripts/production-quality-gates.mjs` `v1.2.0`):**
  - `audio-policy-qa` automatically inspects `audio.txt` and `src/Video.tsx` inside `scripts/video.mjs --check` and `--render`.
  - Any reference to `SFX_CUES`, `tech-ping.wav`, `cursor-click.wav`, `paper-turn.wav`, or extra `<Audio>` tags when `audioMode === 'voice-only'` fails closed with `UNAUTHORIZED_SFX_IN_NARRATION_ONLY_JOB`.
  - Explicit `--audio=sfx` / `audio.txt = sfx` overrides remain supported when explicitly requested by the user (`TC12`).

## 2. Chart "Beep/Tut" Investigation Result

- **Source & Renderer Audit:** Confirmed **zero** `<Audio>` tags or `.wav`/SFX references in `src/templates/creative/template-chart/` and `videos/2026-11-24-chart-production-stable/src/Video.tsx`.
- **PCM Waveform Verification (`2026-11-24-chart-production-stable`):** Raw `public/voice.mp3` vs final `output/video.mp4` AAC stream yielded **`correlation = 0.998998`** with **`0` anomalous extra-energy seconds**, proving neither Remotion nor FFmpeg muxing injected any beep/SFX.
- **Synthetic SFX Removal:** Removed all 14 `SFX_CUES` (`tech-ping.wav` / `cursor-click.wav`) and set `audio.txt = voice-only` and `sharedAssets = []` in `2026-11-24-giai-ma-cau-truc-du-lieu-true`.

## 3. Final MP4 Audio Verification Evidence

Recorded in `reports/true-continuous-video-restoration/evidence/audio-narration-only-verification.json`:
- Both `2026-11-24-giai-ma-cau-truc-du-lieu-true/output/video.mp4` and `2026-11-24-chart-production-true/output/video.mp4` are rendered as **silent visuals** (`muted: true`) and muxed by `scripts/video.mjs` with ONLY `public/voice.mp3`, then verified by PCM correlation against raw `public/voice.mp3`.

