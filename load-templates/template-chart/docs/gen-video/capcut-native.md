# Optional native motion export (schema-verified experiment)

Production default stays LEGACY: original hybrid scene clips plus editable voice/captions.
Do not enable native by default until CapCut visual behavior is verified. No GUI automation
is required by this contract. Never equate SDK serialization with app visual acceptance.

Config/capcut.json may set `exportStrategy` to LEGACY, AUTO, HYBRID or NATIVE_PREFERRED.
AUTO currently retains clips because the native visual capability profile is unverified.
HYBRID and NATIVE_PREFERRED are explicit experimental modes. AI still writes only the
existing scene.behaviors intent. The adapter generates geometry, assets and keyframes.

Workflow: author/prepare original plan -> optional
`node scripts/capcut-native-prepare.mjs <slug>` -> existing full template verify ->
`node scripts/capcut-render.mjs <slug>` -> existing capcut-draft.py.
capcut-render automatically prepares and re-verifies if native preparation changed files.
Use a fresh video/test slug to compare modes. Existing clips/drafts retain the normal
refusal-to-overwrite contract; preserve replaced outputs in that video's .work/.

Only stable surviving plain-text table rows are native candidates in this release.
Removed/collapsing/highlighted rows, scan colors, numeric animations, grouping, cameras
and cross-carry remain in the original clip, with per-object fallback reasons.
Native rows hand off AFTER the original entrance, then use ID-bound reflow tracks.
The plate hides exactly those rows at the same frame. Original custom SVG/React, paper,
title, headers and complex effects remain in the plate; no whole-video flattening.

HYBRID gives row images native Y keyframes, retaining measured typography as pixels.
NATIVE_PREFERRED additionally keeps compatible single-line Segoe UI Semibold labels
as native text; multi-line/unknown-font labels stay rasterized. It copies the required
font locally and falls back to raster text if absent. Caption font rules are unchanged.
Native position/scale/rotation/video-opacity serialization uses installed pyCapCut API;
text opacity is rejected because the SDK does not confirm it. Image assets are full
1080x1920 transparent canvases, avoiding unverified crop/anchor reconstruction.

Coordinates follow the existing half-canvas convention and SDK examples. Row smoothstep
is approximated with bounded linear keyframes (analytical chord error <=0.75 pixel;
<=64 intervals). Times are microseconds relative to segment start, including scene offset.
These are structural/numerical checks, not evidence of actual CapCut preview fidelity.

`maxNativeLayers` defaults to 48 and must be 1..128. Budget includes reserved row image
and possible text layers; it never generates a layer per character. All geometry,
manifest, PNG/font assets, plates, logs and backups stay inside videos/<slug>/.
Every export validates original full QA, source/manifest/asset hashes, canonical row
programs, scene media and timing. Native fallback never silently drops a row.

Inspect .work/native-export-report.json for actual row/text/keyframe counts and reasons.
GUI status must remain GUI_VALIDATION_NOT_AVAILABLE_USER_DISABLED for this release.
Changing to LEGACY runs native-prepare/capcut-render to restore original scene media;
direct export of a stale plate is rejected. No model or /gen-video syntax changes.
