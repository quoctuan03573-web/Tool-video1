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

# /gen-video [--template <id>] [--audio=<mode>] [--gemini <voice-name>] [--elevenlabs <voice-id> [--model <model>]] <context> - Video Generation Router

## Automatic /gen-video routing

Only when CapCut is explicitly requested, follow docs/gen-video/capcut.md for draft storage and discovery. The default MP4 route creates no draft or junction.


Whenever /gen-video is invoked, read docs/SKILL-GEN-VIDEO.md,
docs/gen-video/mp4.md and docs/gen-video/storage.md before executing.
The default deliverable is videos/<slug>/output/video.mp4. Complete Steps 7-8:
build the selected template as a full Remotion composition, verify it, then run
node scripts/video.mjs <slug> --render. Keep all per-video source, assets, logs,
temporary files and caches inside videos/<slug>/. Preserve the selected template's
visual style, animation, captions and QA requirements. Use only the main approved
MP3 by default; render silent visuals and attach public/voice.mp3.
Do not create a CapCut draft or discovery junction unless explicitly requested.
Read docs/gen-video/capcut.md only for an explicit CapCut deliverable.



## Google Docs text and images

For a Google Docs script link, read docs/gen-video/document-source.md and run the import-document helper after Setup, before Planner/Teller. Read the ordered text AND image manifest, inspect supplied images, and keep documentImageMap in spec. Do not silently import only text or substitute user images. Access failure requires an authorized export/local DOCX; never change sharing or bypass sign-in. This applies to every template.

## Mandatory per-video storage

Read docs/gen-video/storage.md before Setup/Coder for EVERY template. All video-specific source, media, audio, captions, reviews, exports and render scratch belong under videos/<slug>/ only. Use scripts/video.mjs; never generate video content in shared src/ or public/<slug>/. This storage contract overrides legacy paths in template examples.

## Reusable Illustrated Paper Clean contract

When creative/illustrated-paper-clean is selected (by --template or template.txt), EVERY agent must read docs/templates/creative/illustrated-paper-clean.md in full before Planner/Spec/Coder. Apply its current reusable contract to all future videos; do not rely on old sample scenes or chat memory. Use packaged tools/runtime guards, preserve approved-script captions, declare and actually implement main-visual sketches and justified emphasis, and perform its QA. Never disable a guard to finish. Fix failures in the current task. Other selected templates retain their own contracts.


## Trigger

Run when the user types:

```text
/gen-video <context>
/gen-video --template <template-id> <context>
/gen-video --audio=<mode> <context>
/gen-video --template <template-id> --audio=<mode> <context>
/gen-video --gemini <voice-name> <context>
/gen-video --elevenlabs <voice-id> <context>
/gen-video --elevenlabs <voice-id> --model turbo v2.5 <context>
/gen-video --template <template-id> --gemini <voice-name> <context>
/gen-video --template <template-id> --elevenlabs <voice-id> <context>
```

`<mode>` must be one of `full`, `music`, `sfx`, or `voice-only`. Flags may
appear before the context in any order. `--gemini` and `--elevenlabs` set a
per-video TTS voice override for this generation only. Strip recognized flags
before validating or writing the context.

The selected template document defines any additional input contract, such as a
required public URL, article page, media source, or demo target. Do not encode
template-specific input rules in this router.

## Core Model

Every generation uses a registered template and writes `videos/<slug>/spec.json`.

- Without `--template`, use `creative/free-style`. If it has been removed, halt
  and list remaining registered templates; require an explicit --template.
- With `--template`, validate the ID in `src/templates/registry.ts`.
- Without an explicit audio request, use `voice-only` for every template; ignore template audio defaults.
- With `--audio`, apply the generic Audio Mode Contract below. It overrides
  conflicting music or SFX requirements in the selected template document.
- With `--gemini`, write a per-video Gemini voice override. If `--gemini` is
  the only voice flag, force Gemini as the TTS provider for this generation.
- With `--elevenlabs`, write a per-video ElevenLabs voice override. If
  `--elevenlabs` is the only voice flag, force ElevenLabs as the TTS provider
  for this generation.
- With both voice flags, write both overrides and keep normal provider priority:
  ElevenLabs first, then Gemini fallback.
- The registry `behavior` field identifies whether the template is `fixed`,
  `hybrid`, or `creative`.
- The selected template document is the source of truth for visual decisions,
  input requirements, lifecycle hooks, spec schema, and coder workflow.
- Google Docs/Drive links are source containers only. Across all templates,
  never render `Google Docs`, `Google Drive`, `docs.google.com`, `gg doc`, or raw
  document URLs as visible source/title/badge text. When a document author is
  known, use only that author name for viewer-facing attribution; when no author
  is known, omit the visible attribution instead of using the platform name.

Templates fall into three behavior classes:

| Class | AI freedom |
|---|---|
| Fixed | Fill the provided schema and use existing template components |
| Hybrid design system | Preserve the style system, but create content-specific scenes when required |
| Creative direction | Design and code a new visual language for the video |

Do not assume all templates are fixed. Read the selected template document.

## Audio Mode Contract

The narration track is always generated and rendered. `--audio` controls
background music and generated transition SFX:

| Flag | Background music | Transition SFX |
|---|---:|---:|
| `--audio=full` | Yes | Yes |
| `--audio=music` | Yes | No |
| `--audio=sfx` | No | Yes |
| `--audio=voice-only` | No | No |
| omitted | No | No |

When omitted, write voice-only to audio.txt. Omit all auxiliary audio, including paper-turn.wav. This rule overrides template audio defaults. This contract applies to every registered template; do not create duplicate
template IDs merely to represent an audio mode.
When checking a template-specific completion checklist, reinterpret its
music/SFX assertions through this contract whenever `audio.txt` is not
`template`.

- Music-enabled modes must set `video.bgMusic` to the selected template's
  configured `defaultBgMusic` from `src/templates/registry.ts`. If the selected
  template has no configured default music, use
  `assets/news/music/sonican-tech-news-information.mp3` from
  `public/assets/creative/manifest.json`. Halt if that fallback track is not
  available.
- Music-disabled modes must set `video.bgMusic` to `null` and pass `null` to
  the template layout.
- SFX-enabled modes should use a template's native SFX system when available.
  Otherwise use the shared curated scene-entry SFX contract from
  `src/templates/creative/free-style-sfx`: add one meaningful `entrySfx` cue to
  every scene and render it at that scene's `startFrame`.
- SFX-disabled modes must omit SFX cues and must not render an SFX audio layer.
- Some existing creative spec schemas expose `audioDesign.mode` with only the
  legacy values `silent | sfx`. Treat that field as an SFX switch, not as the
  complete audio policy:
  - `full` or `sfx` → `audioDesign.mode: "sfx"`
  - `music` or `voice-only` → `audioDesign.mode: "silent"`
  - `template` → preserve the selected template's existing value
  - regardless of this legacy field, `video.bgMusic` and `audio.txt` decide
    whether background music renders
- Keep SFX restrained and narration-safe. Do not add meme, error, confirmation,
  impact, or decorative UI sounds.
- The flag does not mute narration. Source-media audio explicitly required by a
  template keeps following that template's media contract.

## Template Lifecycle Hooks

Templates may override the common pipeline through instructions in their own
`specDocPath`. Treat the following as optional hooks:

| Hook | When it runs | Typical responsibility |
|---|---|---|
| Input contract | Before Step 1 | Validate required URLs, media, or other context |
| Preflight / acquisition | Immediately after Step 1 | Fetch or inspect source assets before planning |
| Planner / Teller override | Steps 2-3 | Replace common segment count, inputs, or script structure |
| Early completion / stop | At the point declared by the template | Stop successfully or fail before unnecessary TTS/STT/render work |
| Spec override | Step 6 | Define template-specific schema and asset mapping |
| Coder override | Step 7 | Select fixed components or content-specific implementation |
| Verification override | Step 8 | Add template-specific frame or media checks |

If a hook is absent, use the common pipeline unchanged. A hook may override only
the phase it explicitly covers; all other common rules still apply.

When adding a template, put special behavior in that template's document, not in
this router. The router should change only when the pipeline itself gains a new
generic phase or hook type.

## Compact routing for Synthetic and Template-chart

For creative/synthetic and creative/template-chart, read gen-video/compact-context.md first instead of eagerly loading both full template documents and all source. Load capability references before first use. This exception overrides the full-read directions for these two templates below, while all audio, storage, source and full QA requirements remain mandatory.

## Progressive Loading

Read only the documents required for the current step:

1. Read this router first.
2. Resolve the selected registry entry and read its `specDocPath`. Identify its
   input contract and lifecycle hooks before running Step 1.
3. Read [`gen-video/common-pipeline.md`](gen-video/common-pipeline.md) for Steps
   1-5 and Step 8. Apply only the hooks declared by the selected template.
4. If registry `behavior` is `creative` or `hybrid`, read
   [`gen-video/creative-quality-contract.md`](gen-video/creative-quality-contract.md).
5. Before coding Remotion, read `docs/remotion-best-practices/SKILL.md`, then only the rule files needed by the selected design.
6. Before final render, read [`gen-video/verification.md`](gen-video/verification.md).

Do not load every template document or every Remotion rule.

## Execution

### Steps 1-5: Content And Audio

Before Planner chooses a visual effect, query
`node scripts/ai-context.mjs --find-components "<visual intent in the user's words>"`.
Load details only for the chosen ID with `node scripts/ai-context.mjs --component <id>`.
Chart and Synthetic also include `localComponentCandidates` in their compact brief.
See [local component discovery](gen-video/local-component-discovery.md) for the existing creative fallback.

Follow `docs/gen-video/common-pipeline.md`:

1. Setup generation directories and choose the template.
   For Google Docs input, import text/images using docs/gen-video/document-source.md
   before Planner/Teller; use its source manifest instead of scraping Docs as an article.
   Then execute the selected template's preflight/acquisition hook, if present,
   including any declared early-stop condition.
2. Create `plan.json`.
   Apply the selected template's Planner override, if present; otherwise use the
   common Planner contract.
3. Create `script/script.json`. Apply the selected template's Teller override,
   if present; otherwise use the common Teller contract.
4. Generate or reuse `voice.mp3`. Reuse a valid existing take. For failed alignment, apply the automatic recovery
   contract in common-pipeline.md before asking the user.
5. Generate `timeline.json`.

### Step 6: Spec

If the selected intent needs a screenshot and measured regions, follow
[web capture and camera](gen-video/web-capture-camera.md) before finalizing the Spec.
Keep the capture and its layout in the same slug. Coder must use the saved
capture-relative coordinates with the selected camera.
For a template with an opt-in web demo binding, resolve its slug-specific
configuration and cues with the [template binding workflow](gen-video/template-web-demo-binding.md).

Carry the selected ID, props and aligned cue into the Spec. At Coder, import the
local export and check the frames before, during and after the cue. If no candidate
fits, use the template's usual creative path.

Inputs:

- `videos/<slug>/template.txt`
- `videos/<slug>/audio.txt`
- `videos/<slug>/voice.json`, when a per-video voice override was supplied
- `videos/<slug>/plan.json`
- `videos/<slug>/script/script.json`
- `videos/<slug>/public/timeline.json`

Process:

1. Read the selected template ID from `template.txt`.
2. Read and validate the resolved audio policy from `audio.txt`. Treat a
   missing or invalid file as a missing required input and halt.
3. Find its `specDocPath` in `src/templates/registry.ts`.
4. Reuse the selected template document loaded before Step 1 and apply its Spec
   override. Re-read only the relevant section if needed.
5. If registry `behavior` is `creative` or `hybrid`, also read
   `docs/gen-video/creative-quality-contract.md`.
6. Derive timing using the shared timing contract in
   `docs/gen-video/common-pipeline.md`.
7. Apply the Audio Mode Contract after template-specific spec rules so an
   explicit `--audio` value wins over conflicting template defaults.
   Do not ask the AI to choose background music by story mood; copy the
   configured `defaultBgMusic` from `src/templates/registry.ts` whenever music
   is enabled.
8. Write `videos/<slug>/spec.json`.

Verify that every scene has audio-derived timing and that scene durations sum to
`totalFrames`.

If `timeline.json` reports a duration outside the desired short-form target,
adapt the video to the existing audio instead of going back to Step 4. Adjust
scene grouping, visual pacing, and `defaultDuration`. For alignment failures,
follow the separate automatic recovery contract in common-pipeline.md.

### Default output after Step 6

Follow [MP4 output](gen-video/mp4.md), then complete Steps 7–8 and the MP4 completion contract below. CapCut export is optional and runs only when explicitly requested; its template-specific layout and story QA still apply where relevant.

### Step 7: Coder

Inputs:

- `videos/<slug>/spec.json`
- selected template document
- `videos/<slug>/public/timeline.json`
- `videos/<slug>/public/voice.mp3`

Process:

1. Read the selected template's coder workflow.
2. Read `docs/remotion-best-practices/SKILL.md`.
3. Read only relevant Remotion rules, such as animations, sequencing, charts,
   subtitles, transitions, images, or fonts.
4. Remove stale generated scene files only when the selected template workflow
   requires regenerating `videos/<slug>/src/scenes/`.
5. Implement the spec.
6. Enforce the resolved audio policy from `audio.txt`: render exactly the
   requested music/SFX layers and do not infer audio behavior only from a
   template ID suffix or legacy `audioDesign.mode`.
7. Generate this video's Root.tsx and video.json inside videos/<slug>/ as specified in docs/gen-video/storage.md; never update the shared tool entry.
8. Run `node scripts/video.mjs <slug> --check`.

Template behavior:

- **Fixed template:** do not introduce unrelated colors, layouts, or animations.
- **Hybrid template:** preserve its design system and create custom scenes as
  required by its template document.
- **Creative template:** create distinct content-driven scenes and satisfy the
  creative quality contract.

### Step 8: Verify And Render

1. Follow `docs/gen-video/verification.md`.
2. Fix visual collisions, overflow, unreadable text, timing issues, and weak
   scenes before final render.
3. Render using Step 8 in `docs/gen-video/common-pipeline.md`.

## Completion Contract

A generation is complete only when:

- `videos/<slug>/audio.txt` exists and contains the resolved audio policy.
- `videos/<slug>/spec.json` exists.
- `videos/<slug>/public/voice.mp3` and `videos/<slug>/public/timeline.json` exist.
- TypeScript compiles.
- Required representative frames were inspected when required by verification rules.
- Scene timing matches the audio-derived total duration.
- `videos/<slug>/output/video.mp4` exists.

On success, report:

```text
Pipeline complete. Output: videos/<slug>/output/video.mp4
```

## Error Handling

- Empty context: report correct usage and halt.
- Unknown template ID: list IDs from `src/templates/registry.ts` and halt.
- Unknown or repeated `--audio` value: report the four accepted values and halt.
- Existing generation directory: report the conflict and halt.
- Recoverable generated code/spec/layout contract failures: repair source/spec and rerun the affected checks within the current task; preserve existing audio. Do not remove guards or silently skip checks.
- Caption alignment mismatch: inspect the word/time diagnostics and review the affected audio; correct a verified recognition error or follow authorized audio repair. Do not hide a speech/content mismatch with captions.
- Missing credentials/input, unavailable service after bounded retries, or unverified audio requiring external review: report the step and concrete blocker clearly.
- Do not silently skip failed verification or rendering.

## Template Chart visual-first direction

For creative/template-chart, automatically read both docs/templates/creative/template-chart.md
and docs/templates/creative/template-chart-visual-director.md before Planner/Spec/Coder.
New plans use schemaVersion 2: the AI designs a visual explanation from meaning,
using arbitrary primitive compositions or per-video custom components. Built-in
charts are optional tools, not a closed scene catalog. Narration and subtitles
must stay separate from concise visual labels. Never auto-copy narration into
theory, never default to paragraph-only explanation, and never insert the old
illustrative-data footer. Preserve source/synthetic metadata and factual accuracy.
Keep custom source/assets local to the video, run story audit and runtime layout
QA, and reverify whenever video source/custom code/assets change.
