# Release 3.1.0

Installed template and load-templates payload match byte for byte.
- 90 unit tests passed; shared TypeScript check passed.
- Five actual browser render cases passed: valid frame; blocked missing main sketch,
  false text-only classification, wrong bands and wrong caption text.
- Every existing video file hash was checked unchanged; no video was regenerated.
- New Gemini direction prompt and existing-audio reuse tested without API calls.
  No newly generated voice was heard/verified; consistency is not guaranteed.
- Source schema is stricter: old source may need new visualPlan classifications,
  coverage, path reasons and continuation reasons before rerender. Exported MP4s
  remain unchanged.
- Generic JSX semantic importance and visual layout differences still require
  agent review; automated metadata/runtime checks do not replace visual/audio QA.
- Fresh installation integration runner was not rerun in this release.
