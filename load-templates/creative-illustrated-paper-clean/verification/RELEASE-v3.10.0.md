# Release 3.10.0 — supporting motion and chart layout

Scope: installed creative/illustrated-paper-clean and its load-templates package.
Production source and MP4 were read for diagnosis, never edited/overwritten.
Other templates, the common transcription core and existing audio/captions stay
unchanged. All media/source QA resides inside the current video .work/qa.

## Problems reproduced

The current MP4 (68.2s) places the long orange legend across a curve/spike.
Its source also has three plain closing PaperCards outside IdeaReveal. The old
supporting text recipes travelled only16–32px and displayed full opacity at the
first frame. Multiple old recipe names counted as different families despite
collapsing to nearly identical readable motion.

## Reusable repair

- generation-contract.md is the current step-by-step checklist, linked from the
  canonical doc/AGENTS; the motion catalog is rewritten as one current catalog.
  Removed conflicting historical text mask/rotation/no-entrance-opacity guidance.
- Supporting glyphs stay complete and unscaled. Slides travel72–96px; outline
  draws the outer edge; edge recipes build a top/left line; stagger enters real
  children. Opacity rises only during entry, reaches1 at55% and stays1 afterward.
  Legacy names map to actual families; aliases cannot inflate diversity counts.
- Runtime rejects unwrapped PaperCard/PaperText and raw HTML supporting text,
  missing/wrong entrance style metadata, instant full cards and paragraphs.
- ChartFigure allocates HTML legend space above the native plot. Chart geometry
  checks every SVG text against plotted paths/lines/polylines/polygons/circles/
  ellipses, including stroke clearance, and checks the SVG clipping boundary.
  Segment intersection avoids false positives from diagonal bounding boxes.
- Whole-video audit adds start+1/+2 frames to see real onset, not only a fully
  settled card. Existing safe areas, sketch quota/mask removal, palette banks,
  highlight limits, source-text fidelity and caption isolation stay in force.

## Verification

297 tests in47 files passed; TypeScript noEmit passed. 11 real Edge geometry/
motion cases passed, including the reproduced label/spike, missing wrapper and
forced instant failures. Both original-video regression probes were blocked.

An isolated copy of all7 current scenes was used for validation. Its chart uses
the new legend and a larger axis-label gap; its long closing scene shows two
sequential groups with every block animated. 71 risk frames passed and selected
original/corrected/early/mid/settled/closing frames were visually inspected.
Four short silent recipe clips were rendered and joined under QA. No complete
replacement production MP4 was generated, and no pronunciation review is claimed.

66 mapped payload files match installed bytes. 12 original source/MP4 file hashes
remain unchanged. Installed/package sync resolves to3.10.0. See the JSON report.
This report and QA copies are evidence, not source examples for future scripts.
Custom imagery, paint effects and unregistered geometry still need visual review.
