# Vision English Church: website & church management

Public website (bilingual, English default) and internal management system for a church of under 300 members. Built by one developer with an AI agent. Operated day to day by the church's Media team.

## Current work: admin restructuring (since 2026-12-17)

**`docs/specs/spec-structure.md` (Vietnamese) is the single source of what to build.** The older specs were deleted; it also overrides the feature descriptions further down this file, which describe code that is being removed or rebuilt.

- Focus: finish the admin area. The public site is a "Coming soon" page plus the privacy policy (since 2026-12-22; the old about, visit, give and contact pages and the contact form were deleted).
- Admin menu in 6 sections: Dashboard, Management, Operation, Invoice, Functions, Settings (System admin only). Only the features in `docs/specs/spec-structure.md` section 3; permissions per role in section 4.
- Features not in section 3 are **deleted** (code, tables, tests), not hidden: section 9.
- No spec-driven process any more (no `spec.md`/`plan.md`/`tasks.md`, no `/sdd`): work straight from `docs/specs/spec-structure.md`. If something is missing, unclear or contradicts it, ask the owner; never add features it does not list.
- No unit tests (Vitest removed). Checks: skill `verify`.

Skills for this work (`.claude/skills/`, the source; `pnpm ai:sync` copies them and these rules for other AI tools, see "AI tools" below):

- `admin-page`: build or move an admin page (route, permission check, shared components, en/vi messages, menu entry).
- `db-table`: migration with RLS, grants, audit, pgTAP test, regenerated types.
- `remove-feature`: delete an old feature end to end.
- `verify`: checks before saying a change works.
- `ui-check`, `code-style`: page checks without screenshots; Prettier rules.
- `bump-version`: raise x.y.z in `package.json` before each merge into `main`.

**Resuming work in a new session:** read `docs/specs/spec-structure.md`, then `git log` on the current branch to see what is done.

## AI tools

Developers may use Claude Code, Cursor, Antigravity, Codex, Copilot or other agents; all follow the same rules. **Edit only `CLAUDE.md` and `.claude/skills/<name>/SKILL.md`**, then run `pnpm ai:sync`, which writes the copies: the rules block in `AGENTS.md` (between the `vec-site-rules` markers; the Next.js block there is managed by `next dev`), `.agents/skills/` (Antigravity, Codex, Gemini, Cursor) and `.cursor/rules/*.mdc`. Never edit those copies by hand; `pnpm ai:sync --check` fails when they are stale (skill `verify`). This file must stay under 24 KB (Antigravity's limit for a rules file).

## Change discipline (agreed with the owner)

- Change only what the current task needs. Never remove or rewrite features, files, tests or docs unrelated to it. If you think something else should change, ask first.
- Any change to the agreed plan or approach (a different design, dropping a step, a new dependency or tool) needs the owner's approval before code. Raise it, do not decide alone.
- Check for errors after every code change, before saying it works: `pnpm check:ui` on every page the change adds or touches **and** on a page that shares its layout or menu, in **both languages** (an English account such as `sysadmin` and a Vietnamese one such as `deacon`). Any problem it reports (untranslated key, console error, axe serious/critical, horizontal scroll, cut-off text, 4xx/5xx) is a bug to fix or raise, never to ignore. Then the full e2e run once per PR (skill `verify`).
- No shortcuts or patches "just to make it work". Follow the architecture already in the repo end to end (same helpers, patterns, layers); if the right fix is bigger than the task, stop and say so instead of working around it.

## Stack

- Next.js (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui
- Supabase: Postgres, Auth, Storage. Region: Singapore
- next-intl for the public site
- react-hook-form + zod for forms; zod schemas shared between client and server
- Playwright (end-to-end), pgTAP SQL tests for RLS policies (no unit tests)
- Hosting: Vercel (on `*.vercel.app` until a custom domain is bought)
- CI: GitHub Actions running lint, typecheck and tests on every PR

## Structure

- `src/app/(public)/[locale]/`: public site ("Coming soon" home and privacy policy). Static or ISR where possible.
- `src/app/(admin)/admin/`: management area (English/Vietnamese). Authorized users only.
- `supabase/migrations/`: all schema changes as migrations. Never change the schema by hand in the dashboard.
- `fake-data/`: the **only** place for fake data (seed SQL, test accounts, test fixtures, sample Excel files for import). Do not put fake data anywhere else. Fake data must never be loaded into production.
- `docs/specs/`: the spec (`spec-structure.md`, Vietnamese).
- `docs/guides/`: guides for people (Vietnamese): `development.md`, `deployment.md`, `staging-testing.md`, `public-content.md`, `nhap-danh-sach-tin-huu.md` (importing and updating the member list). The root `README.md` only introduces the project and how to run it.
- `docs/ui-ux/`: the UI & UX in words and Mermaid flow diagrams (Vietnamese, no images): principles, shared patterns, and per area what each screen shows, who sees it and where each button leads. **Every UI change (new page, button, flow, layout or visible name) updates the matching file in the same PR, then `pnpm docs:ui` regenerates `docs/ui-ux/index.html` (the page to read in a browser; never edit it by hand).**
- `docs/testing/`: for testers (Vietnamese): `dac-ta-chuc-nang.md` (what the admin does, per feature and role), `README.md` (how to test on staging), `test-cases.xlsx` (one sheet per feature). Update them when a feature changes.
- `docs/church/`: church documents that are already public (vision, mission...), kept as sources for site content. Never confidential material.
- `docs/reports/`: daily work reports (history: their paths are not updated when files move).
- `assets/brand/`: logo and brand assets. Chosen logo: `logo-b-multiplying-cross.svg` (navy #1B2A4E, gold #E0A326).
- `assets/bugs/` (git-ignored except its README): screenshots the owner drops in when reporting a bug; delete them once fixed.
- Confidential files never go in the repo, not even git-ignored.
- Never put real member data in the repo.

## Permissions

Admin access is for authorized people only. A user's permissions = their one **position** plus any number of **responsibilities**; the matrix is `docs/specs/spec-structure.md` section 4 and the database (`position_permissions`, `responsibility_permissions`, `has_permission()`). Since the 2026-12-18 restructuring there are 19 codes: `admin.access`, `users.manage`, `users.manage_admins`, `members.view`/`.manage`, `groups.view`/`.manage`, `plans.view`/`.manage`, `sermons.view`/`.manage` (**Schedule** on screen: who does what each Sunday, logistics by month and announcement cards, `/admin/schedule`), `org_chart.manage`, `finance.view`/`.manage`, `expense_requests.create`/`.review`, `documents.view`/`.manage`, `content.manage` (posts, ministries, resources: every position). Head Unit (`pastoral_team`), Core Team Leader and Core Team (`deacon`) hold all of them except the `users.` codes (Core Team also lacks `org_chart.manage`); Leader and Staff (Personnel) hold `admin.access` and the `.view` codes plus `expense_requests.create`; responsibilities: System admin (everything) and Sub-admin (`sub_admin`, 2026-12-24: everything except `users.manage_admins`, so it never gives, removes, edits or deletes a System admin; triggers enforce it). Members, groups and plans (called **Programs / Chương trình** on screen since 2026-12-22, with situation, goal and a program frame; code, routes, tables and permission codes keep `plan`) (with their tasks and subtasks; a task's PIC also updates its progress and subtasks) are edited directly by whoever holds `.manage` (no change requests, households, milestones, titles, pastoral notes or group comments: removed). The org chart (`/admin/leaders`, decision 87) shows who holds each position inside its box, and every ministry in use in the Staff Team; people are added with "+" and edited by pressing a name, on the chart itself. A block's positions are `church_roles` with that `chart_level`; `org_chart.manage` covers only the order and who oversees a group. Every account has a `people` record (triggers in migration `account_person`, 2026-12-26: linked by email, else created with `from_account`), and its name is that record's name. Everyone edits the basic details of their own record through `update_my_person()`, on `/admin/account`.

## Languages

- Public site: English (default, served at `/`) and Vietnamese (`/vi/...`). Every public UI string goes through next-intl; no hard-coded text.
- Translatable content (posts, sermons, pages) stores one version per locale. Fall back to English when the Vietnamese version is missing.
- Admin UI: English and Vietnamese (leaders and collaborators include foreigners). Each user picks a language, stored on their profile; default English. System emails follow the recipient's language. Every admin UI string goes through the same i18n setup as the public site.
- Code, identifiers, commit messages and code comments: English. Specs and user-facing docs for the church: Vietnamese.

## Security and privacy (non-negotiable)

Religious affiliation is sensitive personal data under Vietnamese law. Treat all member data accordingly.

- Enable RLS on every table, with no exceptions. Every new table ships with its policies and RLS tests in the same migration or PR.
- Check permissions on the server too (server actions, route handlers). Never rely on hiding UI alone.
- The Supabase service-role key is used only in server code. It must never reach the browser or a `NEXT_PUBLIC_` variable.
- Write to `audit_log` for every create, update and delete on member, pastoral and finance data.
- Never expose member lists, contact details or pastoral notes on public pages.
- Least privilege: each role sees only what it needs (for example, only System admin and Sub-admin manage users).
- No real personal data in seed files, tests, fixtures, screenshots or logs.
- Sign-in by email (OTP or link) or Google, for invited emails only. No public sign-up.

## Finance rules

- Finance (`/admin/finance`) only stores report files by month (owner, 2026-12-28, spec decision 76): PDF or Excel in the private bucket `finance-reports`, table `finance_reports`. No funds, ledger, donors or computed reports: they were deleted, never bring them back without the owner.
- `finance.view` (every admin user) reads and downloads; `finance.manage` (Head Unit, Core Team Leader, Core Team, System admin, Sub-admin) uploads, edits, deletes (confirmed, in the audit log) and marks approved expense requests as paid (amount and day). `expense_requests.review` approves or rejects them, never one's own.
- An expense request is never deleted: cancelled, rejected with a reason, or paid.
- Money (expense requests) is stored as integer VND (`bigint`). Never use floating point for money.

## UI

- Colors, fonts and radii come from design tokens (CSS variables in one place). No raw hex values in components.
- Design tokens in `src/styles/tokens.css`. Build pages from the shared components (`src/components/ui/`, `src/components/admin/`: `PageHeader`, `DataTableCard`, `PersonCell`, `StatusBadge`, `EmptyState`, `DoneToast`, `StatCard`); see them live on `/admin/style-guide` (System admin). Public site: headings Lora (`font-heading`), text Inter. Admin (`admin-theme` in `tokens.css`, set on `<html>` by the admin layout, owner 2026-12-18): brighter flat colours (indigo main, amber accent, no shadows), headings Playfair Display, text Inter, Be Vietnam Pro as fallback; the token names stay (`navy` = main colour, `gold` = accent). Since 2026-12-20 the admin colours follow the logo (navy #1B2A4E, gold #E0A326) and there is a dark mode (`dark` class on `<html>`, cookie `vec_admin_theme`, toggle in the header; define new colours for both in `tokens.css`). Every admin dropdown is `NativeSelect` (`src/components/ui/native-select.tsx`), never a bare `<select>`; choosing a person by name is `PersonSelect` or, where other names are allowed, `NameCombobox` (`src/components/admin/`), never a `<datalist>`. Prettier's Tailwind plugin strips spaces inside `className` template strings: join classes with `cn()`.
- The admin area is used by non-technical volunteers: clear labels, confirmations for destructive actions, helpful empty states.
- Mobile-first for screens used on a phone (for example the Schedule).
- Accessibility: semantic HTML, labelled form fields, keyboard navigation, sufficient contrast.

## Commands

Package manager: pnpm 12 (version in `packageManager`; Node 26 ships without corepack). Setup for people: `README.md`; development, deploy, staging and public content: `docs/guides/`. Development runs on macOS or Linux (CI is Ubuntu); Windows developers work inside WSL2 (owner, 2026-12-22): scripts stay Unix-only, no Windows-specific code or config.

- `pnpm dev:setup [--force-env] [--no-browser]`: first-time setup after `pnpm install` (checks Node and Docker, creates `supabase/.env` with placeholder Google values, starts Supabase local, writes `.env.local`, installs Chromium); each step skips when done; Supabase local only
- `pnpm env:local`: write `.env.local` from Supabase local, including `MAILPIT_URL` (`--force` to overwrite). Run after `pnpm db:start`
- `pnpm dev`: run the app at http://localhost:3000
- `pnpm lint`: ESLint
- `pnpm typecheck`: generate Next route types, then `tsc --noEmit`
- `pnpm format` / `pnpm format:check`: Prettier, 4-space indentation (see skill `code-style`; `.editorconfig` and `.vscode/settings.json` match)
- `pnpm build`: production build
- `pnpm db:start` / `pnpm db:stop`: Supabase local (needs Docker). Studio http://127.0.0.1:54323, Mailpit http://127.0.0.1:54324
- `pnpm db:reset`: re-apply migrations and seed from `fake-data/seed/`
- `pnpm db:test`: pgTAP tests in `supabase/tests/`
- `pnpm db:types`: regenerate `src/lib/supabase/database.types.ts` from Supabase local; run after every migration
- `pnpm import:members <file.xlsx> [--sheet member_list] [--env-file <file>] [--apply]`: import the church's member list (Excel, kept outside git; `docs/private/` is git-ignored) into `people`. Without `--apply` it only reports; people already there are skipped; blanks stay null and show "-". The report names rows by Excel row number, never by name
- `pnpm staging:setup --testers <file> [--reset [--no-fake-data]] [--deploy]`: prepare staging for testers from a git-ignored file (`email, name, position, vi|en, [admin or sub-admin]`): add or update accounts (no email; testers use Google); `--reset` wipes staging and loads the fake seed (asks first); `--no-fake-data` leaves it empty: testers add their own data, no real data on staging (owner, 2026-12-26); never runs on production. Guide: `docs/guides/staging-testing.md`; data model for non-developers: `docs/guides/du-lieu-va-moi-truong.md`
- `pnpm bootstrap:admin <email> "<full name>" --position <code> [--locale en|vi] [--env-file <file>]`: create the first System admin. The email is typed at run time, never written in the repo. Target: `--env-file` (e.g. a git-ignored `.env.production.local`), else the environment, else `.env.local`; a hosted target asks you to type its host name first
- `pnpm check:no-fake-data [--env-file <file>]`: fail if the target database has `@vision-fake.test` accounts or fake people (fake email or a `fake-data/seed` id; counts only). Fails on Supabase local by design
- `pnpm ai:sync [--check]`: copy `CLAUDE.md` and `.claude/skills/` for other AI tools (`AGENTS.md` block, `.agents/skills/`, `.cursor/rules/`); `--check` fails when stale (CI runs it)
- `pnpm check:i18n`: compare `messages/*.json` with `en.json` (error on keys missing from English and on untranslated public-site keys, warning on other untranslated keys)
- `pnpm check:ui <path>... [--as <fake user>] [--mobile] [--full] [--screenshot]`: text report of pages (status, redirect, horizontal scroll, cut-off text, axe, console errors, accessibility tree). Use it instead of reading screenshots (skill `ui-check`). Needs `pnpm db:start`
- `pnpm test:e2e`: Playwright in `tests/e2e/` (desktop and mobile; `*.exclusive.spec.ts` change shared seeded accounts and run alone afterwards, in project `exclusive`). Starts `pnpm dev` itself; reads Supabase local keys from `supabase status`, so run `pnpm db:start` first. Emails are read from Mailpit via `tests/e2e/helpers/mailpit.ts`

Branches: `main → develop → feature/...`. Only `main` is protected: changes reach it only through a PR whose CI job "Lint, test and build" passed (admins included, no force-push). `develop` is not protected, but by agreement every change reaches it through a reviewed PR. **CI runs only on the PR `develop → main`**, never on `feature/...`, PRs into `develop` or after the merge, to cut CI runs (owner, 2026-12-19). Work on a `feature/...` branch from `develop`, open a PR into `develop` once tested locally (skill `verify`); no CI there, a reviewer (the owner) approves, then it is merged. Before each release, raise the version in `package.json` (skill `bump-version`, format x.y.z: new feature, modified feature, bug fix; owner confirms the number). Then PR `develop → main` with a merge commit (no squash): CI must pass before merging; once it passes, merge right away, no re-run. If CI fails, do not merge: fix through a `feature/...` PR into `develop`, and CI reruns on the `develop → main` PR. After a merge, move the local branch in one step (`git fetch && git switch -C develop origin/develop`), never `git checkout <branch>` then `git pull`: a stale `main` passes through the working tree and the owner's running `pnpm dev` serves that half-updated state (missing messages for new menu entries). The repo is **public**: never commit secrets, real data or real emails.

CI (`.github/workflows/ci.yml`) runs every check above on each PR and runs e2e against a **production build**, which behaves differently from `pnpm dev` . To reproduce it locally: `pnpm build && CI=1 E2E_PORT=3100 pnpm test:e2e`.

Cache Components is on: the admin layout **and every admin page** export `instant = false` (required; skill `admin-page`); public pages must stay static (no session reads, no Supabase calls in `proxy.ts` for public paths). A public page that needs data reads it with the publishable key and no session inside `'use cache'` with `cacheTag`, and the admin action that changes it calls `updateTag` (no such page exists now: public events were removed with Plans). Server-side permission checks: `requirePermission()` / `requireActiveUser()` / `checkPermission()` in `src/lib/auth/permissions.ts` (every admin page and server action calls one; signed-in pages live under `src/app/(admin)/admin/(protected)/`, menu entries in `src/components/admin/nav-items.ts`; sections fold and the sidebar hides on wide screens, `010` US7); the secret-key client `src/lib/supabase/admin.ts` is server-only. Next.js 16 differs from older versions (for example `middleware.ts` is now `proxy.ts`). Read the guides in `node_modules/next/dist/docs/` before using a Next API you are unsure of (see `AGENTS.md`).
