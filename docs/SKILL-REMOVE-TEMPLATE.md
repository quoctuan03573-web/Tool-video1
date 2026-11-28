# /remove-template --template <template-id> [--dry-run]

Remove any registered template by its exact ID, including built-in, manually
added and future synced templates. No hardcoded template list is used.

## Execute

```text
/remove-template --template creative/illustrated-paper-clean
/remove-template --template news/tech-dark --dry-run
```

Read this document, then run from the project root:

```bash
npm run remove-template -- --template <template-id>
```

Pass `--dry-run` only if requested to preview: no files or backups are written.
The user command authorizes removal; do not ask for an extra confirmation.
Unknown IDs and invalid arguments fail without changes. Do not run gen-video.

## Behavior

- Parse the current TypeScript registry, remove exactly the matching entry.
- Back up registry, sync state and removed files under
  `.template-removal-backups/<timestamp>-<id>/` before changing them.
- Infer dedicated `src/templates/<id>/` and the entry's spec document for old
  templates. New sync operations also record file paths, hashes and whether
  each file was newly created. These records allow safe cleanup of private assets.
- Preserve files referenced by remaining source, documentation, asset manifests,
  other registry entries or other installed packages. Preserve tracked files
  changed since installation. Report retained files and reasons.
- Do not delete shared asset manifests, npm dependencies, environment keys,
  generated videos/audio, source package folders or shared source outside the
  template's own directory. Empty source directories may remain.
- Clear installation records for the template and mark it removed. A bulk
  `/sync-templates` skips it. Explicit `/sync-templates --package <package-id>`
  reinstalls it and clears that marker; modified retained files can cause the
  existing conflict check to stop the reinstall.
- If legacy asset ownership is unknown, keep assets rather than guess. This is
  removal from use with conservative cleanup, not deletion of every related file.

After removal report the ID, backup path, removed/retained file counts and
reinstall command when a package is available. Existing generated source may
still import retained components; leave it functional.

If `creative/free-style` is removed, generating without --template must stop
and ask the user to select one of the remaining registered templates. Never
silently use the removed default. An empty registry requires installing a template.
