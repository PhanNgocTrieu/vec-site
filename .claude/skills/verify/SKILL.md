---
name: verify
description: The checks to run before saying a change works (format, lint, typecheck, translations, pgTAP, check:ui in both languages, e2e once per PR). Use after every code change in this repo and before every commit or PR. Unit tests are being removed: do not write or run them.
---

# Verify a change

Never say something works before these pass. Report failures with their output; a problem the checks report is a bug to fix or raise, never to ignore.

## After every change

```bash
pnpm format          # Prettier writes the files (4 spaces); skill code-style
pnpm lint
pnpm typecheck
pnpm check:i18n      # every key in messages/en.json also in vi.json
```

If the change touched `supabase/`: `pnpm db:reset && pnpm db:test && pnpm db:types`.

## Every page the change adds or touches

Needs `pnpm db:start` (and `pnpm env:local` once). Use skill `ui-check` for details.

```bash
pnpm check:ui /admin/<page> /admin --as sysadmin            # English account
pnpm check:ui /admin/<page> /admin --as deacon              # Vietnamese account
pnpm check:ui /admin/<page> --as <a role without access>     # expect /admin/forbidden
pnpm check:ui /admin/<page> --as sysadmin --mobile          # 412px
```

- Check the page and one other page that shares its layout or menu (`/admin` is enough).
- Check the roles from `docs/specs/spec-structure.md` section 4: one with `a`, one with `r` (no edit buttons, actions refused), one with `n` (forbidden).
- Any untranslated key, console error, axe serious/critical violation, horizontal scroll, cut-off text or 4xx/5xx is a bug.
- Fake accounts: `fake-data/fixtures/users.ts`.

## Once per PR, before pushing

```bash
pnpm test:e2e                                  # all of tests/e2e (desktop + mobile)
pnpm build && CI=1 E2E_PORT=3100 pnpm test:e2e # only if a failure looks dev-only: CI runs against a production build
```

Add or update an e2e spec in `tests/e2e/` for each page that changed: what a user does there, asserted on roles, text and URLs, and that a user without the permission is refused. Do not run the full e2e suite after every small step.

## Never

- Write new unit tests or rely on Vitest: the owner dropped them (2026-12-17). Until `tests/unit/` and the CI step are removed, a failing old unit test about a removed feature is deleted with that feature.
- Commit secrets, real names, real emails or screenshots with real data. The repo is public.
- Push to `main`: branch, push, open a PR, wait for CI.
