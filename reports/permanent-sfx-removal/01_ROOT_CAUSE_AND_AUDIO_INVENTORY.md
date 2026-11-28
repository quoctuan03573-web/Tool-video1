# 01 — Root Cause & Audio Inventory

## 1. Confirmed Root Causes in `2026-11-26-co-bien-trung-gian-process-hay-smartpls`
Direct inspection of `videos/2026-11-26-co-bien-trung-gian-process-hay-smartpls/` confirmed how SFX entered the final MP4 despite previous narration-only defaults:
1. **Project Audio Mode Bypass (`audio.txt = sfx`)**:
   - `scripts/video.mjs` allowed `audioMode === 'sfx'`, which set `mainOnly = false`, disabled `muted: true` during visual rendering, and skipped canonical `public/voice.mp3` muxing.
2. **Quality Gate Conditional Bypass (`scripts/production-quality-gates.mjs`)**:
   - `auditCanonicalTimelineAndAudioPolicy()` only checked for SFX references when `audioMode === 'voice-only'`. Setting `audio.txt = sfx` bypassed `audio-policy-qa` completely.
3. **Mixed Narration Mounted in `src/Story.tsx`**:
   - `Story.tsx` line 16 mounted `<Audio src={staticFile('narration-with-sfx.wav')}/>`, playing narration pre-mixed with procedural `pencil-stroke` cues (`.work/pencil-cues.wav`).

## 2. Repository-Wide Audio Asset Inventory (Before Removal)
- **System-Owned SFX & BGM Assets Removed (`14` files under `public/assets/`)**:
  - `public/assets/creative/sfx/cursor-click.wav`
  - `public/assets/creative/sfx/tech-ping.wav`
  - `public/assets/human-insight/music/` (`5` MP3s: `bombinsound-epic-action.mp3`, `kinetic-revo-main.mp3`, `music-bg-1.mp3`, `music-bg-2.mp3`, `nastelbom-victory.mp3`)
  - `public/assets/news/music/` (`7` MP3s: `grand_project-breaking-news-background-music_short.mp3`, `miromaxmusic-music-promotion.mp3`, `nastelbom-soft-music.mp3`, `news-ambient-01.mp3`, `sonican-flash-news.mp3`, `sonican-tech-news-information.mp3`, `the_mountain-news-news-music.mp3`)
- **Vendor Archive Left Untouched**: `load-templates/spatial-flow-sfx/` (isolated archive; blocked from production playback by `video.mjs` and `audio-policy-qa`).
- **Narration Assets Preserved**: All TTS scripts (`scripts/tts.mjs`), Whisper alignment (`scripts/transcribe.mjs`, `scripts/caption-align.mjs`), and `public/voice.mp3` narration paths remain 100% intact.

