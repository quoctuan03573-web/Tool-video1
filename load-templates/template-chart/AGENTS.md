# Template Chart source package

This directory is the canonical source for future edits.
Read template-package.json to locate installed source and runtime helpers.
Maintain the package and installed files together, bump the version and
run npm run sync-templates -- --package template-chart in the project root.
Use the manifest-mapped src/templates/creative/template-chart sources,
scripts/ helpers and docs/ documentation. Root-level helper files are convenience
entry points forwarding to the installed project commands.
Keep all per-video output in the project's videos/<slug>/ directory.

New generations use schemaVersion 2 and the Visual Director guide. This is an
open visual grammar/custom-component framework, not a closed chart/scene menu.
Keep narration/subtitle separate from visual labels. Do not restore the default
provenance footer. Preserve source/synthetic metadata and run source/story audits.
