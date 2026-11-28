# 02 — System Cleanup & Permanent Removal

## 1. Deleted System-Owned SFX & BGM Assets (`14` files)
All 14 `.wav`/`.mp3` SFX and BGM files under `public/assets/creative/sfx/`, `public/assets/human-insight/music/`, and `public/assets/news/music/` were permanently deleted from disk (verified by `PS04`).

## 2. Production Pipeline Simplified to Strict Narration-Only
- **`scripts/video.mjs` (L164–L174)**:
  - Removed `'template'`, `'full'`, `'music'`, and `'sfx'` production modes.
  - Any `audio.txt` value other than `'voice-only'` (or empty) throws `SFX_AND_BGM_PERMANENTLY_REMOVED`.
  - Hardcoded `const mainOnly = true;` — Remotion ALWAYS renders silent visuals (`muted: true`) and FFmpeg ALWAYS muxes ONLY canonical `public/voice.mp3` once.
- **`scripts/production-quality-gates.mjs` (`v1.6.0`)**:
  - `auditCanonicalTimelineAndAudioPolicy()` unconditionally rejects:
    - Any `audioMode !== 'voice-only'` (`SFX_AND_BGM_MODE_REMOVED`).
    - Any source reference to `narration-with-sfx`, `pencil-cues.wav`, `pencil-stroke`, `tech-ping.wav`, `cursor-click.wav`, `paper-turn.wav`, `soft-whoosh`, `whoosh.wav`, `mixed-audio.wav`, `soundtrack.wav`, `SFX_CUES`, `amix`, or extra non-`voice.mp3` `<Audio>` tags (`UNAUTHORIZED_SFX_IN_NARRATION_ONLY_JOB`).
- **`src/templates/creative/illustrated-paper-clean/TransitionAudio.tsx`**:
  - Permanently removed `<Audio>` transition SFX playback (`PaperTransitionAudio` returns `null`; `validateTransitionAudio` throws `SFX_AND_BGM_PERMANENTLY_REMOVED` on any non-`voice-only` mode or non-empty cues).
  - Visual transitions (`PaperScene`, `IdeaReveal`, `InkPath`, `PaperFittedTag`, `ChartContinuousCanvas`, `DynamicResearchModel`, `SyntheticContinuousCanvas`) remain 100% untouched and active.

## 3. Preserved Narration Capabilities
- TTS synthesis (`scripts/tts.mjs`), Groq Whisper word-level transcription (`scripts/transcribe.mjs`), caption alignment & karaoke (`ContinuousCaptions.tsx`, `PaperCaptions`), canonical `1.0×` audio duration (`scripts/audio-timeline.mjs`), and MP4 audio muxing of `public/voice.mp3`.

