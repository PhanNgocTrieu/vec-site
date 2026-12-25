---
name: db-table
description: Add or change a database table, column, permission or database function the standard way (migration with RLS, grants, audit trigger, pgTAP test, regenerated types). Use whenever an admin feature needs new data, a new permission code, or a change to an existing table's schema or policies.
---

# Add or change database structure

Religious affiliation is sensitive data under Vietnamese law. Every table ships with RLS, its policies and a pgTAP test in the same change. No exceptions.

## 1. Migration file

- `pnpm exec supabase migration new <snake_case_name>` creates `supabase/migrations/<timestamp>_<name>.sql`. Never change the schema in the Supabase dashboard.
- Start with a comment block: what the migration does and the rules it enforces, in English.
- A migration must work with both the old and the new code (Vercel and `db push` deploy at the same time): add first, switch code, drop later. Dropping old features is the exception covered by skill `remove-feature`.

## 2. Table

Copy the shape of `supabase/migrations/20261221140000_person_milestones.sql` (table, `set_updated_at` trigger, audit trigger, RLS, policies, `audit.table_permissions`):

- `id uuid primary key default gen_random_uuid()`, `created_by`, `created_at`, `updated_at`, and `version int` when two people may edit the same row (filled by triggers; `updated_at` by `public.set_updated_at()`).
- Constraints in the table: `check` on lengths and allowed values, `not null`, foreign keys with an explicit `on delete`.
- Translatable content: one column per language (`title_en`, `title_vi`), English is the fallback.
- Money: `bigint` VND. Never `numeric`/`float`. Finance rows are never deleted: `voided_at`, `voided_by`, `void_reason` instead.
- Functions: `set search_path = ''`, fully qualified names (`public.x`), `security definer` only when the caller must not read the table directly; then `revoke all ... from public, anon, authenticated` and grant `execute` to the right role.

## 3. Permissions

- New permission codes: `insert into public.permissions (code, description)`, then who holds them: `public.position_permissions (position_code, permission_code)` and/or `public.responsibility_permissions (responsibility_code, permission_code)`.
- Position codes in the database: `pastoral_team` (Head Unit), `core_team_leader`, `deacon` (Core Team), `leader`, `staff` (Personnel); responsibilities `system_admin` (every code) and `sub_admin` (every code except `users.manage_admins`): give a new code to both. Follow the matrix in `docs/specs/spec-structure.md` section 4.
- Add each new code to the `Permission` type in `src/lib/auth/permissions.ts` in the same change.

## 4. RLS and grants

```sql
alter table public.<t> enable row level security;
revoke all on public.<t> from public, anon, authenticated;
grant select, insert, update, delete on public.<t> to authenticated;   -- only what is needed, columns if possible
create policy "<who> reads <what>" on public.<t>
    for select to authenticated using ((select public.has_permission('<code>')));
```

- One policy per action and audience, named as a sentence.
- Wrap function calls in `(select ...)` so Postgres evaluates them once.
- `anon` gets nothing unless the public site needs it (published content only).

## 5. Audit

Member and finance data (and anything personal) gets:

```sql
create trigger audit_<t>
    after insert or update or delete on public.<t>
    for each row execute function audit.log_change();
```

Never log free text that may hold private content.

## 6. Test: pgTAP

`supabase/tests/NN-<name>.test.sql`, next free number. Copy the helpers of `supabase/tests/14-person-milestones.test.sql` (`pg_temp.act_as(<fake profile id>)`, `set local role authenticated`). Test, for each role in section 4: allowed actions succeed (`lives_ok`), forbidden ones fail with `42501` (`throws_ok`), reads return only the rows they should (`is(count)`), and constraints reject bad data. Fake accounts and ids: `fake-data/seed/`, `fake-data/fixtures/users.ts`. Fake data only, never real names or emails.

## 7. After the migration

```bash
pnpm exec supabase migration up   # apply the new migration, keeping local data
pnpm db:test                      # pgTAP
pnpm db:types                     # regenerate src/lib/supabase/database.types.ts
pnpm typecheck
```

**Never run `pnpm db:reset` without asking the person you work for**: it wipes the local database, which may hold data they imported (even real member data, which must never be printed, logged or committed). Use it only on a database known to hold fake data. Never edit or delete an old migration: they already ran on staging and production.

New fake rows for local work go in `fake-data/seed/` only.
