# /sync-templates — Sync Purchased Template Packages

## Trigger

Run when the user types:

```text
/sync-templates
/sync-templates --package <package-folder>
```

Template packages must be copied into `load-templates/` before running this
command. Each package folder must contain `template-package.json`.

## Package Contract

When editing an existing template, search by the requested visual change before
writing renderer code. Run `node scripts/ai-context.mjs --find-components "<visual intent>"`
and load only the selected ID with `--component`. Record the ID, props and cue in
the edit spec and wire the local export in the template package. Verify on a test
copy before syncing the versioned package. Use the existing conflict rules for
the destination. See [local component discovery](gen-video/local-component-discovery.md).
For a reusable web demo edit, include the renderer and
[web demo binding](gen-video/template-web-demo-binding.md) in the package.

Every importable package is self-describing:

```text
load-templates/<package-id>/
├── template-package.json
├── README.md
├── docs/
├── src/
└── public/
```

The package manifest must include:

```json
{
  "schemaVersion": 1,
  "packageId": "news-real-estate-luxury-editorial",
  "version": "1.0.0",
  "templateId": "news/real-estate-luxury-editorial",
  "registryEntry": {},
  "registryEntryText": "{ ... }",
  "files": [
    {"from": "docs/templates/news/example.md", "to": "docs/templates/news/example.md"}
  ],
  "assets": {
    "manifests": [
      {"from": "public/assets/news/manifest.json", "to": "public/assets/news/manifest.json"}
    ]
  },
  "dependencies": {
    "npm": {
      "some-package": "^1.0.0"
    }
  },
  "env": [
    {
      "key": "PEXELS_API_KEY",
      "required": false,
      "description": "Used when this template fetches Pexels videos."
    }
  ]
}
```

`registryEntryText` preserves the exact TypeScript registry object. If it is
missing, the sync script rebuilds the entry from `registryEntry`.

## Behavior

Run:

```bash
npm run sync-templates
npm run sync-templates -- --package <package-folder>
```

The script:

1. Reads every package under `load-templates/`, or the selected package only.
2. Skips packages already recorded in `.template-sync-state.json` by
   `<packageId>@<version>`.
3. Installs missing npm dependencies listed in `dependencies.npm`.
4. Copies package files into the project. Existing identical files are skipped;
   existing different files are treated as conflicts and halt the sync.
5. Merges asset manifests listed in `assets.manifests`. Existing identical
   manifest items are skipped; different items with the same `id`, `path`, or
   `name` halt the sync.
6. Adds the template entry to `src/templates/registry.ts`. Existing identical
   entries are skipped; different entries with the same template ID halt.
7. Adds missing env keys to both `.env.example` and `.env` with empty values.
   Never overwrite existing env values.
8. Marks the package synced only after all previous steps succeed.

Use `--skip-install` only for offline inspection. A package that needs missing
dependencies is not fully usable until they are installed.

## Completion

After success, report:

- packages synced;
- files copied;
- manifest items added;
- registry entries added;
- env keys added;
- dependencies installed.

If all discovered packages were already synced, report that no sync work was
needed.

## Error Handling

- Missing `template-package.json`: skip that folder with a short warning.
- Invalid package manifest: halt and report the path.
- File conflict: halt and report the destination path.
- Registry conflict: halt and report the template ID.
- Manifest conflict: halt and report the manifest path and item identity.
- npm install failure: halt and report the failed install command and stderr.

Do not run `/gen-video` automatically after syncing.

## Removal lifecycle

`/remove-template --template <id>` removes a template from use. Bulk sync skips
removed IDs; use `--package <package-id>` to reinstall explicitly. New syncs
record per-file hashes and creation status for conservative cleanup.
