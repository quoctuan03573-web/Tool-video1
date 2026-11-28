# 01 — Root Causes & Current Limitations

## 1. Confirmed Root Causes of Slide-Like Feel
- **Entrance-then-Hold Composition**: Previous scenes often revealed an illustration in `<1s` and held it static while only bottom karaoke subtitles changed.
- **No Full-Video Primary-Region Motion Analysis (`KI-049`)**: Static source checks alone could not measure primary visual activity vs. unintended static stalls on final rendered MP4s.
- **Unregistered Clear Orchestration Capability**: `creative/illustrated-paper-clean` (Clear) lacked a capability manifest in `config/template-capabilities/`, restricting it to `scene-based` only and excluding it from `continuous-canvas` and `text-containment-qa` inheritance.

## 2. Confirmed Root Causes of the Two User-Reported Layout Overflow Bugs

| Bug | Exact Label | Observed Defect (Before Evidence) | Confirmed Root Cause | Fix Applied |
|---|---|---|---|---|
| **Bug 1** (`KI-046`) | `Bộ dữ liệu khảo sát` | Text protruded past both left and right teal node borders (`evidence/before-bug1-node-overflow.png`) | Fixed SVG `<rect width="260">` paired with `34px bold Times New Roman` text (estimated rendered width `347px`, overflow `~108px` incl. padding) | Replaced with shared `<FittedSvgBox>` (`src/templates/shared/TextContainment.tsx`) computing proportional width + `32px` horizontal padding (`evidence/after-bug1-chart-node.png`) |
| **Bug 2** (`KI-047`) | `Tăng liên tục: 42 → 84 điểm` | White callout text spilled past both sides of its coral pill onto light cream paper (`evidence/before-bug2-badge-overflow.png`) | Fixed SVG `<rect width="290">` paired with `30px bold Times New Roman` text containing `→` (estimated width `452px`, overflow `~180px`) | Replaced with shared `<FittedSvgBox role="callout">` dynamically enclosing text with balanced padding (`evidence/after-bug2-chart-badge.png`) |

## 3. Containment QA Blindness (`KI-048`)
- `scripts/dom-layout-verify.mjs` audited text bounding boxes against canvas edges (`1080×1920`), but did not compare `[data-containment-text]` against its enclosing `[data-containment-box]` across sampled motion frames. Fixed in `dom-layout-verify.mjs` (`v2.3.0`) and `scripts/text-containment-qa.mjs`.

