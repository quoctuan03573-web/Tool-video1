# Render and encoding quality

Controlled run, same corrected source, 60 consecutive native frames and two workers. Times are render and encode together. RGB mean absolute error is measured against the native Remotion PNG at frame 2724 on the same crop. It is supporting evidence, not a readability threshold.

| Capture and H.264 setting | Seconds | Bytes | Title RGB MAE | Caption RGB MAE | SVG RGB MAE |
|---|---:|---:|---:|---:|---:|
| Runner default | 4.81 | 156579 | 3.494 | 4.050 | 3.244 |
| PNG, CRF18 | 7.85 | 198254 | 1.993 | 3.037 | 3.303 |
| PNG, CRF16 | 7.93 | 261977 | 1.900 | 2.972 | 3.277 |

Selected PNG capture and H.264 CRF18/yuv420p for the two template profiles. CRF16 adds bytes for little further change. PNG favors sampled title and caption fidelity by removing intermediate JPEG loss. The SVG ROI does not show a corresponding PSNR/MAE benefit. The combined full Synthetic export took about 661 s under concurrent jobs, compared with the original run's 276 s on a different load. The isolated short test shows a real time cost of about 63%. Final sizes should be compared from probe JSON. A separate encoder-only timing and billed AI token counts were not available. No statement about every player's rescaling or color conversion is implied.
