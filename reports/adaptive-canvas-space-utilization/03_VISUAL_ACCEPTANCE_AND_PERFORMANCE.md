# 03 — Visual Acceptance & Performance Comparison

## 1. Deliverable & Verified Media Specs
- **Adaptive Acceptance Video (non-overwriting):** [`videos/2026-11-26-50-mau-hay-500-mau-adaptive/output/video.mp4`](../../videos/2026-11-26-50-mau-hay-500-mau-adaptive/output/video.mp4)
- **Original Baseline Preserved:** [`videos/2026-11-26-50-mau-hay-500-mau/output/video.mp4`](../../videos/2026-11-26-50-mau-hay-500-mau/output/video.mp4) (untouched)
- **Resolution / FPS / Duration:** `1080×1920` @ `30fps` · `105.70s` (`3,171` frames) · `7.58 MB` (`7,944,254` bytes)
- **Audio Policy:** Strict `voice-only` (`ElevenLabs` `pNInz6obpgDQGcFmaJgB` · `eleven_v3`, silent visual render + canonical `public/voice.mp3` mux; zero SFX/BGM)

## 2. Before vs. After Side-by-Side Comparison

| Segment | Before Frame | After Frame | Key Visual Improvement |
| --- | --- | --- | --- |
| **Phase 1 (`15.5s`) — Acceptance Focus** | [`before-phase1-precision.png`](evidence/before-phase1-precision.png) | [`after-phase1-precision.png`](evidence/after-phase1-precision.png) | Funnel chart expanded from `330px` → `650px` height (`+97%`); `synth-baseline` divider removed; `~440px` dead void eliminated; crisp `95% CI` / `n = 50 → 500` axis labels; subtitle safe area preserved |
| **Phase 2 (`39.0s`) — Hanoi 500 vs 50** | [`before-phase2-hanoi.png`](evidence/before-phase2-hanoi.png) | [`after-phase2-hanoi.png`](evidence/after-phase2-hanoi.png) | Both comparison columns expanded cleanly vertically (`660px` card & wider `6`-campus network) with balanced breathing room above subtitles |
| **Phase 3 (`55.5s`) — Sampling Bias** | [`before-phase3-bias.png`](evidence/before-phase3-bias.png) | [`after-phase3-bias.png`](evidence/after-phase3-bias.png) | Larger bullseyes (`r = 172`), clear top & bottom badges, zero text overflow, balanced vertical distribution |
| **Phase 5 (`86.0s`) — G\*Power** | [`before-phase5-gpower.png`](evidence/before-phase5-gpower.png) | [`after-phase5-gpower.png`](evidence/after-phase5-gpower.png) | 4 criteria cards evenly spaced vertically feeding a taller `G*Power` engine box (`480px` tall) |
| **Phase 0 Reflow (`8.2s` → `9.6s`)** | — | [`after-phase0-reflow-start.png`](evidence/after-phase0-reflow-start.png) / [`after-phase0-reflow-settled.png`](evidence/after-phase0-reflow-settled.png) | Smooth vertical reflow via `interpolateLayoutRegion` when bottom callout enters (zero jump) |

## 3. Quality, Motion & Performance Metrics
| Metric | Original Baseline | Adaptive Version | Status |
| --- | --- | --- | --- |
| `[MP4:PRECHECK] tsc` | PASS | PASS (`2.25s`) | PASS |
| `[MP4:GATES]` | PASS | PASS (`36.9ms`) | PASS |
| `[MP4:TEXT_QA]` (Chromium) | PASS (`144` obj, `font=OBSERVED`) | PASS (`149` obj, `13` frames, `font=OBSERVED`) | PASS |
| `analyzeMp4MotionCoverage` (`primaryActiveRatio`) | `73.3%` (`maxStallSec: 0`) | **`80.0%`** (`maxStallSec: 0`, `stallWindowCount: 0`) | **+6.7% improved** |
| Stage vertical utilization | `820 / 1292` (`63.5%`) | **`1292 / 1292` (`100%` of safe band)** | **+472px reclaimed** |
| SVG Aspect Ratio | `920×820` (`xMidYMid meet`) | `952×1292` (`xMidYMid meet`, 1:1 exact) | Zero distortion |
| Render Time (`3,171` frames, `concurrency=6`) | ~`360–400s` | `392.29s` (overlapped with concurrent `vitest` run) | Comparable |
| LLM Token Usage | `not_available` (unmeasured) | `not_available` (unmeasured; compact brief `<14KB`) | Honest reporting |

