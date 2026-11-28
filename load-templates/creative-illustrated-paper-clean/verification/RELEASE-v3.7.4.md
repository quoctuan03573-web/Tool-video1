# Full-visibility contract 3.7.4

Latest Scene2 source recovered read-only from the retained video bundle uses a
480px SketchReveal around a taller five-row SurveyTable plus illustrative note.
The SVG foreignObject clips the final rows; following cards can overlap them.
Previous checks only inspected the figure itself, not all ancestor clip bounds,
and waited for unrelated late secondary entrances before inspecting main data.

New browser guard checks table/DataFigure bounds against SVG/foreignObject,
clipping/scrolling ancestors and the canvas; it also checks later visible opaque
foreground blocks within the live scope. Main figures are inspected after their
own main sketch/title motion, before unrelated late notes. A figure inside its
own IdeaReveal waits only for that ancestor entrance to finish; existing actual
identity/mode/timing checks remain. No automatic content truncation or resizing.

Canonical docs, shared frontend guide, data-layout guide, policy and AGENTS now
require complete header, every row/column, final labels/notes and no occlusion.
Agents must measure actual intrinsic height after font load, allocate sketch
viewport and space below it, or split without dropping data or shrinking text.
QA must include post-sketch, before/after notes and final frames, with row counts.

175 tests / 40 files and TypeScript pass. Browser QA: a complete five-row survey
renders before and after the later note. Four positive stills including hand
reveal and repeated backward seek; repeat hashes match. At frame210, before
note620, all three negative fixtures fail: SVG480px clipping, HTML hidden clip,
opaque foreground cover with pointer-events:none. Final before/after-note
positive frames were visually inspected. QA is under the video's .work/qa/visibility.
No production video source, script, captions, voice or MP4 was changed; original
MP4 hash checked before/after. Installed package was upgraded and repeat sync
reports already synced. Antigravity itself was not executed.

Limits: geometry cannot prove coverage of arbitrary custom masks/clip-paths or
bitmap pixels, nor infer every stacking/paint arrangement. Mandatory source and
pixel QA remains. This is a durable template policy and runtime change for all
future videos selecting this template, not a claim that every possible AI/CSS
error has become impossible. Opening, hand choreography and other policies stay.
