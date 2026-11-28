# 07 – Visual Evidence (Title Choreography & Jitter Elimination)

All real Chromium frame-sequence stills are stored in `reports/title-motion-visual-stability-hardening/evidence/` and were visually inspected:

| Evidence File | Frame / Time | Verified Visual Behavior |
| --- | --- | --- |
| `syn_seq_f12.png` | `f=12` (`0.40s`) | Opening `ChoreographedTitle` mid-build: editorial hairline + kicker landed, `"Bí mật của"` & `"Cấu trúc Dữ liệu"` revealed inside masks, teal underline mid-draw (~40%), terracotta rule sweeping, supporting line fading in. |
| `syn_seq_f28.png` | `f=28` (`0.93s`) | Opening title fully settled: complete underline across `"Cấu trúc Dữ liệu"`, crisp supporting line, zero line-break shift or reflow. |
| `syn_seq_f95.png` | `f=95` (`3.17s`) | `StableEditorialCard` (`SPSS Output`) progressive build completed: crisp top red accent bar, bold header, 3 staggered bullets, native integer pixel borders (zero fractional scale blur). |
| `syn_seq_f180.png` & `syn_seq_f186.png` | `f=180–186` (`6.0–6.2s`) | Both `SPSS Output` (`x=72, 450×272`) and `SmartPLS Output` (`x=558, 450×272`) rock-solid at `transform: none` while karaoke subtitles advance below with zero card jitter or border shimmer. |
| `chart_seq_f24.png` | `f=24` (`0.80s`) | Chart `ChoreographedTitle` (`chart-headline`) mid-build: `"Nhóm A dẫn đầu"` landed, `"+29 điểm"` drawing teal underline, `"so với Nhóm C"` rising cleanly, analytical hairline sweeping left-to-right. |
| `chart_seq_f120.png` | `f=120` (`4.00s`) | Settled Chart headline + `Bars` animation + 3 frozen-bounds KPI cards (`308×162px`, `boxSizing: 'border-box'`) with zero jitter. |

