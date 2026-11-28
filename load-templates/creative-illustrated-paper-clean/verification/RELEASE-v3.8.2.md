# Template scope correction — 3.8.2

This supersedes the shared-tool scope of 3.8.1. The user requires that repairs
for Illustrated Paper Clean must not change the behavior of other templates.

## Scope and changes

- Restored scripts/transcribe.mjs and scripts/caption-align.mjs to their behavior
  before the 3.8.1 caption update. Common transcription uses the configured Groq
  model and its existing API-failure fallback to configured api.stt.ai. It does
  not gain the private alignment-triggered retry or new normalization policy.
- Removed the two unused shared modules introduced in 3.8.1. Improved aligner,
  normalizer, retry orchestration and transcribe CLI remain in the template's
  private directory and installable package only.
- Private transcription and caption-export CLIs require the video's template.txt
  to select creative/illustrated-paper-clean. Missing or other selection is
  rejected before any API call or output write. Common scripts import neither
  the private runtime nor these added modules.
- Common instructions preserve common behavior and condition template overrides
  on the actual selected template. The canonical private contract, package policy
  and README explicitly forbid copying these repairs into other/common tools.
- Package and installed runtime both updated to 3.8.2; existing visual repairs
  and private caption recovery remain in place. No production video is rerendered.

## Verification

- 281 tests across 44 files passed; TypeScript passed.
- 42 scope tests include all 34 other registered templates plus one unregistered
  future-template fixture. Private CLIs reject them without calls/output. The
  common CLI retains its prior alignment behavior and single configured-model
  call. Additional cases verify common success, prior API fallback, missing
  selection, private exact equivalences, private retry and unresolved review.
- All HTTP in these integration checks is mocked. No real STT/TTS calls or
  pronunciation verification are claimed; no real videos for other templates
  were generated merely to test this scope change.
- 226 unrelated files retain identical SHA256 hashes: other template source/docs,
  registry, general TTS/render/workspace tools, package configuration and .env.
- 59 installed mapped payload files match the package. Runtime/canonical-doc
  fingerprints and shared/private Node syntax checks pass. Repeat sync skips
  the already installed 3.8.2 package.

Detailed scope evidence is in the video's .work/qa/template-scope/verification.json;
the release copy is RELEASE-v3.8.2.json. Prior verification reports describe their
historical release only. They are not current generation instructions.
