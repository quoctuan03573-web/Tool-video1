# Default MP4 output

Every /gen-video completes with videos/<slug>/output/video.mp4, unless the user
explicitly requests a different deliverable. This contract overrides legacy
CapCut-default instructions in template examples and imported packages.

1. Complete script, voice, verified transcription and audio-derived scene planning.
2. Implement the selected template as a full-length Remotion composition in this
   video's src/Root.tsx and declare compositionId/sharedAssets in video.json.
   Preserve the template's artwork, motion, typography and subtitle requirements.
3. Run node scripts/video.mjs <slug> --check and the selected template's mandatory
   story/layout/runtime/asset checks. Read verification.md and inspect required
   representative frames. Repair failures; do not bypass a template guard.
   Template Chart still requires template-chart-verify.mjs before final rendering.
4. Run node scripts/video.mjs <slug> --render (npm run render -- <slug> is equivalent).
   The runner defaults to rendering when no mode is supplied.
5. Verify the final MP4 is readable, has the expected dimensions and audio-derived
   duration, includes the verified captions, and has only the main approved MP3
   audio unless the user explicitly requested more audio for this video.
   The voice-only runner mutes composition audio and uses FFmpeg to attach only
   public/voice.mp3. Do not infer extra audio permission from old config/templates.
6. Deliver only the final MP4 and its exact path. QA files remain internal under
   .work/qa; source/assets remain inside videos/<slug> for future rerenders.

Do not run capcut-draft.py, register a CapCut junction, or require the user to open
CapCut for this default route. Keep existing drafts intact. For an explicit
CapCut request, read capcut.md and apply its export and verification contract.
