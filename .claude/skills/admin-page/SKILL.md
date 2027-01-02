---
name: admin-page
description: Build or rebuild one admin page from docs/specs/spec-structure.md the standard way (route, server-side permission check, shared components, en/vi messages, menu entry in one of the 6 sections). Use whenever adding a new admin page, moving an existing one to a new route, or adding a form or server action to an admin page.
---

# Build an admin page

The source of what to build is `docs/specs/spec-structure.md` (section 3 for features, section 4 for who may do what). Build only what it lists; if something is missing or unclear, ask the owner instead of inventing it.

## 1. Before writing code

- Find the entry in `docs/specs/spec-structure.md` section 3 and its menu section: Dashboard, Management, Operation, Invoice, Functions, Settings (Settings: System admin only).
- Read the role row in section 4 (`a` full, `r` read only, `n` no access) and pick the permission code(s) that express it. A permission that does not exist yet means a migration: use skill `db-table`.
- Check whether the data already has a table (`src/lib/supabase/database.types.ts`). New table → skill `db-table` first.
- Look at a page of the same kind already in the repo and copy its shape (list + popup form + actions: `src/app/(admin)/admin/(protected)/events/`; a larger page with sections: `plans/[id]/`).

## 2. Files

Everything for one page lives next to its `page.tsx` under `src/app/(admin)/admin/(protected)/<route>/`:

| File | Content |
|---|---|
| `page.tsx` | Server component. `export const instant = false;` (required on every admin page). `generateMetadata()` with a translated title. First line of the component: `requirePermission(...)`, `requireAnyPermission([...])` or `requireActiveUser()` from `src/lib/auth/permissions.ts` |
| `data.ts` | `import "server-only";` column lists, row types, read helpers |
| `actions.ts` | `"use server";` each action calls the permission check again, parses input with the zod schema, writes through `createClient()` from `src/lib/supabase/server.ts` (RLS applies), returns `{ ok: true } \| { ok: false; error: <code> }`; maps Postgres codes (`42501` forbidden, `23505` duplicate, `23514`/`22023` invalid) and logs only the code, never row data |
| `*Form.tsx` | Client component: react-hook-form + `zodResolver` with the shared schema |
| `new/`, `[id]/` | Create and detail/edit pages, same rules. Wrap the form (or inline editor) of both in `FreshForm` (`src/components/admin/`): Next keeps pages just left, so it would still hold what was typed last |

- Zod schemas shared by client and server: `src/lib/validation/<domain>.ts`.
- Code shared by several pages of one domain: `src/lib/<domain>/`.
- The secret-key client `src/lib/supabase/admin.ts` is server only and used only when RLS cannot express the rule (e.g. inviting a user). Never import it in a client component.

## 3. UI rules

- Build from the shared components: `PageHeader`, `DataTableCard` (`RowCards` on phones), `PersonCell`, `EmptyState`, `DoneToast`, `StatCard`, `ConfirmDelete`, `PrintButton` (`src/components/admin/`), and `src/components/ui/` (shadcn: `button`, `input`, `dialog`, `table`, `alert-dialog`, `status-badge`...). Every dropdown is `NativeSelect` (`ui/native-select.tsx`), never a bare `<select>`; a person's name is chosen with `PersonSelect` or `NameCombobox` (`src/components/admin/`). Live examples: `/admin/style-guide` (System admin).
- Admin colours have a dark mode: a new colour gets both values in `tokens.css` (`admin-theme` and `.dark`). Join Tailwind classes with `cn()`, never a template string (Prettier strips the spaces).
- Colours, fonts, radii only from design tokens (`src/styles/tokens.css`): `bg-surface`, `text-ink`, `text-heading`, `bg-gold-soft`... No raw hex, no `bg-white`/`text-black`.
- Volunteers use this: clear labels, an `alert-dialog` confirmation before every delete, an `EmptyState` that says what to do next.
- Semantic HTML, every field labelled, works with the keyboard, readable at 360px wide.
- **Add, edit and delete always go through a button** (owner, 2026-12-20). Add: a "+" icon button (`aria-label` = the action) at the right end of the list card's header (`DataTableCard` prop `actions`); it opens a popup (`ui/dialog`) with the form, which closes on save. Edit: a button that opens the same popup (or the edit page for large forms). Delete: `ConfirmDelete`. Keep a page's Add / Edit / Delete buttons together (the page header's `actions`, or the card header), never one buried at the bottom of the page. Pattern: `AddTaskDialog` in `plans/Tasks.tsx`.
- Dates and times in `Asia/Ho_Chi_Minh` (`TIME_ZONE` in `src/i18n/config.ts`). Money as integer VND.

## 4. Text: both languages

- No hard-coded text. Add keys to **both** `messages/en.json` and `messages/vi.json` under the page's namespace (e.g. `Documents`), and read them with `getTranslations` (server) or `useTranslations` (client).
- Menu label: `Admin.nav.<key>` in both files.
- Vietnamese is for the church: natural, short, no English left in it except product names.

## 5. Menu entry

`src/components/admin/nav-items.ts`: add the key to `NavKey`, then an entry in `NAV_ITEMS` with `href`, its section and the permission it needs. The menu only hides entries for convenience; the page still checks the permission itself.

## 6. Done means

Run skill `verify`. Do not say the page works before it passes.

## UI & UX document

Update the matching file in `docs/ui-ux/` in the same change (screen layout top to bottom, who sees it, buttons, flow diagram, empty and error states). Add a file and a line in `docs/ui-ux/README.md` for a new area. Text and Mermaid only, no images. Then run `pnpm docs:ui` to regenerate `docs/ui-ux/index.html` and commit it. When the feature changes what testers check, update `docs/testing/` too (`dac-ta-chuc-nang.md`, `test-cases.xlsx`).
