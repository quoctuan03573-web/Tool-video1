# 04 – Production Performance & Benchmarks

## 1. Bottleneck Analysis & Empirical Concurrency Benchmark

Direct inspection of `scripts/video.mjs` on this 12-core Windows host (`CPU_CORES = 12`) revealed `concurrency: 2` was hardcoded, leaving ~83% of CPU capacity idle during Chromium frame capture.

**Same-Input Concurrency Benchmark** (`2026-11-24-giai-ma-cau-truc-du-lieu-restored`, exact slice `--frames 0-179`, `180 frames`, `1080×1920 @ 30fps`, `h264`, identical `0.57 MB` output):

| Concurrency | Bundle | Render (180f) | Effective FPS | Verify | Total | Render Delta vs Baseline | Stability |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `2` (Baseline) | `6.43s` | `13.74s` | `13.10 fps` | `0.07s` | `20.98s` | — | 0 errors |
| `4` | `6.69s` | `11.13s` | `16.17 fps` | `0.07s` | `18.56s` | **-19.0%** | 0 errors |
| `6` (New Adaptive Default) | `5.92s` | `10.62s` | `16.95 fps` | `0.08s` | `17.27s` | **-22.7%** | 0 errors |

## 2. Full-Length Production MP4 Benchmarks (Same Resolution, FPS, Codec & Narration)

| Video Deliverable | Duration | Frames | Concurrency | Bundle | Render | Mux | Verify | Total | File Size |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `2026-11-24-giai-ma-cau-truc-du-lieu-restored` (Baseline) | `198.528s` | `5,954` | `2` | `8.08s` | `435.42s` | inline | `0.10s` | `444.57s` | `22.93 MB` |
| `2026-11-24-giai-ma-cau-truc-du-lieu-hardened` (Updated) | `198.528s` | `5,954` | `6` | `6.19s` | **`324.78s`** | inline | `0.07s` | **`331.75s`** | `26.58 MB` |
| **Synthetic Delta (Same 198.5s Input)** | `0s` | `0` | `+4 workers` | `-1.89s` | **`-110.64s (-25.4%)`** | — | `-0.03s` | **`-112.82s (-25.4%)`** | Full H.264 quality |
| `2026-11-24-chart-production-hardened` (85.3s Chart) | `85.333s` | `2,560` | `6` | `4.86s` | `186.06s` | `1.15s` | `0.07s` | `192.87s` | `3.86 MB` |

## 3. QA Gate & Context Efficiency

- **Stage 1–4 Production Gates Cost:** `21–26 ms` cold, `~21 ms` warm with verified SHA-256 QA cache hit (`cacheHit=true` logged directly in `scripts/video.mjs`), and automatic invalidation (`cacheHit=false`) on any edit to `Video.tsx`.
- **Compact Engineering Knowledge Brief Size:** `< 12 KB` (`historicalReportsLoaded: false`, irrelevant template guidance excluded), avoiding multi-hundred-kilobyte historical `reports/` scans.
- **Actual LLM Token Usage:** `not_available` (harness does not expose raw token counters to workspace tools; no estimated or fabricated token numbers are reported).

