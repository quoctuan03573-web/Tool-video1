# 02 — Typography & Title Refinement

## 1. Unified Main & Section Title Font Policy (All 4 Templates)
Main titles and section titles across **Chart**, **Research Model**, **Synthetic**, and **Illustrated Paper Clean (Clear)** now default to **`Times New Roman`** (native Regular/Bold), while preserving each template's independent visual grammar and supporting body fonts:

| Template | Main / Section Title Font | Supporting Body Font | Title Grammar |
|---|---|---|---|
| **Chart** (`creative/template-chart`) | `Times New Roman` | `Segoe UI` | Data-editorial headline + coral underline |
| **Model** (`creative/research-model-intro-flow`) | `Times New Roman` | `Be Vietnam Pro` / `Segoe UI` | Academic hypothesis heading + teal underline |
| **Synthetic** (`creative/synthetic`) | `Times New Roman` | `Be Vietnam Pro` | Flexible editorial storytelling title + crimson accent |
| **Illustrated Paper Clean** (`creative/illustrated-paper-clean`) | **`Times New Roman`** (`PAPER_FONTS.title`) | `Segoe UI` | Choreographed Times New Roman Bold + curved hand-drawn terracotta ink underline |

## 2. Actual Chromium Font Resolution Evidence (`2026-11-26-clear-refined`)
- Source: `videos/2026-11-26-clear-refined/.work/text-rendering-qa.json`
- `status`: **`PASS`**
- `checkedTextObjects`: **`136`** (across `13` sampled frames)
- `checkedContainmentPairs`: **`47`** (zero `RUNTIME_TEXT_OVERFLOW`)
- `fontStatus`: **`OBSERVED`**
- Observed Chromium platform faces: **`["TimesNewRomanPS-BoldMT", "SegoeUI-Bold"]`** (zero handwritten `Segoe Print` fallback!).

## 3. Before / After Evidence (`evidence/`)
- **Before**: `evidence/before-clear-handwritten-title.png` (`2026-11-26-clear-cinematic`, handwritten `Segoe Print` on `"Ba bước kiểm tra dữ liệu sạch"`).
- **After**: `evidence/after-clear-times-new-roman.png` (`2026-11-26-clear-refined`, native `TimesNewRomanPS-BoldMT` choreographed title with semantic terracotta emphasis on `"dữ liệu sạch"` and curved ink underline).

