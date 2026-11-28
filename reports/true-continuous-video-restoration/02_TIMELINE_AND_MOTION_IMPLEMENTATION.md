# 02 – Timeline & Motion Implementation

## 1. Single Canonical Real-Time Clock (`timeSec = frame / fps`)

Both `videos/2026-11-24-giai-ma-cau-truc-du-lieu-true/src/Video.tsx` and `videos/2026-11-24-chart-production-true/src/Video.tsx` now use ONE canonical `1.0×` clock (`const timeSec = frame / Math.max(1, fps);`) shared across:
- Primary visual builds and transformations
- Title choreography (`ChoreographedTitle`)
- Content handoffs (`ContentTransitionLayer`)
- Persistent context docking
- Word-synchronized karaoke subtitles (`AcademicKaraokeSubtitle`)

Global timeline compression (`(realT / dur) * 198.5`) and percentage-based phase scheduling (`dur * 0.20..0.84`) are completely eliminated and blocked at preflight by `canonical-timeline-qa`.

## 2. Real Narration Alignment Mapping (`public/timeline.json`)

### Synthetic (`91.41s`, 324 Groq Whisper-aligned words)
| Spoken Narration Window | Semantic Beat | Visual Event & Natural Duration |
| --- | --- | --- |
| `0.18–4.48s` | Opening hook | `ChoreographedTitle` (`kind="opening"`) staggered masked reveal + teal underline draw |
| `7.60–12.32s` | SPSS & SmartPLS red alerts | `SPSS Output` card (`7.6s`) → `SmartPLS Output` card (`9.8s`), sequential bullet builds |
| `13.40–17.40s` | Latent data structure reveal | Title condenses (`1.1s`), cards peel up smoothly (`1.1s`), Blueprint unfolds (`1.4s`) |
| `17.96–29.56s` | Likert 1–5 → Covariance | Likert tiles stagger (`18.4s`), Covariance matrix unfolds (`24.1s`, `1.6s`) |
| `29.66–35.84s` | 400 Excel rows → Network | Excel table (`29.6s`) + `morphGeometry` (`31.2s`, `2.0s`) → Network |
| `35.96–48.94s` | Screening → Clean ≠ Fit | `Longstring` (`37.1s`) → `Response Time` (`38.2s`) → `Mahalanobis` (`39.6s`) → Ejection (`41.2s`) → Comparison Scale (`44.1s`) |
| `48.98–61.86s` | SPSS Diagnostics | Cronbach α (`49.4s`) → EFA Cross-loading (`53.8s`) → Scatter (`57.2s`) + Venn (`59.0s`) |
| `62.32–78.52s` | SmartPLS Diagnostics | Outer Loading (`62.8s`) → HTMT (`68.0s`) → Bootstrapping `5.000→10.000` (`71.4s`, `3.4s`) + 0-crossing CI (`75.8s`) |
| `79.08–91.24s` | Iceberg Climax & CTA | Surface tip (`79.2s`) → Submerged 5 pillars (`84.4s`, `1.8s`) → Comment CTA (`87.8s`) |

### Chart (`85.05s`, 301 Groq Whisper-aligned words)
| Spoken Narration Window | Semantic Beat | Visual Event & Natural Duration |
| --- | --- | --- |
| `0.24–8.56s` | Multi-lens data framing | Opening `ChoreographedTitle` + 6-step analytical journey map |
| `8.90–24.54s` | Group Comparison (`Bars`) | Axes (`8.9s`) → **Nhóm A: 78** (`13.0s`, `1.8s`) → **Nhóm B: 64 / -14** (`16.9s`, `1.8s`) → **Nhóm C: 49 / -29** (`21.2s`, `1.8s`) |
| `25.00–38.68s` | Persistent Dock → Distribution | Bars dock into persistent `A:78 · B:64 · C:49` context bar (`25.0s`); Histogram rises (`28.0s`, `2.6s`); 60–80 peak highlights (`32.0s`) |
| `39.32–52.10s` | Relationship (`Scatter + OLS`) | Points build (`40.5s`, `2.8s`) → OLS line sweeps (`44.2s`, `2.2s`) → `r = 0.68` callout (`49.8s`) |
| `53.00–63.06s` | Animated Table (`DataTable`) | Persistent `Nhóm A · B · C` expands into live row-by-row table (`52.8–60.0s`) |
| `63.32–73.88s` | Coefficient & 95% CI | 3 predictors expand sequentially (`64.2s`, `2.8s`) → `95% CI > 0` significance callout (`70.5s`) |
| `73.96–84.80s` | Trend (`Lines`) + Summary | `Quý 1 (42) → Quý 4 (84)` draws (`75.5–80.5s`) → Growth Summary Card (`80.5s`) |

