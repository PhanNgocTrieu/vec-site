-- 004-members T002: people, households, milestone types and milestones, and the 004
-- permissions. See specs/004-members/plan.md sections 3.1–3.4 (D1, D4, D5, D7, D14).
-- Member data is sensitive (religious affiliation): RLS on every table, audit on every
-- change, no deletes of people through the API (erasure comes in T006).

-- ---------------------------------------------------------------------------
-- Extensions and helpers for accent-free search (plan D5, spike S1).
-- ---------------------------------------------------------------------------
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Lower case, Vietnamese accents removed. Text is first composed (NFC), so letters typed
-- as base + combining mark (some phone keyboards) lose their accents as well.
-- Immutable so it can feed an index; unaccent's dictionary does not change at run time.
create function public.immutable_unaccent(value text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
    select lower(extensions.unaccent('extensions.unaccent'::regdictionary, normalize(value, NFC)));
$$;
comment on function public.immutable_unaccent(text) is
    'Lower-case text without accents (NFC first). For search: "Nguyễn Đạt" → "nguyen dat".';

-- Digits only; a Vietnamese number written with 84 in front becomes 0…
-- ("+84 912 345 678" and "0912.345.678" both give "0912345678").
create function public.normalize_phone(value text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
    select case
        when digits ~ '^84[0-9]{9}$' then '0' || substr(digits, 3)
        else nullif(digits, '')
    end
    from (select regexp_replace(value, '[^0-9]', '', 'g') as digits) d;
$$;
comment on function public.normalize_phone(text) is
    'Phone digits only, +84/84 prefix turned into 0. Null when there is no digit.';

-- ---------------------------------------------------------------------------
-- Permissions of 004 (plan 3.2). Groups, org chart and pastoral-note tables come in
-- T003–T005; their permissions are created here so the matrix lives in one place.
-- ---------------------------------------------------------------------------
insert into public.permissions (code, description) values
    ('members.view', 'See every person''s record'),
    ('members.view_led', 'See the people in the groups you lead (lead or deputy)'),
    ('members.lookup', 'Look up people by name: name and household only'),
    ('members.manage', 'Add and edit people, households, milestones and milestone types'),
    ('members.import', 'Import people from an Excel file'),
    ('members.erase', 'Export a person''s record and erase it on request'),
    ('groups.view', 'See every ministry and small group and its members'),
    ('groups.manage', 'Add and edit ministries, small groups and their members'),
    ('org_chart.view', 'See the org chart (names and roles only)'),
    ('org_chart.manage', 'Edit boards, board roles and terms'),
    ('pastoral_notes.access', 'Read and add pastoral notes for the people you may see; edit your own');

insert into public.position_permissions (position_code, permission_code) values
    ('pastoral_team', 'members.view'),
    ('pastoral_team', 'groups.view'),
    ('pastoral_team', 'org_chart.view'),
    ('pastoral_team', 'pastoral_notes.access'),
    ('deacon', 'members.view'),
    ('deacon', 'groups.view'),
    ('deacon', 'org_chart.view'),
    ('deacon', 'pastoral_notes.access'),
    ('leader', 'members.view_led'),
    ('leader', 'org_chart.view'),
    ('leader', 'pastoral_notes.access');
-- Staff keeps no default permission (001): staff see the org chart through a responsibility.

insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('treasurer', 'members.lookup'),
    ('treasurer', 'org_chart.view'),
    ('secretary', 'members.view'),
    ('secretary', 'members.manage'),
    ('secretary', 'members.import'),
    ('secretary', 'groups.manage'),
    ('secretary', 'org_chart.view'),
    ('secretary', 'org_chart.manage'),
    ('media', 'org_chart.view'),
    ('offering_counter', 'org_chart.view'),
    ('system_admin', 'members.view'),
    ('system_admin', 'members.manage'),
    ('system_admin', 'members.import'),
    ('system_admin', 'members.erase'),
    ('system_admin', 'groups.manage'),
    ('system_admin', 'org_chart.view'),
    ('system_admin', 'org_chart.manage');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.households (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(btrim(name)) between 1 and 120),
    address text check (char_length(address) <= 300),
    -- Set when the last person leaves; cleared when someone joins again (trigger below).
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.people (
    id uuid primary key default gen_random_uuid(),
    full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
    other_name text check (char_length(other_name) <= 120),
    gender text check (gender in ('male', 'female')),
    birth_date date check (birth_date > date '1900-01-01'),
    phone text check (char_length(phone) <= 30),
    email extensions.citext check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
    address text check (char_length(address) <= 300),
    faith text not null check (faith in ('believer', 'non_believer')),
    activity text not null default 'active' check (activity in ('active', 'moved_away', 'deceased')),
    household_id uuid references public.households (id) on delete set null,
    household_relation text check (household_relation in ('head', 'spouse', 'child', 'parent', 'other')),
    note text check (char_length(note) <= 2000),
    -- Null: consent not confirmed yet (spec US8).
    consent_on date,
    -- The admin account of this person, if any (plan D14).
    profile_id uuid unique references public.profiles (id) on delete set null,
    -- Filled by trigger (plan D5); never written by the app.
    search_text text not null default '',
    -- Optimistic locking (plan D7): bumped by trigger on every update.
    version int not null default 1,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    -- A relation only makes sense inside a household, and a household member has one.
    constraint people_household_relation check ((household_id is null) = (household_relation is null))
);
comment on column public.people.search_text is
    'Accent-free, lower-case name, other name, email and phone digits. Set by trigger.';

create index people_search_text_idx on public.people using gin (search_text extensions.gin_trgm_ops);
create index people_household_idx on public.people (household_id);
create index people_activity_idx on public.people (activity);
create index people_full_name_idx on public.people (public.immutable_unaccent(full_name));
create index people_phone_idx on public.people (public.normalize_phone(phone));
create index people_email_idx on public.people (email);

create table public.milestone_types (
    code text primary key check (code ~ '^[a-z][a-z_]*$'),
    name_en text not null check (char_length(btrim(name_en)) between 1 and 60),
    name_vi text not null check (char_length(btrim(name_vi)) between 1 and 60),
    sort_order int not null default 100,
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.milestones (
    id uuid primary key default gen_random_uuid(),
    person_id uuid not null references public.people (id) on delete cascade,
    type_code text not null references public.milestone_types (code),
    -- A partial date is stored as its first day; precision says what is known.
    occurred_on date not null,
    precision text not null default 'day' check (precision in ('year', 'month', 'day')),
    note text check (char_length(note) <= 500),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint milestones_precision check (
        precision = 'day'
        or (precision = 'month' and extract(day from occurred_on) = 1)
        or (precision = 'year' and extract(day from occurred_on) = 1 and extract(month from occurred_on) = 1)
    )
);
create index milestones_person_idx on public.milestones (person_id, occurred_on);
create index milestones_type_idx on public.milestones (type_code, occurred_on);

insert into public.milestone_types (code, name_en, name_vi, sort_order) values
    ('believed', 'Came to faith', 'Tin Chúa', 10),
    ('baptized', 'Baptism', 'Báp-têm', 20),
    ('joined', 'Joined the church', 'Gia nhập Hội Thánh', 30),
    ('married', 'Marriage', 'Kết hôn', 40),
    ('moved_in', 'Moved in', 'Chuyển đến', 50),
    ('moved_out', 'Moved away', 'Chuyển đi', 60),
    ('died', 'Passed away', 'Qua đời', 70);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create trigger set_updated_at before update on public.households
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.people
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.milestone_types
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.milestones
    for each row execute function public.set_updated_at();

-- search_text and version. version always comes from the old row, so a client cannot
-- set it; the app compares it in the WHERE clause (plan D7).
create function public.people_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.search_text := public.immutable_unaccent(concat_ws(' ',
        new.full_name, new.other_name, new.email::text, public.normalize_phone(new.phone)));
    if tg_op = 'UPDATE' then
        new.version := old.version + 1;
    else
        new.version := 1;
    end if;
    return new;
end;
$$;
create trigger people_before_write before insert or update on public.people
    for each row execute function public.people_before_write();

-- Linking a person to an admin account through the API needs users.manage as well
-- (plan D14). Privileged code (migrations, seed, security definer functions) is not limited.
create function public.guard_person_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if current_user not in ('authenticated', 'anon') then
        return new;
    end if;
    if (tg_op = 'INSERT' and new.profile_id is not null)
       or (tg_op = 'UPDATE' and new.profile_id is distinct from old.profile_id) then
        if not (select public.has_permission('users.manage')) then
            raise exception 'Linking a person to an admin account needs users.manage'
                using errcode = '42501';
        end if;
    end if;
    return new;
end;
$$;
create trigger guard_person_profile before insert or update on public.people
    for each row execute function public.guard_person_profile();

-- A household with nobody left is archived; one that gets a member again is not (US3).
-- security definer: it updates households as part of a change to people, which the
-- caller was already allowed to make.
create function public.sync_household_archive()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    affected uuid[] := array_remove(array[
        case when tg_op in ('UPDATE', 'DELETE') then old.household_id end,
        case when tg_op in ('INSERT', 'UPDATE') then new.household_id end
    ], null);
begin
    update public.households h
    set archived_at = case
        when exists (select 1 from public.people p where p.household_id = h.id) then null
        else coalesce(h.archived_at, now())
    end
    where h.id = any (affected)
      and (h.archived_at is null) <> (exists (select 1 from public.people p where p.household_id = h.id));
    return null;
end;
$$;
create trigger sync_household_archive
    after insert or delete or update of household_id on public.people
    for each row execute function public.sync_household_archive();

-- ---------------------------------------------------------------------------
-- Who may see whom (plan D2). This first version: members.view only. T003 adds the
-- Leader scope (people in the groups the user leads). security definer so policies on
-- several tables can share it without recursing through each other's RLS.
-- ---------------------------------------------------------------------------
create function public.can_view_person(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select person is not null and (select public.has_permission('members.view'));
$$;
comment on function public.can_view_person(uuid) is
    'True when the signed-in user may see this person (members.view; Leader scope from T003).';

-- ---------------------------------------------------------------------------
-- Row level security (plan 3.4)
-- ---------------------------------------------------------------------------
alter table public.people enable row level security;
alter table public.households enable row level security;
alter table public.milestone_types enable row level security;
alter table public.milestones enable row level security;

create policy "See people in scope"
    on public.people for select to authenticated
    using ((select public.can_view_person(id)));
create policy "Member managers add people"
    on public.people for insert to authenticated
    with check ((select public.has_permission('members.manage')));
create policy "Member managers edit people"
    on public.people for update to authenticated
    using ((select public.has_permission('members.manage')))
    with check ((select public.has_permission('members.manage')));
-- No delete policy: people are erased only through erase_person() (T006).

create policy "Member viewers see households"
    on public.households for select to authenticated
    using ((select public.has_permission('members.view')));
create policy "Member managers add households"
    on public.households for insert to authenticated
    with check ((select public.has_permission('members.manage')));
create policy "Member managers edit households"
    on public.households for update to authenticated
    using ((select public.has_permission('members.manage')))
    with check ((select public.has_permission('members.manage')));

create policy "Signed-in users read milestone types"
    on public.milestone_types for select to authenticated using (true);
create policy "Member managers add milestone types"
    on public.milestone_types for insert to authenticated
    with check ((select public.has_permission('members.manage')));
create policy "Member managers edit milestone types"
    on public.milestone_types for update to authenticated
    using ((select public.has_permission('members.manage')))
    with check ((select public.has_permission('members.manage')));

create policy "See milestones of people in scope"
    on public.milestones for select to authenticated
    using ((select public.can_view_person(person_id)));
create policy "Member managers add milestones"
    on public.milestones for insert to authenticated
    with check ((select public.has_permission('members.manage')));
create policy "Member managers edit milestones"
    on public.milestones for update to authenticated
    using ((select public.has_permission('members.manage')))
    with check ((select public.has_permission('members.manage')));
create policy "Member managers remove milestones"
    on public.milestones for delete to authenticated
    using ((select public.has_permission('members.manage')));

revoke all on public.people, public.households, public.milestone_types, public.milestones
    from anon, authenticated;
grant select, insert, update on public.people, public.households, public.milestone_types
    to authenticated;
grant select, insert, update, delete on public.milestones to authenticated;

revoke all on function public.can_view_person(uuid) from public, anon;
grant execute on function public.can_view_person(uuid) to authenticated;
revoke all on function public.sync_household_archive() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Audit (plan 3.4). Who may read these log rows is limited in T005.
-- ---------------------------------------------------------------------------
create trigger audit after insert or update or delete on public.people
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.households
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.milestone_types
    for each row execute function audit.log_change('code');
create trigger audit after insert or update or delete on public.milestones
    for each row execute function audit.log_change();
