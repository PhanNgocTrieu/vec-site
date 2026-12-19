---
name: bump-version
description: Raise the system version (x.y.z in package.json) before every merge of develop into main, so the sidebar shows which release is live. Use when about to open the PR develop → main, or when the owner asks to change the version.
---

# Bump the version

The version is the `version` field of `package.json` (shown in the admin sidebar through `src/lib/version.ts`, spec decision 40). Every merge into `main` raises it once.

## Format x.y.z

- **x**: a new feature released (a menu entry, a page or a capability that did not exist). `x + 1`, and `y` and `z` go back to 0.
- **y**: an existing feature modified (new field, new button, changed behaviour). `y + 1`, `z` goes back to 0, `x` stays.
- **z**: a bug fixed. `z + 1`, `x.y` stay.

When one release holds several kinds of change, the highest one wins (for example one new feature and three bug fixes: `x + 1`, `y = 0`, `z = 0`). A release with only docs, chore, style or test changes counts as `z + 1`, so every release has its own number.

## Steps

1. Switch to the latest develop: `git fetch && git switch -C develop origin/develop`. Read the current version: `node -p "require('./package.json').version"`.
2. List what the release holds: `git log origin/main..origin/develop --no-merges --oneline`. Sort each commit into x, y or z by what it does for the user, not by its prefix alone (`feat:` can be x or y; `fix:` is z).
3. Propose the new version and the commits behind it to the owner. **Wait for the owner to confirm**; never choose alone.
4. Branch `chore/release-<x.y.z>` from `develop`. Change only the `version` line in `package.json` (no other file, no lockfile change).
5. Open a PR into `develop` (no CI there), get it approved and merged.
6. Then open the PR `develop → main` (skill `verify` rules; CI runs there). Merge it when CI is green, with no re-run.

## Notes

- Never bump the version in a feature branch: only here, so two features never fight over the same line.
- Never tag or publish anything; the number is only for people to tell releases apart.
- Version 1.0.0 is for the public launch; do not jump to it unless the owner says so.
