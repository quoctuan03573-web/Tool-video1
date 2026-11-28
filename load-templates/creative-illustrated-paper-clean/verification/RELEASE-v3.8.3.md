# Shared core + selected-template extension — 3.8.3

This refines 3.8.2 after the user's request to retain common capabilities in
common tools and add private behavior only through the selected template.

## Ownership

- Common scripts/transcription-core.mjs API v1 owns HTTP/FormData, environment
  loading, provider response/timestamp validation, per-video storage, hashes and
  diagnostics. transcription-attempts.mjs owns finite execution with an injected
  aligner. These modules contain no template ID/terms/imports or automatic opt-in.
- The common CLI is a thin call to that core with the existing common caption
  engine. The configured model, API-error fallback and stop-on-alignment-error
  defaults remain. scripts/caption-align.mjs was not edited in this refactor.
- The template supplies caption-profile.mjs (selection guard, model candidates,
  alignment-retry policy, attempt recording and timeout) plus its private aligner
  and equivalences. Private transcribe.mjs is now 17 lines, with no HTTP/provider
  parser/storage duplication. The prior private recovery exports are thin adapters
  to the shared execution API, preserving imports without another execution loop.
- Profiles are passed per call, not merged into shared defaults. Missing or wrong
  template selection still stops before calls/output. Missing/incompatible common
  core is an explicit host-workflow update error, not permission to bypass checks.
- Packages never install over common tools. New projects require the host core
  API v1; the package updater checks compatibility. Future templates can provide
  their own profiles without inheriting this template's settings.
- Existing visual, hand, layout, subtitle text and original narration rules are
  retained. No TTS or production-video render was performed for this refactor.

## Evidence

- 288 tests across 45 files pass; TypeScript passes.
- 44 isolation tests include all 34 other registered templates plus one future
  template fixture, common success/model count/fallback, wrong/missing selection,
  private equivalent forms/retry/unresolved errors, missing/incompatible host API.
- 5 core-policy tests verify explicit aligner injection, API fallback, no default
  alignment retry, no cross-invocation profile leakage and no private terms in
  core source. All HTTP integration tests use mocked responses, no live requests.
- 61 installed mapped payload files equal the package; runtime and canonical-doc
  hashes pass; shared and private Node modules pass syntax checks.
- Prior temporary QA snapshots were removed by the video's normal render cleanup
  during this work. This report relies on the executed regression/CLI contract
  tests, not a claimed byte-for-byte comparison to unavailable old CLI snapshots.

Machine evidence: RELEASE-v3.8.3.json. Detailed current evidence also resides under
the video's .work/qa/shared-core/. Its cleanup after a final render is expected.
No live STT/TTS or pronunciation verification is claimed. The canonical template
document and docs/gen-video/transcription-tools.md describe current integration;
older release artifacts are history, not generation instructions.
