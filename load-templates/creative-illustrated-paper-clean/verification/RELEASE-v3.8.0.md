# Whole-template review 3.8.0

Scope: all private runtime/components/guides of creative/illustrated-paper-clean,
compared against all six scenes in the latest SPSS survey video. Other template
families and existing production video/source/voice/captions are unchanged.

## Findings and repairs

1. **Persistent custom mask (critical).** Scene3 had three narrow custom paths
   unrelated to most chart/legend geometry. SketchReveal retained their mask
   forever, hiding nearly the entire diagram even at the final frame. The old
   readability test explicitly expected this incorrect behavior. ALL completed
   sketches now unmask. Updated regression asserts full content, and a real
   sparse-custom render hashes identically to the unmasked reference pixels.
2. **Guessed fixed heights.** Added intrinsic auto height as the HTML/table/card
   default, waiting for fonts/images before capture. Content above the explicit
   height budget errors instead of shrinking/cropping. Fixed dimensions remain
   available for genuinely fixed SVG/media. Auto height still must fit the scene.
3. **Lifecycle zero measurements.** Full continuous rendering, unlike isolated
   stills, exposed a zero-size ResizeObserver callback when Remotion removed a
   sequence. Disconnected/hidden lifecycle reports are ignored; genuinely empty
   active content and overbudget content still fail. Unit regression and a
   continuous 141-frame scene-boundary render verify the distinction.
4. **Unmarked small labels.** Geometry checks now include all SVG text and custom
   HTML text inside DataFigure, not only caller-marked labels/cells. SVG text
   collisions/bounds are measured automatically. Font32 minimum remains. The
   dense 20–30px three-column service graphic in Scene6 was not a valid example
   of the common frontend; the audit copy uses readable stacked content.
5. **Selective emphasis loophole.** Latest source emphasized every scene despite
   a one-phrase limit. Now, for >=4 scenes, at most ceil(.4*N) scenes may use
   content emphasis, with no three consecutive. Steps use border focus instead
   of automatic yellow fill; DataBars no longer bolds every value. Caption word
   highlighting remains independent. The audit copy keeps only two content cues.
6. **Rules versus real geometry.** Retained shared-column, circular-marker,
   safe-area, clipping-ancestor and opaque-foreground checks; frontend checks
   run after main readiness and skip only still-active local supporting entrances.
   Main-height allocation no longer depends on an agent guessing 460/480px.
7. **Incomplete QA.** Added audit-video.mjs: private source/guide and canonical
   document integrity, approved hand hash, required frontendPlan, composition/
   spec timing and risk-frame rendering for every scene. Each new run clears old
   pass state, writes running/failed explicitly and rejects runtime changes during
   the audit. A successful render report explicitly still requires visual review.
8. **Contradictory documentation.** Replaced the accumulated canonical document
   with one current contract; consolidated AGENTS/README and updated frontend,
   data and motion guides. Obsolete keep-final-custom-mask guidance is removed.
   Historical verification artifacts are explicitly not generation instructions.
9. **Unsupported visual numbers.** The latest service graphic added a 0.6–1.2
   standard-deviation range absent from approved narration. The contract forbids
   invented thresholds; the audit copy omits those additional unsupported visual
   claims. Approved script/audio/captions are not rewritten or fact-checked here.

## Verification evidence

The machine-readable RELEASE-v3.8.0.json records final counts and hashes after
completion. Tests include updated custom-mask expectations, video-wide emphasis,
measurement lifecycle and prior visibility/layout/caption/voice contracts. All
private Node modules receive syntax checks; TypeScript is checked independently.

An isolated browser regression compares completed sparse-custom mask output with
the full unmasked image, checks auto height with wrapped long survey questions,
and rejects an insufficient auto-height budget. Full-video audit renders 138 risk
frames across six scenes; final, primary-reveal, supporting-reveal and transition
frames are inspected. A continuous full-length audit MP4 additionally exercises
the complete scene lifecycle. Source/spec/voice/MP4 of the original video are
hashed before and after, rather than overwritten for the test.

Audit source and assets are a separate QA copy under the video's .work/qa/full-audit;
it keeps the existing voice, approved script and caption timings. Scene3's diagram
and the dense final graphic are reflowed there to prove the common runtime and
rules, not shipped as new stock scene content. Existing output/video.mp4 remains.

Limits: no actual Antigravity run or new TTS/image generation is claimed. Render
and text tests do not verify pronunciation or the scientific claims of the user's
approved narration. Arbitrary CSS/bitmap semantics still require source and pixel
review. This review fixes the identified defects and adds regression gates; it
does not promise that every possible future AI error has become impossible.
