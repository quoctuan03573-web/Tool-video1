## Default deliverable

Follow mp4.md: finish every /gen-video with the verified
videos/<slug>/output/video.mp4. CapCut export is optional and requires an
explicit request. Template-specific QA remains mandatory for MP4 output.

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

# Gen Video Common Pipeline

Read this document for the shared operational steps. Visual design and scene
implementation rules belong to the selected template document.

## Configuration

| Variable | Required | Default | Description |
|---|---|---|---|
| `ASPECT_RATIO` | No | `9:16` | `9:16` or `16:9` |
| `THEME` | No | `dark` | `dark` or `light` |
| `SHOW_SUBTITLES` | No | `true` | Hide only when explicitly set to `false` |
| `ELEVENLABS_API_KEY` | No* | - | Primary TTS provider |
| `ELEVENLABS_VOICE_ID` | No | provider default | ElevenLabs voice |
| `GEMINI_API_KEY` | No* | - | Fallback TTS provider |
| `GEMINI_TTS_VOICE` | No | `Achird` | Gemini voice |
| `GROQ_API_KEY` | No* | - | Primary STT provider |
| `GROQ_STT_MODEL` | No | `whisper-large-v3-turbo` | Groq STT model |
| `STT_API_KEY` | No* | - | Fallback api.stt.ai Bearer token |
| `STT_LANGUAGE` | No | `vi` | STT language |

At least one TTS key is required. Provider priority is ElevenLabs, then Gemini.
At least one STT key is required. Provider priority is Groq, then api.stt.ai.

## Step 1: Setup

1. Parse and remove command flags before treating the remaining text as context:
   - `--template <template-id>`
   - `--audio=full`, `--audio=music`, `--audio=sfx`, or `--audio=voice-only`
   - `--gemini <voice-name>`
   - `--elevenlabs <voice-id>`
   - `--model <model>` only with `--elevenlabs`. Consume the full model name (for example, both tokens in `turbo v2.5`). Reject unknown or repeated model flags.
   - reject unknown/repeated audio values instead of guessing
   - reject repeated voice provider values instead of guessing
   - halt with the usage message if no clean context remains
2. Derive `<slug>` from the clean context:
   - lowercase
   - replace spaces with `-`
   - remove non-`[a-z0-9-]`
   - keep the first 8 tokens
   - prefix `YYYY-MM-DD`
3. Halt if `videos/<slug>/` already exists.
4. Create:

```text
videos/<slug>/script/
videos/<slug>/output/
videos/<slug>/public/
videos/<slug>/src/
videos/<slug>/.work/
```

5. Write only the clean context, without command flags, to
   `videos/<slug>/context.txt`.
6. Select a template:
   - explicit `--template`: validate it in `src/templates/registry.ts`
   - no flag: use `creative/free-style`; if absent from registry, halt and require
     an explicit registered template (do not recreate a removed default)
7. Write the selected ID to `videos/<slug>/template.txt`.
8. Resolve the audio policy and write it to `videos/<slug>/audio.txt`:
   - explicit `--audio=<mode>`: write `<mode>`
   - omitted flag: write `template`
9. If `--gemini` and/or `--elevenlabs` was supplied, write
   `videos/<slug>/voice.json`:

```json
{
  "provider": "gemini",
  "geminiVoice": "Achird"
}
```

Use `"provider": "gemini"` when only `--gemini` was supplied and
`"provider": "elevenlabs"` when only `--elevenlabs` was supplied. Omit
`provider` when both voice flags were supplied so the normal provider priority
can use ElevenLabs first and Gemini as fallback. The accepted fields are
`geminiVoice`, `elevenLabsVoiceId`, and optional `elevenLabsModel`.

Normalize model aliases case-insensitively before writing `voice.json`:
- `v3` → `eleven_v3`
- `turbo v2.5` → `eleven_turbo_v2_5`
- `flash v2.5` → `eleven_flash_v2_5`
- `multilingual v2` → `eleven_multilingual_v2`

Accept the canonical IDs as well. When omitted, leave `elevenLabsModel` absent so ElevenLabs uses `eleven_v3`.

`audio.txt` is the durable source of truth for Steps 6-8. The accepted contents
are `template`, `full`, `music`, `sfx`, and `voice-only`.
`voice.json` is the durable source of truth for one-off TTS voice overrides.

Templates that acquire article media may add template-specific artifacts after
this step. Follow the selected template document before starting Planner.

## Source Label Policy

This policy applies to every template and every viewer-facing string generated
from `context.txt`, `source-context.txt`, article metadata, or document links.

- Treat Google Docs, Google Drive document links, and similar document-editor
  URLs as private source containers for the script/context, not as publishers,
  brands, titles, badges, source labels, or on-screen metadata.
- Never render labels such as `Google Docs`, `Google Drive`, `docs.google.com`,
  `gg doc`, `GDoc`, or the raw document URL in the video.
- If an author, creator, account owner, or explicit user-provided byline is
  available, the only viewer-facing attribution for a document source should be
  that name, for example `Nguồn: <tên tác giả>`.
- If no author can be identified for a document source, omit the viewer-facing
  source label instead of falling back to the platform name.
- Preserve full URLs and platform metadata only inside JSON/text artifacts for
  traceability. They must not appear in visible text, subtitles, captions,
  badges, chips, HUDs, image credits, or end cards.
- For public article/media sources that are not document-editor platforms, keep
  using the selected template's normal attribution rules.

## Document source acquisition (after Setup)

If context contains a Google Docs link, execute docs/gen-video/document-source.md
before Planner. Use imported source-context.txt and source-document.json, not just
an HTML/text excerpt. All document images must receive a scene mapping or a
justified omission in spec; inspect the actual images. Stop on needs-review.

## Step 2: Planner

Input: `videos/<slug>/context.txt`

Output: `videos/<slug>/plan.json`

```json
{
  "title": "Vietnamese title",
  "hook": "Attention-grabbing opening",
  "segments": [
    {"title": "Segment title", "content_summary": "Segment purpose"}
  ],
  "ending": "Closing idea",
  "estimated_duration": 60
}
```

Rules:

- Vietnamese, informative, and neutral unless context requires another tone.
- Target 45-100 seconds.
- Use 3-6 body segments, excluding hook and ending.
- The hook must create immediate curiosity.
- Apply the Source Label Policy before writing any title, segment title, source
  note, or planned viewer-facing text.

## Step 3: Teller

Input: `videos/<slug>/plan.json`

Output: `videos/<slug>/script/script.json`

```json
{
  "script": [
    {"text": "Narration", "type": "hook"},
    {"text": "Narration", "type": "body"},
    {"text": "Narration", "type": "ending"}
  ]
}
```

Rules:

- `type` is `hook`, `body`, or `ending`.
- Every text entry is non-empty Vietnamese.
- Total spoken duration should remain 45-100 seconds.

## Step 4: Audio

If `videos/<slug>/public/voice.mp3` exists, reuse it. Otherwise run:

```bash
node scripts/tts.mjs "videos/<slug>/script/script.json" "<slug>"
```

The script automatically selects the first configured provider unless
`voice.json` forces one provider for this slug. A per-video voice override from
`videos/<slug>/voice.json` overrides the template voice. A template voice from
`src/templates/registry.ts` overrides the generic environment voice.

Verify `videos/<slug>/public/voice.mp3` exists.

### Audio Reuse Guard

`voice.mp3` is an expensive generated artifact and is the source of truth once it
exists. Never regenerate voiceover merely because the duration is longer or
shorter than the target range. If the generated narration duration is outside the
45-100 second target, continue with the existing audio and adapt Step 6 timing,
scene count, pacing, and final render duration to `timeline.json`.

### Recover narration and caption alignment in the same run

A request to generate a video authorizes routine retries for unapproved narration
in that run. Use the selected template's transcription wrapper, or the shared
transcriber if there is no wrapper. A review_required result is a recovery step,
not a request for user confirmation. Read the flagged timestamps and listen to
the affected audio when available. Use any independent recognition attempts
already provided by that wrapper before repeating synthesis.

If recognition still cannot verify the take, make up to two replacement takes
using the same script, provider and voice. Preserve the existing voice and its
timeline, raw transcript and caption-check together in a unique directory under
the video's .work/ before using tts.mjs --force. Transcribe each new take and only
continue with the matching successful report. If no take passes, restore the
prior file set, retaining the failed diagnostics under .work/. Never reuse
timestamps from a different take or fabricate a successful report. Rebuild
audio-dependent planning after accepting a replacement. Duration alone never
justifies synthesis. A user-approved take stays protected unless the user
authorizes replacing it.

Continue automatically through spec, layout repair, rendering, and editable
CapCut export after alignment passes. Only ask for input when available recovery
fails, a user-approved take would need replacing, or essential input/access is
missing. When stopped, report the exact unresolved step, attempts and artifacts.

## Step 5: Transcribe

Run:

```bash
node scripts/transcribe.mjs "<slug>"
```

The script uses Groq first when `GROQ_API_KEY` is set, then falls back to
api.stt.ai when `STT_API_KEY` is set.

If the SELECTED template explicitly provides private transcription/caption tools,
use those only for that selection. Otherwise use the shared commands here; never
apply another template's normalization, retries or requirements globally.

The common transcription core owns provider requests, timestamp validation,
bounded attempt execution and per-video storage. It takes an explicit aligner
and optional profile; it contains no template terms or selected-template imports.
The default CLI keeps the existing common aligner/model and API-error fallback.
Alignment retries/extra models are opt-in settings supplied only by the selected
template's wrapper. See transcription-tools.md when adding such an integration.


Output: `videos/<slug>/public/timeline.json`

```json
{
  "duration": 68.4,
  "segments": [
    {"start": 0, "end": 2.4, "text": "Exact transcript segment"}
  ],
  "words": [
    {"word": "Exact", "start": 0, "end": 0.3}
  ]
}
```

- `segments` drive scene timing.
- The approved script supplies subtitle spelling, punctuation, numbers and terms;
  STT supplies timestamps. `transcribe.mjs` now aligns script words automatically
  and retains `timeline.raw.json` plus `timeline.caption-check.json`. Do not use
  raw recognizer spelling as viewer-facing text.
- `timeline.captions` supplies verified word groups. If a scene imports a separate
  caption module, generate it with:

```bash
node scripts/caption-align.mjs videos/<slug>/public/timeline.json videos/<slug>/script/script.json videos/<slug>/src/scenes/timelineData.ts
```

- Require caption-check.verbatim=true and visually inspect repeated technical
  terms. Cronbach's Alpha, SPSS and SmartPLS must retain script spelling. An
  alignment failure stops generation; do not silently override it.
- When the user supplies a finished script, preserve its spoken paragraphs;
  exclude scene directions/headings. Do not paraphrase, alter figures or add
  claims without authorization. Speech rendering of numerals may use spoken
  equivalents; subtitles retain the user's numeral notation.
- Correct captions do not prove correct audio pronunciation. Review technical
  name clips separately. If audio inspection is unavailable, report that limit;
  do not claim to have listened or silently cover a speech error with text.
- Verify the file exists before continuing.

## Shared Timing Contract

Use `timeline.json` as the only timing source.

1. Map script entries to transcript segments sequentially.
2. If transcript segments outnumber script entries, group consecutive segments.
3. If script entries outnumber transcript segments, split the longest suitable
   segment.
4. Set the first scene's `startFrame` to `0`. Set later scene boundaries from
   the start of their mapped transcript groups:

```text
firstScene.startFrame = 0
laterScene.startFrame = Math.round(groupStartSeconds * 30)
```

5. Calculate:

```text
totalFrames = Math.ceil(timeline.duration * 30) + 60
```

6. Derive sequence durations from scene boundaries:

```text
nonFinalDuration = nextScene.startFrame - currentScene.startFrame
finalDuration    = totalFrames - finalScene.startFrame
```

7. Preserve the transcript group's actual `start`, `end`, and `text` in the
   scene's `audioSegment`.
8. Ensure scene boundaries are strictly increasing. Merge or adjust a boundary
   if rounding produces a zero-length scene.
9. Scene durations used by the composition must sum exactly to `totalFrames`.
10. Do not add overlap buffers directly to scene durations. If transitions overlap
   sequences, compensate using the selected template's transition-duration
   helper.

Do not duplicate or redefine this timing algorithm in template documents.

## Step 8: Render

For `creative/illustrated-paper-clean`, use its current PaperTimeline with
complete sceneBriefs/visualPlan and actual primary SketchReveal components.
The template checks the real child components during capture. If its contract
fails, repair the generated scene/spec and rerun checks within the current task;
do not remove the contract, classify graphics text-only to evade it, or deliver
a title-only video when the principal visuals were supposed to be sketched.

Run from project root:

```bash
node scripts/video.mjs <slug> --render
```

Verify `videos/<slug>/output/video.mp4` exists.

## Shared Failure Rules

- Missing required input: report the missing path and halt.
- External API failure: report provider, status, and relevant response body.
- Non-zero command exit: report stderr and halt.
- Never render before TypeScript and visual verification pass.
