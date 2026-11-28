# Caption and transcription repair — 3.8.1

This release changes caption tooling/instructions only. It retains the visual,
hand, layout and motion repairs verified in RELEASE-v3.8.0.md. Existing generated
video, script, voice and working timeline are not rewritten by this update.

## Repaired causes

- The host and portable aligners had diverged. They now ship identical aligner,
  lexical/numeric normalizer and retry modules, with parity tests. Broad host-only
  guesses such as trai→chay and giua→duoi are removed.
- Exact grouped equivalents support Std. Deviation / Standard Deviation,
  SmartPLS / Smart PLS, Straight-lining / straight lining, spoken single digits,
  decimals, signed numbers and percentages. Caption tokens retain approved
  spelling, punctuation, capitalization and numeric notation. Group timing stays
  within the matched recognition interval. Numeric values/operators and missing
  or extra speech remain guarded, including separately tokenized signs.
- Shared and packaged transcribe CLIs retry recognition on alignment failure as
  well as API failure: configured Groq model, whisper-large-v3 if not used, then
  api.stt.ai only when already configured. Calls are bounded, no transcript is
  spliced and the desired script is not supplied as a recognition prompt.
- Every attempt/input hash stays under the video's .work/stt/<run>. The selected
  raw transcript corresponds to its diagnostics. Running/failed/review_required
  reports never inherit a previous pass. No voice regeneration is automatic.
- Canonical instructions and template-policy now point agents to the portable
  transcribe command, so a future package installation carries the repair too.

## Verification

- 239 tests across 43 files passed; TypeScript passed.
- 60 caption/retry regression cases include both shared and portable engines,
  lexical/numeric equivalents, missing negation, wrong values/operators, ambiguous
  "0 không?" / "0,0" and Bio / "máy ồ", bounded retry and evidence write failures.
- Six CLI integration runs (both tools × recognition retry, unresolved review,
  API retry) passed with mocked HTTP, testing actual form fields, model sequence,
  raw/report storage, caption text and unchanged input bytes.
- 58 installed payload files match package mappings; all private runtime hashes,
  the canonical document fingerprint and private Node syntax checks passed.
- Replayed the newest real raw transcript in a separate QA folder. Std/technical
  forms are handled; the ambiguous 0/Bio spans still require review on that
  original transcript (missing1/extra1/uncertain1). No special alias is added to
  suppress these findings. A future independent recognition attempt may resolve
  them; this test does not pretend that mocked recognition verified real speech.

Machine evidence: RELEASE-v3.8.1.json. Detailed CLI fixtures and real-raw replay
are internal to videos/2026-10-22-loi-nguyen-nguoi-nha-va-cai-chet-cua/.work/qa/caption-recovery/.
No live STT or TTS requests were made; pronunciationVerified remains false.
This release reduces false alignment failures, not the possibility of actual
mispronunciation or all possible ASR errors. Remaining unclear/incorrect speech
must be reviewed at its diagnostic time, not covered by corrected captions.

API model/word-timestamp compatibility was checked against the official
[Groq transcription API reference](https://console.groq.com/docs/api-reference)
and [speech-to-text documentation](https://console.groq.com/docs/speech-to-text).
