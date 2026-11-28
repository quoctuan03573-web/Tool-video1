# Palette banks and undistorted supporting glyphs — 3.9.1

Compared the newest available MP4 and its original render-bundle source map.
Its opening alert uses reveal-center. Version3.9.0 still scaled readable text
slightly for center/scale/pop modes and retained perspective for unfold modes;
the sampled settled MP4 frame was complete, but these entrances could distort
glyphs/edges. They are now whole-pixel translations with no scale/rotation/skew.

PaperCard has a 2px border and existing 24px padding. The DOM check rejects
scaled, skewed, rotated, perspective or fractional-translation supporting text,
and any text clip mask even during entrance. Main sketches, illustration masks
and page transitions retain their separate behavior.

Each of seven semantic groups now contains five distinct surface variants (35
options, plus two neutral surfaces). These include different compatible hues,
not just a single fill per role. Selection is deterministic from revealId and
content, or explicit variant0–4/paletteKey. No frame/random-based recoloring;
same content identity retains its selected color. The canonical contract removes
the former one-color-per-role instruction and tells agents to vary adjacent
different ideas within their palette. Every variant exceeds 7:1 ink contrast.

## Verification

- Full suite: 293 tests /46 files passed; TypeScript passed. Added all-mode
  no-scale/rotation/fractional-motion and five-variant stability regressions.
  Final stronger palette was rechecked by the targeted contrast/stability tests.
- Eight real Edge DOM cases: integer translation and stationary text accepted;
  scale, perspective, rotation, skew, fractional translation and a text entrance
  mask rejected. No mocked rectangle measurements in these browser cases.
- Fourteen actual Remotion stills: opening frames90/91/96/105/119/120/240 and
  final frames of all seven cached scenes. Final counts/results are recorded in
  RELEASE-v3.9.1.json. Representative early/settled opening frames reviewed.
- Current video source/spec were incomplete on disk. Recovered its cached source
  map and JSON literals into a QA-only project under .work/qa/palette-fix; changed
  imports and restored composition metadata there. No source was invented from
  the picture, and the current voice, working source and MP4 were not overwritten.
- Updated installed runtime/package/docs together. No common tool or other
  template implementation was changed. No new TTS/image generation or replacement
  full MP4 is claimed. Prior full-video audit belongs to release3.9.0, not this
  new cached seven-scene video.

Internal evidence: the video's .work/qa/palette-fix, including palette-35.png,
opening stills, recovery provenance, browser cases and frame report. The actual
output MP4 remains the user's existing render; rerendering uses the new template.
