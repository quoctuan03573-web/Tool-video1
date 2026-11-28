# 05 — Performance, Efficiency & Regression Verification

## 1. Context & Preflight Efficiency Metrics
- **Knowledge Brief Compaction (`scripts/engineering-knowledge.mjs`)**:
  - Before: `38,884` bytes (`39` issues, verbose prose).
  - After: `9,359` bytes (`45` issues, compact `{id, gate, rule}` tuples) — **75.9% reduction**.
- **Preflight Gate Speed (`scripts/production-quality-gates.mjs` v1.3.0)**:
  - Cold run (`cacheHit=false`): `52.63–70.38 ms` per video (covering full `src/*.{tsx,ts}` graph + `config/chart-resolved.json` + `public/timeline.json` + `audio.txt`).
  - Warm cache reuse (`cacheHit=true`): `52.69–96.59 ms` during `--render`.
- **Single-Bundle Targeted Preview Stills**: Bundling once per video and rendering targeted keyframes caught two Chart layout issues (`v3-30s-hist-dots.png` orphan `80` wrap + tight badge width) in ~20s BEFORE spending time on full MP4 rendering.
- **LLM Token Usage**: `not_available` (not instrumentally measured by the local CLI).

## 2. Full MP4 Render Timings (Honest Cold Full Renders, PNG-frame `TEXT_QA` Profile)

| Video Slug | Frames | Bundle | Render | Audio Mux | Verify | Total |
|---|---:|---:|---:|---:|---:|---:|
| `2026-11-25-du-lieu-sach-spss-van-fail-active` | 6,678 | 7.16s | 963.61s | 8.81s | 0.42s | 998.03s |
| `2026-11-25-spss-hay-smartpls-active` | 5,422 | 9.18s | 652.47s | 2.15s | 0.09s | 677.53s |
| `2026-11-24-chart-production-active` | 2,445 | 11.33s | 524.36s | 1.74s | 0.10s | 542.51s |

*(Note: `2026-11-25-du-lieu-sach-spss-van-fail-active` and `2026-11-24-chart-production-active` overlapped on CPU for part of their render windows.)*

## 3. Automated Regression & Sync Verification

| Suite | Command | Result | Notes |
|---|---|---|---|
| Active Motion Paradigm Suite | `node --test scripts/active-motion-paradigm.test.mjs` | **8/8 PASS** (`377ms`) | Covers `AM01`–`AM08`: negative fixtures for crossfade/0.33s/teleport, full source-graph & distinct `inputDigest`, strict `PARTIAL` fail-closed, scaled `<Sheet>` guard, `<14KB` brief, and Template Factory `active-motion-qa` inheritance |
| Vitest Core Suite | `npm run test:vitest` | **13/13 files · 158/158 PASS** (`45.22s`) | Storage, caption alignment/recovery, pipeline, document import, template removal, and 50-case caption isolation |
| Template Sync Check | `node scripts/sync-check.mjs` | **PASS** (`checked=30`, `drifted=0`) | Verified `load-templates/{Synthetic,template-chart}/scripts/` stay synchronized |
| Legacy `2026-11-24-*` Node Tests | `title-stability-hardening.test.mjs`, `true-continuous-restoration.test.mjs` | **ENV_ARCHIVED** | Top-level file reads reference historical `videos/2026-11-24-giai-ma-cau-truc-du-lieu-{stable,true}` folders that were previously removed/archived from `videos/` |

