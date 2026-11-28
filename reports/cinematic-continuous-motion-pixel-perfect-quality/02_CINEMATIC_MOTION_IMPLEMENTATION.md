# 02 — Cinematic Continuous Motion Implementation

## 1. Action-Based Choreography Across All 4 Templates
Rather than creating a second motion engine, we connected and upgraded the existing Continuous Canvas, Motion Primitives, and template renderers across all four templates in `src/templates/creative/`:

1. **Chart (`creative/template-chart`)**:
   - Upgraded `src/templates/creative/template-chart/ContinuousCanvas.tsx` (`persistent-series` comparison labels & `data-annotation`) to use `FittedSvgBox`.
   - Acceptance choreography (`2026-11-26-chart-cinematic`): Multi-lens data prism (`Bộ dữ liệu khảo sát`) with traveling particles → progressive Bars with live animated `+14 điểm` / `+29 điểm` brackets → cascading Histogram dots + glowing `60–80 điểm` focal frame → continuous Q1→Q4 growth spline with live tracer dot & fitted `Tăng liên tục: 42 → 84 điểm` callout.
2. **Model (`creative/research-model-intro-flow`)**:
   - Upgraded `src/templates/creative/research-model-intro-flow/DynamicResearchModel.tsx` with `computeContainedBox` minimum-width containment + `data-containment-*` attributes + settled `transform: none` (zero idle node shake).
   - Acceptance choreography (`2026-11-26-model-cinematic`): Persistent academic model constructed progressively (`Bộ dữ liệu khảo sát` → `Chất lượng dịch vụ` → `Sự hài lòng (MED)` → `Lòng trung thành`) with traveling causal signal pulses along `H1 (+)`, `H2 (+)`, `H3 (+)` and live contextual summary callouts.
3. **Synthetic (`creative/synthetic`)**:
   - Exported `FittedSvgBox`, `computeContainedBox`, and `measureProportionalTextWidth` from `src/templates/creative/synthetic/index.ts`.
   - Acceptance choreography (`2026-11-26-synthetic-cinematic`): Sweeping survey cleaning scanner + ticking deadline clock + 3 diagnostic alert badges → smooth 24-point statistical morph (`Điểm thang đo → Cronbach’s Alpha → Cấu trúc EFA → Mô hình Hồi quy`, zero 1-frame teleport) → 4-step research pipeline with smoothly interpolated `Lens` travel.
4. **Clear (`creative/illustrated-paper-clean`)**:
   - Added `PaperFittedTag` in `src/templates/creative/illustrated-paper-clean/Paper.tsx` (preserving Clear's exact `#FFFDF8` paper, `#25352E` forest-charcoal ink, `#BC623D` terracotta accent, `#F3D99B` highlight, `Segoe Print` / `Segoe UI` identity) and registered `config/template-capabilities/illustrated-paper-clean.json` supporting both `scene-based` and `continuous-canvas`.
   - Acceptance choreography (`2026-11-26-clear-cinematic`): Progressive handwritten title + curved terracotta underline → root `Bộ dữ liệu khảo sát` tag → terracotta vertical ink spine drawing progressively through 3 verification steps (`01 Alpha`, `02 EFA`, `03 Hồi quy`) with live ink pulses and warm highlight synthesis strip.

## 2. Smooth Pacing & Zero Artificial Shake
- All 4 templates use one canonical `1.0×` clock (`const time = frame / fps`), natural semantic durations (`0.85–3.8s`), cubic easing (`easeOut`/`easeInOut`), zero idle card oscillation, and strict `voice-only` narration.

