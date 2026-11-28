# 04 — Final Audio Acceptance, Changed Files & Rollback

## 1. Acceptance & Four-Template Narration-Only Verification
- **All 4 Templates (`template-chart`, `research-model-intro-flow`, `synthetic`, `illustrated-paper-clean`)**:
  - None of the 4 templates can bypass `scripts/video.mjs` (`mainOnly = true`, `muted: true`, single canonical `public/voice.mp3` mux) or `production-quality-gates.mjs` (`v1.6.0` `audio-policy-qa`).
  - `illustrated-paper-clean/TransitionAudio.tsx` (the only template with a dedicated transition-audio helper) now returns `null` and throws on any SFX cue or non-`voice-only` mode.
  - All visual transitions, continuous motion, Times New Roman titles, fitted containment, and karaoke subtitles remain 100% intact.
- **Note on `2026-11-26-co-bien-trung-gian-process-hay-smartpls`**:
  - During Step 1 we directly verified `audio.txt = sfx` and `Story.tsx` mounting `<Audio src={staticFile('narration-with-sfx.wav')}/>`.
  - Before Step 4 remux execution, `videos/2026-11-26-co-bien-trung-gian-process-hay-smartpls/` was removed from `videos/` (only `.gitkeep` remained), so the `-narration-only` remuxed MP4 could not be generated from that removed folder. All exact failure patterns (`audio.txt=sfx`, `pencil-stroke`, `pencil-cues.wav`, `narration-with-sfx.wav`) are permanently reproduced and blocked in `scripts/permanent-sfx-removal.test.mjs` (`PS01`–`PS07`).

## 2. Changed & Removed Files
- **Removed (`14` files)**: `public/assets/creative/sfx/{cursor-click,tech-ping}.wav`, `public/assets/human-insight/music/*.mp3` (`5`), `public/assets/news/music/*.mp3` (`7`).
- **Modified**:
  - `scripts/video.mjs`
  - `scripts/production-quality-gates.mjs` (`v1.6.0`) + synced to `load-templates/{Synthetic,template-chart}/scripts/`
  - `src/templates/creative/illustrated-paper-clean/TransitionAudio.tsx`
  - `engineering-knowledge/{known-issues.json,production-invariants.md,user-production-preferences.md}`
  - `docs/gen-video/compact-context.md`
- **Added**: `scripts/permanent-sfx-removal.test.mjs` (`PS01`–`PS08`).

## 3. Rollback Instructions
- Restore any modified script or deleted audio asset via `git checkout -- <path>` if ever needed.

