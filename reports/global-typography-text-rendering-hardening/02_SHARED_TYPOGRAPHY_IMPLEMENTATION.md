# Shared typography implementation

ContinuousCaptions uses cue isolation and positional word identity. Timestamp ties remain valid alignment data. Each frozen line renders one layer with literal spaces and color-only highlighting. The compatibility renderer accepts words without line indexes. Legacy Synthetic and Chart subtitles isolate cue subtrees and disable font synthesis, and the Synthetic highlight no longer magnifies the active glyph.

Caption preparation waits for the current font request and document.fonts.ready before measuring. The DOM inventory classifies HTML, SVG, and subtitle text, measures transformed bounds and size, and checks Unicode, letter spacing, non-uniform scale and sampled karaoke stability. Available platform fonts are read from Chromium CDP. It records warnings for small effective text and SVG textLength. No universal font or rendering flag was applied to Chart axes and titles.

Changed source includes src/motion/ContinuousCaptions.tsx, both creative subtitle components, scripts/continuous-caption-prepare.mjs, scripts/subtitle-quality-guard.mjs and scripts/dom-layout-verify.mjs.
