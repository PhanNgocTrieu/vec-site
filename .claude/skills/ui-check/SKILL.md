---
name: ui-check
description: Check how admin or public pages look and behave without reading screenshots, using `pnpm check:ui` (a text report from Playwright) and e2e assertions. Use whenever verifying UI after a change, reviewing a page, or tempted to take a screenshot to look at a page.
---

# Check UI without screenshots

Reading a screenshot costs many tokens and still misses things (labels, roles, keyboard order). Check the page as text first; look at an image only as a last resort.

## 1. Quick look: `pnpm check:ui`

Needs Supabase local running (`pnpm dev:setup` once, then `pnpm db:start`) and Chromium. Starts or reuses `pnpm dev`, signs in as a fake account, and prints for each path:

- HTTP status, where the page ended up (redirect to `/admin/forbidden`, login), tab title;
- problems: untranslated message keys anywhere on the page (menu and header included, e.g. `Admin.nav.groups`), horizontal scroll (and the widest elements), cut-off text, axe serious/critical violations, console errors, 4xx/5xx responses;
- the page's accessibility tree (headings, labels, buttons, list items, text), first 80 lines.

The local database may hold real member data imported by the owner. Before reading a report of a member page, filter to fake rows (e.g. `/admin/people?q=vision-fake`); never paste real names into answers, commits or logs, and delete report files that contain them.

```bash
pnpm check:ui /admin/people /admin/users --as secretary          # desktop 1280px
pnpm check:ui /admin/people --as leader --mobile                  # Pixel 7, 412px
pnpm check:ui /vi/privacy                                         # public page, signed out
pnpm check:ui /admin/people --as treasurer --full                 # whole tree
```

Check both languages: the language comes from the account's profile. English: `sysadmin`, `secretary`, `leader`, `pastoral`. Vietnamese: `deacon`, `treasurer`, `counter`.

`--as` takes a key of `fakeUsers` (`fake-data/fixtures/users.ts`): pastoral, deacon, leader, staffNoResponsibility, treasurer, secretary, media, counter, sysadmin, multi, ... Exit code 1 when a problem is found. Check several paths in one run (one browser, one sign-in). Code: `scripts/check-ui.mts`, `tests/ui-inspect/inspect.spec.ts`, `playwright.inspect.config.ts`.

## 2. Lock it in: e2e assertions

What must stay true goes into `tests/e2e/*.spec.ts`, asserted on text, roles and URLs (`getByRole`, `toHaveText`, `toHaveURL`), plus the axe and 360px checks already used there (see `tests/e2e/people.spec.ts`). For structure that should not drift, `expect(locator).toMatchAriaSnapshot()` compares the accessibility tree as text.

## 3. Only when text cannot answer

Colors, spacing, alignment, overlapping images: these need pixels. Then:

- prefer `--screenshot` on **one** path and, if possible, crop to the element (`locator.screenshot()`), rather than full pages on two viewports;
- say why an image is needed before reading it.

Do not add a Python or second toolchain for UI checks: the stack is Playwright + TypeScript, and the checks reuse its sign-in helpers and fake accounts.

## Keep `docs/ui-ux/` in step

When a check follows a UI change, compare the page with its file in `docs/ui-ux/` (sections, buttons, flow) and update the file if they differ, then run `pnpm docs:ui`.
