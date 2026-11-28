# Common transcription core and selected template profiles

The normal command remains `node scripts/transcribe.mjs <slug>`. Its existing
common aligner, configured model and API-error fallback remain the default.

`scripts/transcription-core.mjs` API v1 owns provider HTTP/FormData, environment
loading, response/timestamp validation, bounded attempt execution and per-video
storage/diagnostics. `scripts/transcription-attempts.mjs` executes candidates with
an injected aligner. Neither module imports a template or contains domain terms.
Importing the core makes no requests and does not read environment files.

A template can provide a small wrapper and profile. The wrapper validates the
video's selected template, checks core API compatibility, and calls:

```js
await core.runTranscription({root, slug, aligner: selectedAligner, profile});
```

Optional profile fields:

| Field | Default | Purpose |
| --- | --- | --- |
| assertSelection | none | Reject the wrong template before writes/requests |
| makeCandidates | configured Groq then configured STT fallback | Explicit finite candidate list; at most four |
| retryOnAlignment | false | Continue after an alignment error only if enabled |
| recordAttempts | false | Save each raw attempt, input hashes and state reports |
| timeoutMs | no added timeout | Optional request timeout |

Profiles are passed per invocation, never merged into global defaults. No implicit
profile loading by template ID, no added provider/key, and no script-as-ASR-prompt.
Domain terms, visual rules and desired model sequence belong to the selected
template. A new template does not inherit another template's profile.

Template packages must not overwrite common tools. Declare the required core
API in their policy/docs and fail clearly if the host workflow is incompatible.
Tests must cover common defaults, wrong/missing selection, profile isolation and
both passing and unresolved recognition. All production artifacts remain under
videos/<slug>/; do not generate voices or videos to test a profile mechanically.
