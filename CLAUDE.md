# Vision English Church: website & church management

Public website (bilingual, English default) and internal management system for a church of under 300 members. Built by one developer with an AI agent. Operated day to day by the church's Media team.

## Current work: admin restructuring (since 2026-12-17)

**`spec-structure.md` (repo root, Vietnamese) is the single source of what to build.** It overrides older documents: `specs/` (including `000-roadmap.md`), and the feature descriptions further down this file, which describe code that is being removed or rebuilt.

- Focus: finish the admin area. The public site becomes a "Coming soon" page.
- Admin menu in 6 sections: Dashboard, Management, Operation, Invoice, Functions, Settings (System admin only). Only the features in `spec-structure.md` section 3; permissions per role in section 4.
- Features not in section 3 are **deleted** (code, tables, tests), not hidden: section 9.
- No spec-driven process any more (no `spec.md`/`plan.md`/`tasks.md`, no `/sdd`): work straight from `spec-structure.md`. If something is missing, unclear or contradicts it, ask the owner; never add features it does not list.
- No unit tests (Vitest is being removed). Checks: skill `verify`.

Skills for this work (`.claude/skills/`):

- `admin-page`: build or move an admin page (route, permission check, shared components, en/vi messages, menu entry).
- `db-table`: migration with RLS, grants, audit, pgTAP test, regenerated types.
- `remove-feature`: delete an old feature end to end.
- `verify`: checks before saying a change works.
- `ui-check`, `code-style`: page checks without screenshots; Prettier rules.

**Resuming work in a new session:** read `spec-structure.md`, then `git log` on the current branch to see what is done.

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

- `src/app/(public)/[locale]/`: public site. Static or ISR where possible.
- `src/app/(admin)/admin/`: management area (English/Vietnamese). Authorized users only.
- `src/app/(portal)/portal/`: member portal (phase 5).
- `supabase/migrations/`: all schema changes as migrations. Never change the schema by hand in the dashboard.
- `fake-data/`: the **only** place for fake data (seed SQL, test accounts, test fixtures, sample Excel files for import). Do not put fake data anywhere else. Fake data must never be loaded into production.
- `docs/church/`: church documents that are already public (vision, mission...), kept as sources for site content. Never confidential material.
- `docs/finance/`: user guides for the finance pages (Vietnamese). No real figures or names.
- `private/` (git-ignored, local only): confidential reference files that must never be committed.
- `bugs/` (git-ignored except its README): screenshots the owner drops in when reporting a bug; delete them once fixed.
- `brand/`: logo and brand assets. Chosen logo: `logo-b-multiplying-cross.svg` (navy #1B2A4E, gold #E0A326).
- Never put real member data in the repo.

## Permissions

Admin access is for authorized people only. A user's permissions = their one **position** (Pastoral Team, Deacon, Leader, Staff) plus any number of **responsibilities** (Treasurer, Secretary, Media, Offering counter, System admin). Leaders are scoped to the groups they lead. **Titles** (Senior Pastor, Evangelist, Small Group Leader...) are configurable display data and never grant permissions. Member records were edited only by System admin and Secretary (replaced by the 2026-12-10 rule below). Definitions and the permission matrix: `specs/001-foundation/spec.md`. **Approved 2026-12-08, being implemented (`004` tasks T019–T025):** a new position model (Head Unit, Core Team Leader, Core Team = current Deacon, group Lead/Deputy with only "My groups", Staff renamed Personnel; user management only by System admin), where org chart reporting lines set which groups a Core Team member may edit and group leads send member-record changes for approval: `001` spec v0.4, `004` spec v1.2. The database permission matrix follows it since T019 (Head Unit no longer manages users; Core Team edits the ministries reporting to them) and the admin screens since T021 (group leads open no member pages; group edit rights follow `managed_group_ids()` via `src/lib/members/group-scope.ts`); "My groups" (`/admin/my-groups`) since T023; member change requests since T024 (a lead suggests, `/admin/member-changes` approves through `review_member_change()`; the record changes only on approval); group comments since T025 (`group_comments`, `can_comment_group()`; audit without the text). **Approved 2026-12-10 (004 spec v1.5, `001` v0.7; tasks T014, T029–T035):** no pastoral notes for group leads or deputies (only Head Unit, Core Team Leader, Core Team); Secretary and System admin read and write every group's comments (`groups.comment_all`); **nobody edits someone else's member record or household directly**: the people responsible (group lead/deputy for their group's members, Core Team for the groups reporting to them, Core Team Leader and Head Unit for everyone) send a change request, and the Core Team supervising that group (or the Core Team Leader / Head Unit) approves it, never their own; Secretary and System admin only add people and import; everyone edits their own basic details without approval; milestones are marked by Head Unit and Core Team, milestone types managed by System admin only; admin menu grouped into sections; org chart without connecting lines (colours). Landed: T014, T029–T032, T034 (every change to someone else's record or household goes through `request_member_change()` / `request_household_change()`; Secretary and System admin hold `members.create`, not `members.manage`), T035, T033 (everyone edits the basic details of their own record through `update_my_person()`, on `/admin/account`).

## Languages

- Public site: English (default, served at `/`) and Vietnamese (`/vi/...`). Every public UI string goes through next-intl; no hard-coded text.
- Translatable content (posts, sermons, events, pages) stores one version per locale. Fall back to English when the Vietnamese version is missing.
- Admin UI: English and Vietnamese (leaders and collaborators include foreigners). Each user picks a language, stored on their profile; default English. System emails follow the recipient's language. Every admin UI string goes through the same i18n setup as the public site.
- Code, identifiers, commit messages and code comments: English. Specs and user-facing docs for the church: Vietnamese.

## Security and privacy (non-negotiable)

Religious affiliation is sensitive personal data under Vietnamese law. Treat all member data accordingly.

- Enable RLS on every table, with no exceptions. Every new table ships with its policies and RLS tests in the same migration or PR.
- Check permissions on the server too (server actions, route handlers). Never rely on hiding UI alone.
- The Supabase service-role key is used only in server code. It must never reach the browser or a `NEXT_PUBLIC_` variable.
- Write to `audit_log` for every create, update and delete on member, pastoral and finance data.
- Never expose member lists, contact details or pastoral notes on public pages.
- Least privilege: each role sees only what it needs (for example, the Treasurer does not see pastoral notes).
- No real personal data in seed files, tests, fixtures, screenshots or logs.
- Sign-in by email (OTP or link) or Google, for invited emails only. No public sign-up.

## Finance rules

- Never hard-delete a financial record. Void it with a reason; the record stays visible in reports.
- Offering counts need two distinct confirming users before they post to a fund.
- Closed accounting periods are read-only.
- Funds are configuration data, never hard-coded.
- Money is stored as integer VND (`bigint`). Never use floating point for money.
- Two levels of reading (006, `001` v0.8 matrix): `finance.view` (Treasurer, Head Unit, Core Team Leader, Core Team) reads entries, donors, receipts, reports and exports, through RLS; every other admin user has only `finance.summary`, which reads no finance table and gets totals from `finance_summary()` (`security definer`). The Personnel (Staff Team) position holds exactly `admin.access`, `finance.summary`, `expense_requests.create` and, since 005 (spec v0.8: Personnel ranks with group leads), `newcomers.view`. Comments and reviews on monthly reports follow `can_comment_finance()` (`finance.comment`, or the Core Team member the Treasury group reports to). Pages under `/admin/finance/`; guide for the Treasurer: `docs/finance/huong-dan-thu-quy.md`.

## UI

- Colors, fonts and radii come from design tokens (CSS variables in one place). No raw hex values in components.
- Design system: `specs/ui-system/` (tokens in `src/styles/tokens.css`). Build pages from the shared components (`src/components/ui/`, `src/components/admin/`: `PageHeader`, `DataTableCard`, `PersonCell`, `StatusBadge`, `EmptyState`, `DoneToast`, `StatCard`); see them live on `/admin/style-guide` (System admin). Headings use Lora (`font-heading`), text Inter.
- The admin area is used by non-technical volunteers: clear labels, confirmations for destructive actions, helpful empty states.
- Mobile-first for attendance and offering-count screens.
- Accessibility: semantic HTML, labelled form fields, keyboard navigation, sufficient contrast.

## Commands

Package manager: pnpm 12 (version in `packageManager`; Node 26 ships without corepack). Setup, environments and deploy for people: `README.md`.

- `pnpm env:local`: write `.env.local` from Supabase local, including the contact-form settings (fake inbox, Mailpit) (`--force` to overwrite). Run after `pnpm db:start`
- `pnpm dev`: run the app at http://localhost:3000
- `pnpm lint`: ESLint
- `pnpm typecheck`: generate Next route types, then `tsc --noEmit`
- `pnpm format` / `pnpm format:check`: Prettier, 4-space indentation (see skill `code-style`; `.editorconfig` and `.vscode/settings.json` match)
- `pnpm build`: production build
- `pnpm db:start` / `pnpm db:stop`: Supabase local (needs Docker). Studio http://127.0.0.1:54323, Mailpit http://127.0.0.1:54324
- `pnpm db:reset`: re-apply migrations and seed from `fake-data/seed/`
- `pnpm db:test`: pgTAP tests in `supabase/tests/`
- `pnpm db:types`: regenerate `src/lib/supabase/database.types.ts` from Supabase local; run after every migration
- `pnpm test`: old Vitest unit tests in `tests/unit/`, being removed; do not add to them
- `pnpm bootstrap:admin <email> "<full name>" --position <code> [--locale en|vi] [--env-file <file>]`: create the first System admin. The email is typed at run time, never written in the repo. Target: `--env-file` (e.g. a git-ignored `.env.production.local`), else the environment, else `.env.local`; a hosted target asks you to type its host name first
- `pnpm check:no-fake-data [--env-file <file>]`: fail if the target database has `@vision-fake.test` accounts or fake people (fake email or a `fake-data/seed` id; counts only). Fails on Supabase local by design
- `pnpm check:i18n`: compare `messages/*.json` with `en.json` (error on keys missing from English and on untranslated public-site keys, warning on other untranslated keys)
- `pnpm check:vietqr-reference [image]`: on your machine only, compare our VietQR builder with a real bank-app QR kept in git-ignored `private/` (prints no account number); writes `private/vietqr-test-with-note.png` to scan
- `pnpm check:launch`: list what still stops the public site from launching (placeholders `[Content needed]`/`[Cần nội dung]`, no service times, no giving fund). CI only warns; must pass before launch. Church facts live in `src/content/` (real public info only)
- `pnpm check:ui <path>... [--as <fake user>] [--mobile] [--full] [--screenshot]`: text report of pages (status, redirect, horizontal scroll, cut-off text, axe, console errors, accessibility tree). Use it instead of reading screenshots (skill `ui-check`). Needs `pnpm db:start`
- `pnpm test:e2e`: Playwright in `tests/e2e/` (desktop and mobile; `*.exclusive.spec.ts` change shared seeded accounts and run alone afterwards, in project `exclusive`). Starts `pnpm dev` itself; reads Supabase local keys from `supabase status`, so run `pnpm db:start` first. Emails are read from Mailpit via `tests/e2e/helpers/mailpit.ts`

`main` is protected: changes reach it only through a PR whose CI job "Lint, test and build" passed (admins included, no force-push). Work on a branch, push it, open a PR, merge after CI. After a merge, move the local `main` in one step (`git fetch && git switch -C main origin/main`), never `git checkout main` then `git pull`: a stale `main` passes through the working tree and the owner's running `pnpm dev` serves that half-updated state (missing messages for new menu entries). The repo is **public**: never commit secrets, real data or real emails.

CI (`.github/workflows/ci.yml`) runs every check above on each PR and runs e2e against a **production build**, which behaves differently from `pnpm dev` (see plan 001 section 9, S6). To reproduce it locally: `pnpm build && CI=1 E2E_PORT=3100 pnpm test:e2e`.

Cache Components is on: the admin layout **and every admin page** export `instant = false` (required; skill `admin-page`); public pages must stay static (no session reads, no Supabase calls in `proxy.ts` for public paths). A public page that needs data reads it with the publishable key and no session inside `'use cache'` with `cacheTag`, and the admin action that changes it calls `updateTag` (005 plan S2: `src/lib/events/public.ts`, public `/events`). Server-side permission checks: `requirePermission()` / `requireActiveUser()` / `checkPermission()` in `src/lib/auth/permissions.ts` (every admin page and server action calls one; signed-in pages live under `src/app/(admin)/admin/(protected)/`, menu entries in `src/components/admin/nav-items.ts`; sections fold and the sidebar hides on wide screens, `010` US7); the secret-key client `src/lib/supabase/admin.ts` is server-only. Next.js 16 differs from older versions (for example `middleware.ts` is now `proxy.ts`). Read the guides in `node_modules/next/dist/docs/` before using a Next API you are unsure of (see `AGENTS.md`).
