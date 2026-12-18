---
name: remove-feature
description: Delete an old admin feature completely (pages, code, menu entry, messages, tables, functions, permissions, tests, fake data, docs) as decided in specs/spec-structure.md section 9. Use whenever removing a feature that is not in spec-structure.md section 3, such as plans, visits, attendance, households, milestones, org chart or titles.
---

# Remove a feature completely

The owner decided (specs/spec-structure.md section 9) that features not listed in section 3 are deleted, not hidden. Production holds no real data in them, so dropping their tables loses nothing. Remove **one feature per change**, so the build stays green and a mistake is easy to find.

## 1. Confirm the target

- The feature must be absent from `specs/spec-structure.md` section 3. If it is listed there, or another kept feature depends on it, stop and ask the owner.
- List everything it owns before deleting anything:

```bash
rg -l -i "<keyword>" src messages supabase tests fake-data scripts docs specs
```

Look for: routes under `src/app/(admin)/admin/(protected)/`, `src/lib/<domain>/`, `src/lib/validation/<x>.ts`, components under `src/components/admin/`, `nav-items.ts` keys, message namespaces, tables, views, functions, triggers, permission codes, pgTAP tests, e2e specs, seed files, docs.

- Check shared pieces: if a kept page imports a helper, keep the helper (or move the part still used) instead of deleting it.

## 2. App code

- Delete the route folders and the domain's `src/lib/` and validation files.
- Remove its entries from `NavKey` / `NAV_ITEMS` in `src/components/admin/nav-items.ts`, dashboard cards, quick actions and links from other pages.
- Remove its message namespaces and `Admin.nav.<key>` from **both** `messages/en.json` and `messages/vi.json`.
- Remove its codes from the `Permission` type in `src/lib/auth/permissions.ts`.

## 3. Database

A new migration (`pnpm exec supabase migration new drop_<feature>`). Never edit or delete an old migration file: they are already applied on staging and production.

```sql
-- Drop <feature> (spec-structure.md: not kept in the admin restructuring).
drop table if exists public.<child> cascade;
drop table if exists public.<t> cascade;
drop function if exists public.<fn>(<arg types>);
delete from audit.table_permissions where table_name in ('public.<t>');
delete from public.position_permissions where permission_code in ('<code>', ...);
delete from public.responsibility_permissions where permission_code in ('<code>', ...);
delete from public.permissions where code in ('<code>', ...);
```

- Drop children before parents. Look for functions of kept features that read the dropped tables (e.g. `erase_person()`, dashboard summaries) and redefine them in the same migration.
- Delete the feature's pgTAP files in `supabase/tests/` and fix any kept test that counted its permissions or rows.
- Remove its rows from `fake-data/seed/` (keep the seed loading).

Then: `pnpm db:reset && pnpm db:test && pnpm db:types`.

## 4. Tests and docs

- Delete its e2e specs in `tests/e2e/` and fixtures only it used.
- Delete its user guide under `docs/` and its folder under `specs/` if any.
- Delete its unit tests in `tests/unit/` (while that folder still exists).
- Remove what `CLAUDE.md` and `README.md` say about it.
- Mention it in the commit message: `refactor: remove <feature> (spec-structure.md §9)`.

## 5. Done means

Run skill `verify`. `rg -i "<keyword>"` should return nothing left over (or only lines that are explained).
