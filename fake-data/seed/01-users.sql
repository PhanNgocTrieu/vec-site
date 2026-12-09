-- FAKE DATA ONLY. Loaded by `pnpm db:reset` (local) and on staging. Never on production.
-- Test accounts for 001-foundation: one per position, one per responsibility, plus edge cases.
-- Every email ends in @vision-fake.test; UUIDs are fixed so tests can reference them
-- (mirrored in fake-data/fixtures/users.ts: keep both in sync).

-- Accounts: key, id, email, full name, position, status, locale
create temporary table fake_users (
    id uuid primary key,
    email text not null,
    full_name text not null,
    position_code text not null,
    status text not null,
    locale text not null
) on commit drop;

insert into fake_users (id, email, full_name, position_code, status, locale) values
    ('aaaaaaaa-0000-4000-8000-000000000001', 'pastoral@vision-fake.test', 'Fake Pastoral Team', 'pastoral_team', 'active', 'en'),
    ('aaaaaaaa-0000-4000-8000-000000000002', 'deacon@vision-fake.test', 'Fake Deacon', 'deacon', 'active', 'vi'),
    ('aaaaaaaa-0000-4000-8000-000000000003', 'leader@vision-fake.test', 'Fake Leader', 'leader', 'active', 'en'),
    ('aaaaaaaa-0000-4000-8000-000000000004', 'staff@vision-fake.test', 'Fake Staff No Responsibility', 'staff', 'active', 'en'),
    ('aaaaaaaa-0000-4000-8000-000000000005', 'treasurer@vision-fake.test', 'Fake Treasurer', 'leader', 'active', 'vi'),
    ('aaaaaaaa-0000-4000-8000-000000000006', 'secretary@vision-fake.test', 'Fake Secretary', 'staff', 'active', 'en'),
    ('aaaaaaaa-0000-4000-8000-000000000007', 'media@vision-fake.test', 'Fake Media', 'staff', 'active', 'en'),
    ('aaaaaaaa-0000-4000-8000-000000000008', 'counter@vision-fake.test', 'Fake Offering Counter', 'staff', 'active', 'vi'),
    ('aaaaaaaa-0000-4000-8000-000000000009', 'sysadmin@vision-fake.test', 'Fake System Admin', 'staff', 'active', 'en'),
    ('aaaaaaaa-0000-4000-8000-000000000010', 'multi@vision-fake.test', 'Fake Media And Counter', 'staff', 'active', 'en'),
    ('aaaaaaaa-0000-4000-8000-000000000011', 'disabled@vision-fake.test', 'Fake Disabled Deacon', 'deacon', 'disabled', 'en'),
    ('aaaaaaaa-0000-4000-8000-000000000012', 'invited@vision-fake.test', 'Fake Invited Leader', 'leader', 'invited', 'en'),
    -- 004 T019 (spec 004 v1.2): linked to Võ Văn Dũng, the Core Team Leader in 05-org-chart.sql.
    ('aaaaaaaa-0000-4000-8000-000000000013', 'coreleader@vision-fake.test', 'Fake Core Team Leader', 'core_team_leader', 'active', 'en');

-- Supabase Auth users (email sign-in by code works for active accounts in Mailpit).
insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, invited_at, banned_until,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
select
    '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '',
    case when status = 'invited' then null else now() end,
    now(),
    case when status = 'disabled' then '2999-01-01'::timestamptz end,
    '', '', '', '',
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    jsonb_build_object('full_name', full_name, 'locale', locale),
    now(), now()
from fake_users;

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select
    id::text, id,
    jsonb_build_object('sub', id::text, 'email', email, 'email_verified', status <> 'invited'),
    'email', now(), now()
from fake_users;

insert into public.profiles (
    id, full_name, email, position_code, locale, status,
    invited_by, invited_at, activated_at, disabled_at
)
select
    id, full_name, email, position_code, locale, status,
    case when id <> 'aaaaaaaa-0000-4000-8000-000000000009' then 'aaaaaaaa-0000-4000-8000-000000000009'::uuid end,
    now(),
    case when status in ('active', 'disabled') then now() end,
    case when status = 'disabled' then now() end
from fake_users;

insert into public.user_responsibilities (user_id, responsibility_code) values
    ('aaaaaaaa-0000-4000-8000-000000000005', 'treasurer'),
    ('aaaaaaaa-0000-4000-8000-000000000006', 'secretary'),
    ('aaaaaaaa-0000-4000-8000-000000000007', 'media'),
    ('aaaaaaaa-0000-4000-8000-000000000008', 'offering_counter'),
    ('aaaaaaaa-0000-4000-8000-000000000009', 'system_admin'),
    ('aaaaaaaa-0000-4000-8000-000000000010', 'media'),
    ('aaaaaaaa-0000-4000-8000-000000000010', 'offering_counter');
