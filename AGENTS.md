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

# Compact context routing (Synthetic and Template-chart only)

For creative/synthetic and creative/template-chart, read docs/gen-video/compact-context.md at entry. Its progressive loading contract supersedes blanket full-template/full-director-guide reads for these two templates. Fetch capability documents before first use; preserve all QA and CapCut rules. Other templates are unchanged.

## Persistent Engineering Knowledge

When designing an effect for a new template, editing an existing template, or
planning a video, search the local components using the user's visual intent
before implementing it. See `docs/gen-video/local-component-discovery.md`.
For an existing template, follow the edit guidance in `docs/SKILL-SYNC-TEMPLATES.md`.

Before authoring or repairing videos or creating new templates, load the compact engineering brief via `node scripts/engineering-knowledge.mjs --template <id> [--mode <mode>]` (source of truth: `engineering-knowledge/index.md`). Do NOT read full historical `reports/` archives for routine jobs. Global technical invariants are enforced automatically in `scripts/video.mjs` via `scripts/production-quality-gates.mjs`.

# Agent Instructions

## Automatic /gen-video routing

Complete each generation in the same run through verified final MP4 export. Apply
the automatic recovery contract in docs/gen-video/common-pipeline.md for every
template. A failed caption check triggers diagnosis, bounded retries and, when
needed, a backed-up replacement take with the same script, provider and voice
for unapproved narration. Preserve approved takes and require verified captions
before export. Ask only after recovery is exhausted or essential input is missing.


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

This project provides twelve commands that any AI coding agent can execute.
All workflow documentation lives in `docs/` — read it before executing any command.

## Reusable Illustrated Paper Clean contract

When creative/illustrated-paper-clean is selected (by --template or template.txt), EVERY agent must read docs/templates/creative/illustrated-paper-clean.md in full before Planner/Spec/Coder. Apply its current reusable contract to all future videos; do not rely on old sample scenes or chat memory. Use packaged tools/runtime guards, preserve approved-script captions, declare and actually implement main-visual sketches and justified emphasis, and perform its QA. Never disable a guard to finish. Fix failures in the current task. Other selected templates retain their own contracts.


---

**Default video output.** Follow [MP4 output](docs/gen-video/mp4.md) for every /gen-video. Deliver the verified videos/<slug>/output/video.mp4. CapCut is available only on explicit request.

## Commands

### `/setup`
Automatically installs all dependencies and configures the environment.
Full instructions: [docs/SKILL-SETUP.md](docs/SKILL-SETUP.md)

### `/gen-video [--template <template-id>] [--audio=<mode>] [--gemini <voice-name>] [--elevenlabs <voice-id> [--model <model>]] <context>`
Generates a final MP4 in videos/<slug>/output/video.mp4 from text context and AI voiceover.
`<mode>` is `full`, `music`, `sfx`, or `voice-only`. When omitted, each
video uses voice-only for every template. Omit music and all SFX, including paper-turn.wav, unless explicitly requested with an audio flag. `--gemini` and `--elevenlabs`
override the TTS voice for this generation only.
Full instructions: [docs/SKILL-GEN-VIDEO.md](docs/SKILL-GEN-VIDEO.md)

### `/templates`
Lists every registered template as a two-column table containing a ready-to-use
command and a short Vietnamese description.
Full instructions: [docs/SKILL-TEMPLATES.md](docs/SKILL-TEMPLATES.md)

### `/create-template <natural-language-description>`
Creates a new independent video template using the Controlled Template Factory
(`scripts/create-template.mjs` → `scripts/template-factory.mjs`), guides AI visual
implementation, verifies with Real Chromium `ACTUAL_DOM` QA, Scene Asset Cache,
and editable CapCut Draft export, and tracks 14 readiness gates cleanly.
Full instructions: [docs/SKILL-CREATE-TEMPLATE.md](docs/SKILL-CREATE-TEMPLATE.md)

### `/update-bg-music --template <template-id-or-name> --music <music-file-or-path>`
Updates one template's configured default background music in
`src/templates/registry.ts`. It searches the selected template's asset manifest
first, then all other asset manifests.
Full instructions: [docs/SKILL-UPDATE-BG-MUSIC.md](docs/SKILL-UPDATE-BG-MUSIC.md)

### `/update-template-voice --template <template-id-or-name> [--gemini <voice-name>] [--elevenlabs <voice-id>]`
Updates one template's configured Gemini and/or ElevenLabs TTS voice in
`src/templates/registry.ts`. At least one provider flag is required; both may be
used in the same command.
Full instructions: [docs/SKILL-UPDATE-TEMPLATE-VOICE.md](docs/SKILL-UPDATE-TEMPLATE-VOICE.md)

### `/add-music --category <name> [--file <filename-or-path>]`
Adds one `.mp3` file from `tmp-music/` to `public/assets/<name>/music/` and
registers it in that category's `manifest.json`. It does not update any
template default.
Full instructions: [docs/SKILL-ADD-MUSIC.md](docs/SKILL-ADD-MUSIC.md)

### `/sync-templates [--package <package-folder>]`
Syncs purchased template packages from `load-templates/` into docs, source,
assets, registry, env config, and npm dependencies. Already-synced packages are
skipped by package ID and version.
Full instructions: [docs/SKILL-SYNC-TEMPLATES.md](docs/SKILL-SYNC-TEMPLATES.md)

### `/remove-template --template <template-id> [--dry-run]`

Removes any registered template with backup and conservative shared-file preservation.
Full instructions: [docs/SKILL-REMOVE-TEMPLATE.md](docs/SKILL-REMOVE-TEMPLATE.md)

### `/update-logo [--file <filename-or-path>]`
Replaces the shared watermark logo at `public/watermark.png` using a `.png`
file from `tmp-logo/`. Full instructions:
[docs/SKILL-UPDATE-LOGO.md](docs/SKILL-UPDATE-LOGO.md)

### `/update-config --key <ENV_KEY> --value <value>`
Updates one key in the project `.env` file without printing secret values. Full
instructions: [docs/SKILL-UPDATE-CONFIG.md](docs/SKILL-UPDATE-CONFIG.md)

### `/update-version`
Reads `update-version/update-version.md`, applies its instructions once, then
marks the file `status: updated`. If already updated, it stops without running.
Full instructions: [docs/SKILL-UPDATE-VERSION.md](docs/SKILL-UPDATE-VERSION.md)

### `/ai-help`
Lists every supported slash command with usage and a short Vietnamese
description. Full instructions: [docs/SKILL-AI-HELP.md](docs/SKILL-AI-HELP.md)

---

## Agent-Specific Entry Points

| Agent | How to load instructions |
|---|---|
| **Kiro** | Auto-loaded from `.kiro/skills/<command>/SKILL.md` → redirects to `docs/` |
| **Cursor** | Auto-loaded from the matching `.cursor/rules/*.mdc` → redirects to `docs/` |
| **Claude Code** | Auto-loaded from the matching `.claude/commands/*.md` → redirects to `docs/` |
| **Gemini (Antigravity)** | Read the matching `docs/SKILL-*.md` directly |
| **Codex (OpenAI)** | Read the matching `docs/SKILL-*.md` directly |

All agents use the canonical sources in `docs/`.

---

## For Gemini and Codex

When the user types `/setup`:
→ Read `docs/SKILL-SETUP.md` and execute every step in order.

When the user types `/gen-video [--template <template-id>] [--audio=<mode>] [--gemini <voice-name>] [--elevenlabs <voice-id> [--model <model>]] <context>`:
→ Read `docs/SKILL-GEN-VIDEO.md` and execute the 8-step pipeline:
  Setup → Planner → Teller → Audio → Transcribe → Spec → Coder → Verify and render MP4

When the user types `/templates`:
→ Read `docs/SKILL-TEMPLATES.md`, then list every entry from
  `src/templates/registry.ts` in the required two-column table.

When the user types `/update-bg-music --template <template-id-or-name> --music <music-file-or-path>`:
→ Read `docs/SKILL-UPDATE-BG-MUSIC.md`, then run the update script exactly as
  documented.

When the user types `/update-template-voice --template <template-id-or-name> [--gemini <voice-name>] [--elevenlabs <voice-id>]`:
→ Read `docs/SKILL-UPDATE-TEMPLATE-VOICE.md`, then run the update script
  exactly as documented.

When the user types `/add-music --category <name> [--file <filename-or-path>]`:
→ Read `docs/SKILL-ADD-MUSIC.md`, then run the add script exactly as
documented.

When the user types `/sync-templates [--package <package-folder>]`:
→ Read `docs/SKILL-SYNC-TEMPLATES.md`, then run the sync script exactly as
documented. Do not run `/gen-video` automatically after syncing.

When the user types `/remove-template --template <template-id> [--dry-run]`:
→ Read `docs/SKILL-REMOVE-TEMPLATE.md` and run the documented script.

When the user types `/update-logo [--file <filename-or-path>]`:
→ Read `docs/SKILL-UPDATE-LOGO.md`, then run the update script exactly as
documented.

When the user types `/update-config --key <ENV_KEY> --value <value>`:
→ Read `docs/SKILL-UPDATE-CONFIG.md`, then run the update script exactly as
  documented. Do not print secret values back to the user.

When the user types `/update-version`:
→ Read `docs/SKILL-UPDATE-VERSION.md`, then check
  `update-version/update-version.md`. If it is already marked updated, stop.
  Otherwise apply its instructions and mark it updated only after completion.

When the user types `/ai-help`:
→ Read `docs/SKILL-AI-HELP.md`, then list every supported command. Do not run
  any workflow or mutation command.

Follow the progressive-loading instructions in `docs/SKILL-GEN-VIDEO.md`. For
the Coder step, read `docs/remotion-best-practices/SKILL.md`, then only the
individual rule files required by the selected design.

The canonical docs in `docs/` are the single source of truth.

---

## Pipeline Overview

```
/gen-video [--audio=<mode>] [--gemini <voice-name>] [--elevenlabs <voice-id> [--model <model>]] <context>
  Step 1: Setup        → videos/<slug>/context.txt, audio.txt, directories
  Step 2: Planner      → videos/<slug>/plan.json
  Step 3: Teller       → videos/<slug>/script/script.json
  Step 4: Audio (TTS)  → videos/<slug>/public/voice.mp3
                         (ElevenLabs primary, Gemini fallback)
  Step 5: Transcribe   → videos/<slug>/public/timeline.json
                         (Groq primary, api.stt.ai fallback — segments + words)
  Step 6: Spec         → videos/<slug>/spec.json
                         (scene timing derived from timeline.json)
  Step 7: Coder        → videos/<slug>/src/Root.tsx and video.json
  Step 8: Verify/render → videos/<slug>/output/video.mp4
```

---

## Project Structure

Shared tools: docs/, scripts/, src/templates/, node_modules/, .env and public/assets/.
Generated video storage: videos/<slug>/, following docs/gen-video/storage.md.
Each video owns script/, src/, public/, output/ and .work/; shared src/ is never
replaced during generation. Template imports remain reusable shared tool code.


## Template Chart maintenance

The canonical editable package is load-templates/template-chart/.
For every Template Chart change, update the manifest-mapped source files there
and the corresponding installed files. Use template-package.json files mappings
to identify both paths. Bump the package version for changed release contents,
run /sync-templates --package template-chart and verify the installed entry point.
Do not depend on a template-chart directory outside this project.

## Template Chart layout contract

For creative/template-chart, automatically read docs/templates/creative/template-chart.md.
AI authors semantic content/relations/cues; the measured engine owns layout. Run
scripts/template-chart-verify.mjs before capcut-render.mjs/capcut-draft.py. Never
bypass runtime validation or fabricate a QA pass. Reverify after changing the
plan or renderer. Source edits belong in load-templates/template-chart/ and the
installed manifest-mapped files together; the old external folder is not used.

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

## Template Chart 2.2 motion and typography contract

For creative/template-chart, an opening headline is centered ABOVE a real sketch illustration. Subtitles use Times New Roman Bold in preview and CapCut. A successful layout audit is insufficient: template-chart-verify.mjs now blocks unexplained static narration gaps. Read the Required generation contract at the TOP of both Chart docs before planning. Plan changing visual states on actual spoken cues; do not use a long fade or an unchanged chart as a substitute for storytelling. Never suppress STATIC_NARRATION_GAP or fabricate action metadata. Every future AI must apply these requirements automatically.

## Excluded sound effect

Do not use or copy soft-whoosh.wav in any new video or template. If an existing cue requests it, omit that cue.

## Isolated test storage

All generated test fixtures, test reports and test scratch belong under the project root .test-work/ only. Never create synthetic test projects alongside real videos in videos/. Normal per-video QA remains inside that video's .work/. Run imported package tests only in isolation; do not discover load-templates tests as installed project tests. VIDEO_TEST_RUN=1 routes workspace-based test subprocesses into .test-work/videos/; never enable this flag for real video generation.
