# 06 – Render & Performance Impact

## 1. Zero Performance Regression (Benchmarked at `concurrency=6`)

Stabilizing cards and upgrading titles used lightweight deterministic math (`snapSettled`, `transform: none` at rest, frozen integer CSS bounds) with zero extra render passes, zero rasterization, and zero per-frame deep cloning.

| Video Deliverable | Duration | Frames | Effective FPS | Bundle | Render | Mux | Verify | Total | File Size |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `2026-11-24-giai-ma-cau-truc-du-lieu-stable` (Synthetic, `--audio=sfx`) | `91.477s` | `2,743` | `19.16 fps` | `6.12s` | `143.18s` | inline | `0.06s` | `150.01s` | `10.25 MB` |
| `2026-11-24-chart-production-stable` (Chart, `voice-only`) | `85.067s` | `2,552` | `14.92 fps` | `4.47s` | `171.06s` | `0.94s` | `0.07s` | `177.26s` | `4.12 MB` |
| Prior Baseline Chart (`2026-11-24-chart-production-hardened`) | `85.333s` | `2,560` | `14.41 fps` | `4.78s` | `177.62s` | `1.12s` | `0.07s` | `184.30s` | `3.77 MB` |

- **Chart Comparison (Same ~85s duration, `concurrency=6`):** Render time improved slightly from `177.62s` (`14.41 fps`) to **`171.06s` (`14.92 fps`, -3.7%)** because settled layers emit `transform: none` instead of forcing GPU compositing every frame.
- **Synthetic Throughput:** **`19.16 fps`** (faster than `18.33 fps` on the prior hardened run), confirming zero performance regression.
- **Stage 1–4 QA Gate Overhead:** `22–24 ms` (negligible).

