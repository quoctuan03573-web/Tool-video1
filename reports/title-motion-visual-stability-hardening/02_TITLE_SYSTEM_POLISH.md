# 02 – Title System Polish

## 1. Shared Motion-Designed Title Grammar (`ChoreographedTitle`)

Implemented in `src/templates/shared/EditorialMotionPrimitives.tsx` for Synthetic, Chart, and future `/create-template` templates without imposing a single visual style:
- **Supported semantic roles:** `opening`, `section`, `metric`, `chart-headline`, `summary`.
- **Multi-stage choreography:**
  1. **Kicker sweep:** Animated hairline bar + uppercase editorial kicker rises cleanly.
  2. **Staggered masked semantic word-group reveal:** Each semantic phrase rises inside an `overflow: hidden` mask with `0.22s` stagger — zero word splitting, zero mid-word breaks.
  3. **Semantic keyword emphasis & underline draw:** Only explicitly marked semantic keywords (`emphasis: true`, `underlineDraw: true`) receive accent color and a smooth left-to-right underline draw (never blanket first-word coloring).
  4. **Editorial accent rule sweep:** Terracotta accent bar (`opening`) or subtle analytical hairline (`chart-headline`) draws cleanly after the main headline lands.
  5. **Delayed supporting line:** Appears after the core idea is established.
  6. **GPU-only condensation (`condenseProgress`):** Scales and shifts upward smoothly via `transform: translateY(...) scale(...)` with frozen `fontSize` and frozen line breaks — emitting `transform: none` when settled.

## 2. Synthetic Title Improvements (`2026-11-24-giai-ma-cau-truc-du-lieu-stable`)

- **Opening (`kind="opening"`):** `"GIẢI MÃ BỘ DỮ LIỆU KHẢO SÁT"` kicker → staggered `"Bí mật của"` + underlined teal `"Cấu trúc Dữ liệu"` → terracotta rule → supporting line → smooth GPU condensation when SPSS & SmartPLS cards peel up for the Latent Structure Blueprint.
- **Section & Summary titles (`kind="section"`, `kind="summary"`):** Distinct per-phase treatments across Likert 1–5, 400 Excel → Network, Screening, Comparison (`≠`), SPSS, SmartPLS, and Iceberg Climax.

## 3. Chart Title Improvements (`2026-11-24-chart-production-stable`)

- **Data-Editorial Headlines (`kind="chart-headline"`):** Paired stage kicker (`01 · SO SÁNH NHÓM`) + live terracotta metric badge (`78 vs 49`, `r = 0.68`, `95% CI > 0`, `+42 điểm`) + staggered masked headline with semantic underline draw on key findings (`+29 điểm`, `60–80 điểm`, `dương rõ rệt`, `Quý 1 → Quý 4`).

## 4. Remaining Limitations

- Custom hand-drawn calligraphic or SVG path-morphing title treatments remain authored per-video via Creative Custom Path when needed.

