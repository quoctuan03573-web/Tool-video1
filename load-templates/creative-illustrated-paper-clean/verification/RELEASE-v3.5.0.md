# Release 3.5.0 — large opening illustration above information

User's latest Festinger source placed its opening image at 320x320 beside a right text column. The new mandatory OpeningHero component reserves x72/y400/w936/h640 for the main image and x72/y1080/w936/h400 for information below. Short title can sit above it. No horizontal thumbnail profile card. Supporting text still needs actual planned IdeaReveal entrances; hand geometry remains independent and uses the existing SketchReveal/hand asset when selected.

Actual DOM checks require one hero, its declared loaded bitmap and info area. Geometry is normalized to the 1080x1920 canvas, with minimum frame and contained-image sizes, upper-frame image placement, below-image gap and subtitle clearance. Hidden image ancestors are rejected. The check waits for image load/natural dimensions rather than racing the loader. Pixel subject bounds inside an image remain a visual QA responsibility.

Prompts recommend a preferably 3:2 landscape asset with a prominent 75-90% width subject and modest white margins; no huge blank canvas. Canonical instructions, code example, AGENTS, sketch guide and policy agree. These layout constraints apply to the opening, retaining body flexibility.

Validation: 152 tests in 34 files passed, TypeScript passed, 39 mapped files byte-identical, repeat sync already synced. A real Remotion browser render of the new layout passed using the existing Festinger image solely as a layout fixture; missing-hero thumbnail and scaled-down hero variants were blocked. Preview/fixture/proof live under that video's .work/qa/hero-layout/. The old image was not regenerated or restyled; original video source and MP4 were not changed. No direct Antigravity execution was performed.
