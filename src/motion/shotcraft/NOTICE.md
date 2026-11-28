The visual annotations in this directory adapt portions of Vincentwei1021/video-shotcraft, commit `85ad62df7ab3a72e87b6bfab7dc5591fc0dde518`, under the accompanying Apache License 2.0.

- [SpotlightSweepReveal.tsx](https://github.com/Vincentwei1021/video-shotcraft/blob/85ad62df7ab3a72e87b6bfab7dc5591fc0dde518/demos/effects/light-play-moves/SpotlightSweepReveal.tsx) supplies the radial feather. The local component inverts it to dim the surrounding panel, interpolates between caller-supplied points and uses explicit frame cues.
- [DrawSvgTrace.tsx](https://github.com/Vincentwei1021/video-shotcraft/blob/85ad62df7ab3a72e87b6bfab7dc5591fc0dde518/demos/ui-entrance/draw-svg-trace/DrawSvgTrace.tsx) supplies the rounded-rectangle arc-length calculation and stroke reveal. The local component takes panel dimensions and frames from the caller and leaves a steady border after the cue.

The port includes no demo artwork, brand, font, screenshot, footage or audio.
