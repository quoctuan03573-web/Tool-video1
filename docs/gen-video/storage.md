# Per-video storage contract (all templates)

Default deliverable: videos/<slug>/output/video.mp4. CapCut drafts and discovery
junctions are created only when explicitly requested.

This is mandatory for every /gen-video, including templates added later. It
overrides legacy storage paths in template examples without changing design.
Read before Setup and Coder. Never put generated video content in shared src/,
public/<slug>/, project tmp/, out/, or an external QA folder.

```
videos/<slug>/
  context.txt, template.txt, audio.txt, voice.json, plan.json, spec.json
  video.json                 # compositionId, sharedAssets, optional inputProps
  script/script.json         # approved source of narration/captions
  src/Root.tsx               # registerRoot + Composition for THIS video
  src/Video.tsx, VideoContent.tsx, scenes/, approvedScript.json
  public/                    # voice.mp3, timeline*.json, illustrations, evidence,
                             # footage and copies of used shared media
  output/                    # final video.mp4 only
  .work/                     # temporary files, bundle, logs, browser profiles
```

Shared project src/templates, src/tokens, scripts, docs, public/assets,
public/watermark.png and node_modules are tools/reusable assets. Never mutate
these during generation. Shared library assets are installed once, not created
per video in shared directories. Assets generated for a video belong to its
public/ even if inspired by a template. No junctions to external video storage.

## Setup and media

Create all folders above inside videos/<slug>. TTS, STT, article-video,
source-evidence and record-demo helpers write directly into that video's public.
All local media paths used by staticFile are relative to that public directory:
`staticFile('voice.mp3')`, `staticFile('evidence/image-1.png')`, NOT slug-prefixed.
Never modify .env to store a video's config. Keys remain in shared .env only.
For external image/audio generators, copy the needed result into this video's
public before wiring it; remove only the generator's redundant local copy if
it is explicitly owned by this generation and safe to delete.

List exactly the used reusable assets in video.json.sharedAssets, relative to
shared public/: hand PNG, selected music/SFX, watermark when present. The runner
copies only missing listed files into the video's public/, keeps existing copies
unchanged, and never copies the entire shared media library. Prefer frozen local
assets to remote URLs so later rerenders do not depend on remote availability.

```json
{"storageVersion":2,"compositionId":"Video","sharedAssets":["assets/illustrated-paper-clean/writing-hand-reference.png"]}
```

## Coder and validation

Generate all content TS/TSX/JSON under videos/<slug>/src. Import reusable code
from shared src/templates by correct relative path (from video src/ use
`../../../src/templates/...`, from scenes/ use `../../../../src/templates/...`).
Do not copy template libraries into each video, nor modify shared Root.tsx.
The per-video Root registers the composition, dimensions, FPS, duration, slug;
it must not import another video's source. Keep the approved script in the
video's script/; any browser-safe copy belongs in that video's src/.
Filter API keys out of browser props and imported config. Do not import .env.

Caption helper example:
```
node scripts/caption-align.mjs videos/<slug>/public/timeline.json videos/<slug>/script/script.json videos/<slug>/src/scenes/timelineData.ts
```

Use the storage-aware runner (run from project root):
```
node scripts/video.mjs <slug> --check
node scripts/video.mjs <slug> --still 150
node scripts/video.mjs <slug> --frames 140-170
node scripts/video.mjs <slug> --render
node scripts/video.mjs <slug> --studio
```
`npm run render -- <slug>` renders; `npm run studio -- <slug>` previews.
Runner uses only the selected video's entry/public, disables shared bundle cache,
keeps bundle and OS render scratch under that video's .work. Browser binaries,
dependencies and tool installations remain shared. Never replace runner with
legacy `remotion render src/Root.tsx` or default out/ output.
Custom Playwright tools must set browser userDataDir/downloadsPath/artifacts
under the video's .work; risk-based QA stills stay only in .work/qa/.

## Completion and deletion

Audit that all generated source, media, logs and QA artifacts are inside the
selected video directory. Do not create persistent per-video caches outside it.
After verifying the finished MP4, temporary .work may be cleaned safely; keeping
it is also allowed because deleting this video removes it. Never delete another
video's folder, template library, shared assets or node_modules during generation.
Deleting videos/<slug> removes that video's locally stored data and must not
break tool entrypoints or other videos. No automatic deletion of final MP4/source.

Historical audio files migrated from public/ are preserved under matching slugs.
Legacy videos whose source had already been overwritten cannot automatically be
made reproducible. Unattributed old scratch/exports are in legacy-workspace-review;
inspect that archive before deleting. A locked historical fixture may need Windows
to release its lock before it can be moved; never bypass file locks by deletion.

Output policy: deliver only the final video. Review PNGs/clips are internal temporary QA in .work/qa, automatically removed by scripts/video.mjs after successful final rendering. Do not recreate review files in output or copy them beside the delivered MP4.
