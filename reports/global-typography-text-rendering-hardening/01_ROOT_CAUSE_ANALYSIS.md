# Root cause analysis

The original 1080×1920 MP4 at frame 2724 (90.8 s) visibly contains “đophần”. Caption-89 has both “đo” and “phụ” starting at 89.705505. The previous shared renderer used start time for React keys and retained one unkeyed cue subtree. An ordered real Chromium reproduction first shows a stranded “đo” at frame 2714. It remains in frames 2724 and 2747. The data and expected groups are intact. The stale node exists in the DOM before encoding. The corrected renderer produces exactly “phần quan trọng vào cấu trúc” and retires it at the next cue.

CDP observed the installed Times New Roman Regular and native Bold in Synthetic. Chart also uses Segoe UI in its designated labels. Effective sizes were measured after transforms. Uniform condensation was retained. The SVG helper had child labels that shrank with the parent. The reference's question labels now have a readable floor, and the two comparison labels are larger. Low average bitrate did not create the extra word. Player rescaling and social recompression were not isolated in this run.

Evidence includes original and corrected DOM JSON, sequential MP4 clips and lossless crops.
