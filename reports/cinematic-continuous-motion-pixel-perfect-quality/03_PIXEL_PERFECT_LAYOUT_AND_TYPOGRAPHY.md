# 03 — Pixel-Perfect Layout, Text Containment & Typography

## 1. Shared Content-Aware Text Containment Primitive (`src/templates/shared/TextContainment.tsx`)
- **`measureProportionalTextWidth(text, {fontSize, fontFamily, fontWeight})`**: Font-aware glyph-class width estimator calibrated for `Times New Roman`, `Segoe UI`, Vietnamese diacritics, uppercase/lowercase proportions, digits, and arrows (`→`), memoized so unchanged labels are never re-measured per frame.
- **Role-Specific Padding System (`CONTAINMENT_ROLE_SPECS`)**: Distinct balanced padding for `node` (`32×20`), `badge` (`24×11`), `callout` (`30×14`), `annotation` (`22×10`), `card` (`34×22`), and `chip` (`20×8`).
- **`computeContainedBox()` & `<FittedSvgBox>`**: Auto-sizes container width/height, supports semantic word wrapping when `maxWidth` is set without shrinking fonts below readable thresholds, and binds `<rect data-containment-box>` + `<text data-containment-text>` inside one shared `<g>` transform so text and container never drift apart during motion.

## 2. Dual-Layer Containment QA (Static Preflight + Live Chromium Runtime)
- **Static Analytical Preflight (`scripts/text-containment-qa.mjs#auditSvgTextContainment`)**: Wired into `scripts/production-quality-gates.mjs` (`v1.4.0`) as `text-containment-qa`. Automatically catches hardcoded fixed-width `<rect>` + `<text>` pairs before bundling (verified on both user-reported bugs: `CC01` and `CC02`).
- **Runtime Chromium DOM/SVG Pair Audit (`scripts/dom-layout-verify.mjs` `v2.3.0`)**: Extracts live `getBoundingClientRect()` for every `[data-containment-role]` box/text pair across all sampled motion frames and fails `TEXT_QA` on any `RUNTIME_TEXT_OVERFLOW`.

## 3. Before / After Evidence (`evidence/`)
- **Bug 1 (`Bộ dữ liệu khảo sát`)**:
  - Before: `evidence/before-bug1-node-overflow.png` (protruding past 260px teal border).
  - After: `evidence/after-bug1-chart-node.png` (centered inside auto-sized container with balanced padding).
- **Bug 2 (`Tăng liên tục: 42 → 84 điểm`)**:
  - Before: `evidence/before-bug2-badge-overflow.png` (white text spilling onto cream background outside 290px coral pill).
  - After: `evidence/after-bug2-chart-badge.png` (fully enclosed inside auto-sized coral pill with generous padding).
- **Targeted Preview Geometry Catch (Model)**: Visual inspection of `after-model-progress.png` caught `H1 (+)` / `H2 (+)` chips touching the bottom border of `Sự hài lòng (MED)` before full render; fixed spacing and rerouted the dashed provenance line before launching the full render.

