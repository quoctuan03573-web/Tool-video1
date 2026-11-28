# 03 — Workflow, Template Factory & Regression Protection

## 1. `/gen-video` & `/create-template` Alignment
- **`docs/gen-video/compact-context.md`**: Updated Step 1 to explicitly state:
  `AUDIO: NARRATION ONLY. SFX AND BGM ARE NOT SUPPORTED BY THE PRODUCTION PIPELINE.`
  and forbid generating `audioDesign` SFX cues, `pencil-cues.wav`, or `narration-with-sfx.wav`.
- **Template Factory (`scripts/engineering-knowledge.mjs`)**: `audio-policy-qa` is automatically inherited by all new templates, and `scripts/video.mjs` physically prevents any future template from rendering non-`voice-only` audio.

## 2. Persistent Engineering Knowledge (`engineering-knowledge/`)
- **`engineering-knowledge/user-production-preferences.md`**: Updated `audio.defaultMode` (`supersedes: template-audio-default,sfx-optional`) to permanent narration-only enforcement (`detectKnowledgeContradictions().ok === true`).
- **`engineering-knowledge/production-invariants.md`**: Replaced optional-SFX wording with strict permanent SFX/BGM removal.
- **`engineering-knowledge/known-issues.json`**: Appended **`KI-053`** (documenting `2026-11-26-co-bien-trung-gian-process-hay-smartpls` evidence: `audio.txt=sfx`, `pencil-stroke` cues, `pencil-cues.wav`, `narration-with-sfx.wav`) and **`KI-054`** (removal of 14 system-owned SFX/BGM assets + `TransitionAudio.tsx` neutering).
- Runtime knowledge brief stays compact (**`<14KB`** across 54 issues).

## 3. Regression Tests (`scripts/permanent-sfx-removal.test.mjs`)
- **`PS01`–`PS03`**: Negative fixtures for `audioMode='sfx'`, `pencil-stroke` cues, `narration-with-sfx.wav`, `pencil-cues.wav`, `whoosh.wav`, `tech-ping.wav`, `cursor-click.wav`, `SFX_CUES`, and `ffmpeg amix`.
- **`PS04`–`PS06`**: Verify 0 remaining system SFX/BGM files in `public/assets/`, `TransitionAudio.tsx` returns `null` with zero `<Audio>` tags, and `scripts/video.mjs` enforces `mainOnly = true` + `muted: mainOnly`.
- **`PS07`**: End-to-end `runProductionQualityGates()` test proving a legacy `sfx` video directory is blocked (`status: 'FAIL'`, `readyBlocked: true`) while a clean `voice-only` directory passes `audio-policy-qa: PASS`.
- **`PS08`**: Verifies zero knowledge contradictions and `<14KB` brief size.

