# Optional verified per-video scene asset cache

Applies only to Synthetic and Template-chart. Default is OFF; no /gen-video syntax or
provider/model default changes. To opt in for a video, set config/capcut.json:
`"sceneAssetCache":{"mode":"on","maxBytes":268435456,"ttlDays":30}`.
Or call `node scripts/capcut-render.mjs <slug> --cache on|off|refresh|verify`.
The normal /gen-video capcut-render entry calls the cache path when configured.

ON uses only checksum-valid VERIFIED artifacts. OFF explicitly executes a cache-managed
baseline with fresh rendering; omitting the flag with default OFF retains old behavior.
REFRESH rerenders. VERIFY diagnoses metadata/checksum/current dependencies and does not
publish a new project. `node scripts/scene-cache.mjs <slug> mode on` sets per-video mode;
status, verify, cleanup and clear are compact diagnostics/maintenance commands.

Cache entries are .work/scene-cache/entries/<sha256>/{entry.json,artifact.mp4}. Render output
must pass current full scene QA, muted ffprobe dimensions/FPS/duration checks and decoded
reserved subtitle-band checks before atomic promotion. QA PNG reuse hashes every file and
rejects failed/unmeasured results. A changed QA rule forces QA and clip revalidation; no old
pass is assumed. Existing source/audio/layout/story/rhythm/actual-motion guards remain.

Hashes cover scoped compiled scene state and referenced facts/assets, previous scenes when
incoming transition/carry needs them, distant shared IDs, transitive local renderer imports,
actual build/package closure, browser executable, template version, fonts and render props.
Native captions are independent of muted pixels; QA still binds their timing. Opaque custom
components conservatively bind full scene metadata, imported JSON and all system fonts.
Custom hidden assets or reactive audio must be declared in sceneAssetCache.dependencies:
`{"<scene-id>":{"assets":["evidence/a.svg"],"fonts":["public/fonts/local.ttf"],"audioReactive":true}}`.
Declared fonts extend mandatory system/local font checks; they cannot disable them. These are explicit capabilities, not permissions to read arbitrary external files.
Unknown custom roots, including native wrappers, conservatively bind the full resolved plan. The known template root is compared through its TypeScript AST (comments ignored for that scope check; actual source bytes still form the renderer key). Local JSON/data/audio loaded through opaque code must be declared when not statically discoverable. Remote/time-dependent inputs are outside the verified cache contract; freeze them locally before enabling cache.

CapCut references copies in public/rendered/verified, never private cache/hardlinks. Copies
have content-addressed paths and are never overwritten. Old published media/history remain
to preserve previously open drafts. Cleanup deletes only private unreferenced cache entries;
it does not remove public media or user edits. Delete the whole videos/<slug> and its validated
discovery junction for complete per-video removal, following the storage contract.

Single-flight fingerprint locks and a shared JS/Python project lock serialize render/export.
Dead owners recover; live owners are not stolen. Temporary outputs are never hits. Interrupted
staging/quarantine is cleaned only when inactive. LRU+TTL limit retained private entries;
public assets and retained published revisions are deliberately not treated as disposable cache.

After cached rendering, use the existing `python -B scripts/capcut-draft.py <slug>` normally.
To update an existing cache-managed draft, pass --update. It only replaces a prior tool-owned
draft whose published files still match their checksums; edited/user-created projects are
refused. Save and close the project in CapCut before requesting an update. Old files are backed
up locally, durable media is preserved, ID stays stable, and content is published last.
Final validation checks assets, scene boundaries, duration, segment/native keyframe references.
No GUI pass follows from JSON or cached QA; the user verifies actual app behavior.
