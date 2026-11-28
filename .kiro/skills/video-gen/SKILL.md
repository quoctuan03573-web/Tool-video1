---

name: video-gen
description: Generate short-form videos with Remotion + AI voiceover from text context. Trigger on /gen-video or /setup commands.
metadata:
  tags: remotion, video, react, animation, vietnamese, tts, stt, audio
---
## Google Docs text and images

For a Google Docs script link, read docs/gen-video/document-source.md and run the import-document helper after Setup, before Planner/Teller. Read the ordered text AND image manifest, inspect supplied images, and keep documentImageMap in spec. Do not silently import only text or substitute user images. Access failure requires an authorized export/local DOCX; never change sharing or bypass sign-in. This applies to every template.



## Mandatory per-video storage

Read docs/gen-video/storage.md before Setup/Coder for EVERY template. All video-specific source, media, audio, captions, reviews, exports and render scratch belong under videos/<slug>/ only. Use scripts/video.mjs; never generate video content in shared src/ or public/<slug>/. This storage contract overrides legacy paths in template examples.
# /gen-video [--template <id>] [--audio=<mode>] [--gemini <voice-name>] [--elevenlabs <voice-id>] <context> - Video Generation Pipeline

Read and execute all 8 steps in `docs/SKILL-GEN-VIDEO.md`.

Follow its progressive-loading instructions. Do not load every template or
Remotion rule; read only the selected template document and relevant rules.

## Reusable Illustrated Paper Clean contract

When creative/illustrated-paper-clean is selected (by --template or template.txt), EVERY agent must read docs/templates/creative/illustrated-paper-clean.md in full before Planner/Spec/Coder. Apply its current reusable contract to all future videos; do not rely on old sample scenes or chat memory. Use packaged tools/runtime guards, preserve approved-script captions, declare and actually implement main-visual sketches and justified emphasis, and perform its QA. Never disable a guard to finish. Fix failures in the current task. Other selected templates retain their own contracts.
