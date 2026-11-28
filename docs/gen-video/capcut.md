## Main MP3 only — default for every project and template

Unless the user explicitly requests additional audio for the current video, use
`voice-only`, including when reopening an older project with stale `sfx`, `full`
or `template` settings. The only audible source is `public/voice.mp3` (the main
approved MP3). Do not add/copy music, cursor-click.wav, tech-ping.wav,
paper-turn.wav, whooshes, transition sounds or any other auxiliary audio.
Template examples, manifests, audioDesign, +Audio SFX names and imported plans
never count as a user request. Keep config/capcut.json audio empty and omit
unused audio from sharedAssets. Mute all source footage and rendered scene clips.
Before delivery verify that the draft has only the main narration audio material
and track, and every video segment is muted. For final MP4 renders, use silent
visuals and attach only the main MP3. Additional audio requires an explicit user
request for this video; never infer consent from a template or old project config.

# Optional CapCut output — explicit request only

The default /gen-video deliverable is output/video.mp4; follow mp4.md. Apply the instructions below only when the user explicitly requests an editable CapCut draft. Complete script, TTS, verified transcription and audio-derived planning first. Preserve the selected template and its QA requirements.

- Keep all generated inputs, assets and draft files under videos/<slug>/. Store the edit plan in config/capcut.json. Keep reusable media actually used by this video in public/. Use .work/ for scratch, logs, intermediate downloads, browser profiles and caches. Configure TMP, TEMP and TMPDIR to .work/temp before running helpers. Disable persistent external per-video caches, global draft registration and cloud sync in this workflow. If a helper cannot place its per-video files locally, use a compatible helper or report the blocker.
- Install the shared dependency once with python -m pip install --no-cache-dir -r scripts/requirements-capcut.txt. The installed library is a tool dependency shared across videos.
- The edit plan has a scenes array of objects with start (seconds, first 0), media (path relative to videos/<slug>) and optional title. Plan a meaningful local image or clip for each scene. Clip sources must cover the planned duration. An optional audio array has role, media, start, duration and volume. Use it for the chosen music and SFX, respecting audio.txt and using local copies of any shared assets.
- Require the verified timeline and caption check from transcription. Run python -B scripts/capcut-draft.py <slug> from the project root. Inspect the resulting draft and report its exact name and parent. Each videos/<slug>/ is the draft itself. Put draft_content.json and draft_meta_info.json directly in that folder alongside config/, public/ and .work/. Select videos in Bản nháp → Lưu vào; the displayed path may end in videos/CapCut Drafts, handled by the discovery junction below. CapCut may append CapCut Drafts when using its picker, so verify the displayed path. Do not nest drafts inside another CapCut Drafts or project folder. Open the named project and export MP4 from CapCut when editing is finished.
- Application-managed storage such as CapCut cache after opening and exporting is controlled in CapCut. Keep Auto Sync off if the project must stay local and choose output/ under the video folder when exporting.

Example config/capcut.json:

```json
{"scenes":[{"start":0,"media":"public/illustrations/opening.jpg","title":"Tiêu đề"}],"audio":[]}
```

## Illustrated Paper Clean mapping

Read template.txt in the exporter. Both creative/illustrated-paper-clean and
creative-illustrated-paper-clean select the paper adapter. It creates an opaque
#FFFDF8 background track, #25352E text, wrapped titles and captions, and fits the
whole scene image inside the body area. Generate scene artwork in the template's
colored sketch style. Titles and captions remain editable text tracks.
This adapter currently implements the paper appearance and image layout.
The handwritten title, hand sketch reveal, cards, emphasis and transition recipes
require additional CapCut implementations. Report missing features explicitly.
Do not describe a generic image slideshow as the full template.

## Hybrid template conversion

Default for a scene needing handwriting, hand sketch, chart choreography,
complex card motion or page transition is a Remotion clip using the selected
template's actual components. Generate its TSX entry inside src/ and keep its
duration and dimensions consistent with the audio-derived scene. Render the
visual scene with its title and paper background, without captions or narration.
Use showSubtitles=false on IllustratedPaperLayout for these visual-only clips.
Follow the selected template's scene and visual QA. Native editable scenes may
use local illustrations and editable titles. Do not replace a complex template
scene with a generic slideshow merely because the final editor is CapCut.

Declare renders in config/capcut.json, each with entry (video-relative TSX),
compositionId, output (public/rendered/scene-id.mp4) and optional inputProps.
Declare any required reusable files in sharedAssets, copied into this video's
public/. Run node scripts/capcut-render.mjs <slug> before capcut-draft.py.
Each generated clip has its own composition whose duration equals that scene.
Reuse a valid existing clip by omitting its job on subsequent runs.
The helper refuses to overwrite clips and keeps bundle/scratch under .work/.

Reference the output in scenes[].media with renderMode="remotion". These are
full-frame clips containing their scene title. Omit scenes[].title for them.
The exporter keeps them at full frame without adding the native paper image
layout. Narration, captions, SFX and music remain separate editable tracks.
Rendering a visual scene fixes its internal appearance in that clip. CapCut
still permits trimming and replacing it.

For native scenes, optional intro must be an exact IntroType member name
available in installed pyCapCut. Inspect its metadata to choose the intended
effect and visually verify it in CapCut. Unknown effect names fail explicitly.
Keep chosen effects in the scene plan, never substitute arbitrary enum entries.

## CapCut 9.7 discovery correction

The app appends CapCut Drafts to the selected videos directory.
Keep project data in videos/<slug> and create only a directory junction
videos/CapCut Drafts/<slug> pointing to it. This is the sole permitted
discovery link, outside the per-video directory, and contains no copied media.
Metadata uses the discovery path so it matches the app's displayed save location.
On deletion remove this junction itself with rmdir (without /s) after validating
that it is a junction targeting the named video, then remove the video directory.
A leftover junction consumes negligible space but should be removed for a clean list.


## Data motion and spoken subtitle groups

For Illustrated Paper Clean, choose numeric, bar-chart or model animation when
it explains a spoken relationship. Shared components are AnimatedNumber,
AnimatedBars and AnimatedModel in src/components/DataMotion.tsx. Use them in
per-video Remotion scene entries, set exact values from the approved script,
and align startFrame/durationFrames with narration. Keep the paper palette and
safe area. AnimatedBars supports from/value for increases and decreases.
AnimatedModel draws each edge progressively with a traveling dot.
Render only the required scene clips through capcut-render.mjs.

CapCut subtitles for this template default to 3 words per timed text clip.
Set captionWords: 1 for one word at a time or captionWords: 3 for three words
in config/capcut.json. Each group starts at its first spoken word and ends at
the final word's STT time. Caption spelling remains the approved text.
This replaces whole-sentence captions in the CapCut export.


## Narration-led illustration and theory timing

The AI must design illustrations from the script: diagrams, charts, plotted
curves, data tables, scene artwork or a combination. Reuse shared components
where appropriate. Use code/SVG for precise charts and diagrams; generate bitmap
artwork when needed. Store all outputs within this video's public/. Select each
visual for the explanation it conveys. Use source values from the script.
When numbers are invented purely for demonstration, label them clearly as
illustrative; never present invented results as real research findings.

Visible theory must follow narration. Derive start/end from aligned words and
record each block in config/capcut.json under theory, an ordered array of
{text,start,end} with seconds. Show a short complete idea or 1–3 word group when
that phrase begins, replace it with the next block when appropriate, and do
not display later explanations at scene start. The exporter creates an editable
Theory track for these timed blocks. Blocks on this track must not overlap.
Keep scenes[].title short; do not place the whole explanation in a title.
Theory text is distinct from subtitles, which follow captionWords.

For Remotion clips containing theory, apply the same word-derived start frames
inside the composition. Do not bake future text into a static scene image.
Separate artwork from labels when those labels should arrive later. Synchronize
chart values, bars, nodes, connections and highlights with the spoken claim.
Keep already explained information readable where it helps comprehension.
QA before, during and after each reveal, checking that future text is absent
and that the active explanation matches the current narration.

## Template Chart visual-first override

For creative/template-chart, automatically load template-chart.md and
 template-chart-visual-director.md from docs/templates/creative/ before planning.
Use schemaVersion 2, agent-authored visual direction and arbitrary primitives or
per-video custom components; charts are optional tools. Do not transcribe the
narration into a theory paragraph. Captions and narration remain separate full
tracks; visual labels are concise. Do not automatically add a corner label for
illustrative data. Keep source/synthetic status in metadata and meaningful public
context through narration, scene or publication description when appropriate.
This template-specific user preference supersedes the generic illustrative-label
wording above, without changing the policy for other templates.
