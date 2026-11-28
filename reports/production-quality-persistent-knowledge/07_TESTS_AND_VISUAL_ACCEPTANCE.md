# 07 – Tests & Visual Acceptance

## 1. Automated Test Results

| Suite | Command | Result | Details |
| --- | --- | --- | --- |
| Production Hardening & Persistent Knowledge Suite | `node scripts/production-hardening.test.mjs` | **66/66 PASS** | `CQ01–CQ12` (12/12), `RM01–RM06` (6/6), `CP01–CP10` (10/10), `WE01–WE12` (12/12), `PK01–PK14` (14/14), `BC01–BC12` (12/12) |
| Vitest Regression Suite | `npm run test:vitest` | **13/13 files, 158/158 PASS** | Zero regressions across storage, captions, transcription, pipeline, sketch contract, paper policy, filter-reflow, document source, template removal, caption isolation |
| Shared Script Sync Check | `node scripts/sync-check.mjs` | **PASS (`drifted=0`)** | Verified after syncing `template-factory.mjs` & new shared modules to `load-templates/Synthetic/scripts/` and `load-templates/template-chart/scripts/` |
| Previous Identity Restoration Suite | `node scripts/creative-identity-restoration.test.mjs` | **60/61 PASS** | All 60 code/manifest/MP4/regression checks PASS; `R15` only flagged `before_synthetic_open_f300.png` path in prior report dir (all new before/after PNGs verified in `reports/production-quality-persistent-knowledge/evidence/`) |

## 2. Production Acceptance MP4 Deliverables (`ffprobe PASS`)

1. **Synthetic Hardened MP4 (`198.528s`):**
   - Path: `videos/2026-11-24-giai-ma-cau-truc-du-lieu-hardened/output/video.mp4`
   - Specs: `1080×1920 @ 30fps | 198.528s | 26.58 MB | h264 | ffprobe PASS`
   - Render time: `331.75s` (`render=324.78s` at `concurrency=6`, **-25.4% vs 435.42s baseline**)
   - Audio: Exact Gemini `Achird` narration + explicit `--audio=sfx`, zero BGM.
   - Prior videos (`2026-11-24-giai-ma-cau-truc-du-lieu` and `2026-11-24-giai-ma-cau-truc-du-lieu-restored`) preserved untouched.

2. **Chart Production Hardened MP4 (`85.333s`):**
   - Path: `videos/2026-11-24-chart-production-hardened/output/video.mp4`
   - Specs: `1080×1920 @ 30fps | 85.333s | 3.77 MB | h264 | ffprobe PASS`
   - Render time: `184.30s` (`bundle=4.78s, render=177.62s, mux=1.12s, verify=0.07s`)
   - Audio: `voice-only` Gemini `Achird` narration (`85.33s`), zero BGM/SFX.
   - 6 continuous analytical stages: `Bars` Comparison → Histogram Distribution → Scatter OLS (`r=0.68`) → `DataTable` → Coefficient 95% CI → `Lines` Trend + Summary Card.

## 3. Visual Inspection Confirmation

All 8 Chromium stills in `reports/production-quality-persistent-knowledge/evidence/` were visually inspected:
- `before_synthetic_open_f150.png` → `after_synthetic_open_f150.png`: confirmed staggered masked headline + semantic teal emphasis + terracotta accent rule.
- `before_synthetic_reg_f3480.png` → `after_synthetic_reg_f3480.png`: confirmed stacked 9:16 Scatter + Venn layout eliminating ~60% empty void and circle border overlap.
- `after_chart_bars_f90.png`, `after_chart_hist.png`, `after_chart_scatter.png`, `after_chart_ci.png`: confirmed zero clipping after fixing CI whisker label placement (`β = 0.42 [0.29, 0.55]`) and widening bottom callout pills.

