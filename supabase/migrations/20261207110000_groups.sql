-- 004-members T003: ministries and small groups, membership with history, and the Leader
-- scope. See specs/004-members/plan.md sections 3.1, 3.3, 3.4 (D2, D8).
-- A Leader sees the people of the groups where their own person record is lead or deputy.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.groups (
    id uuid primary key default gen_random_uuid(),
    kind text not null check (kind in ('ministry', 'small_group')),
    name_en text check (char_length(name_en) <= 80),
    name_vi text check (char_length(name_vi) <= 80),
    description text check (char_length(description) <= 1000),
    -- An archived group takes no new members; its history stays (US5).
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint groups_has_a_name check (
        coalesce(nullif(btrim(name_en), ''), nullif(btrim(name_vi), '')) is not null
    )
);

-- One row per stretch of time a person holds a role in a group (plan D8). The current
-- role has ended_on null. Changing role ends the row and starts a new one.
create table public.group_members (
    id uuid primary key default gen_random_uuid(),
    group_id uuid not null references public.groups (id) on delete restrict,
    person_id uuid not null references public.people (id) on delete cascade,
    role text not null check (role in ('lead', 'deputy', 'member')),
    started_on date not null default current_date,
    ended_on date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint group_members_dates check (ended_on is null or ended_on >= started_on)
);
create unique index group_members_current_idx
    on public.group_members (group_id, person_id) where ended_on is null;
create index group_members_person_idx
    on public.group_members (person_id) where ended_on is null;

-- The five ministries (spec US5, v1.1). Configuration, not fake data.
insert into public.groups (kind, name_en, name_vi) values
    ('ministry', 'Media Team', 'Ban Truyền Thông'),
    ('ministry', 'Worship Team', 'Ban Thờ Phượng'),
    ('ministry', 'Welcome Team', 'Ban Chào Mừng'),
    ('ministry', 'Translation Team', 'Ban Thông Dịch'),
    ('ministry', 'Treasury Team', 'Ban Thủ Quỹ');

create trigger set_updated_at before update on public.groups
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.group_members
    for each row execute function public.set_updated_at();

-- Archived groups take no new members, and a group with current members cannot be archived.
create function public.guard_group_members()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.ended_on is null and exists (
        select 1 from public.groups g where g.id = new.group_id and g.archived_at is not null
    ) then
        raise exception 'This group is archived and takes no new members'
            using errcode = '23514';
    end if;
    return new;
end;
$$;
create trigger guard_group_members before insert or update on public.group_members
    for each row execute function public.guard_group_members();

create function public.guard_group_archive()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.archived_at is not null and old.archived_at is null and exists (
        select 1 from public.group_members m where m.group_id = new.id and m.ended_on is null
    ) then
        raise exception 'Remove the current members before archiving this group'
            using errcode = '23514';
    end if;
    return new;
end;
$$;
create trigger guard_group_archive before update on public.groups
    for each row execute function public.guard_group_archive();

-- ---------------------------------------------------------------------------
-- Scope helpers (plan D2). security definer: they read groups and people as their owner,
-- so policies can call them without recursing through each other's RLS. They only ever
-- answer about the signed-in user.
-- ---------------------------------------------------------------------------
create function public.my_person_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
    select p.id from public.people p where p.profile_id = (select auth.uid());
$$;
comment on function public.my_person_id() is
    'The person record linked to the signed-in account, or null.';

create function public.led_group_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select m.group_id
    from public.group_members m
    join public.groups g on g.id = m.group_id
    where m.person_id = public.my_person_id()
      and m.role in ('lead', 'deputy')
      and m.ended_on is null
      and g.archived_at is null;
$$;
comment on function public.led_group_ids() is
    'Current, not archived groups where the signed-in user''s person record is lead or deputy.';

-- Full version (T002 had members.view only): a Leader also sees the current members of
-- the groups they lead. No linked person record: no scope (spike S5).
create or replace function public.can_view_person(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select person is not null and (
        (select public.has_permission('members.view'))
        or (
            (select public.has_permission('members.view_led'))
            and exists (
                select 1
                from public.group_members m
                where m.person_id = person
                  and m.ended_on is null
                  and m.group_id in (select public.led_group_ids())
            )
        )
    );
$$;

-- Leaders also see the households of the people in their scope.
drop policy "Member viewers see households" on public.households;
create policy "See households of people in scope"
    on public.households for select to authenticated
    using (
        (select public.has_permission('members.view'))
        or exists (
            select 1 from public.people p
            where p.household_id = households.id and public.can_view_person(p.id)
        )
    );

-- Set a person's role in a group from a date: ends the current row and starts a new one,
-- in one transaction (plan D8). role null: the person leaves the group. Same role as now:
-- nothing changes. security invoker: RLS (groups.manage) and the audit actor apply.
create function public.change_group_role(
    p_group_id uuid,
    p_person_id uuid,
    p_role text,
    p_on date default current_date
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    current_role_now text;
begin
    if not (select public.has_permission('groups.manage')) then
        raise exception 'You cannot change group members' using errcode = '42501';
    end if;
    select m.role into current_role_now
    from public.group_members m
    where m.group_id = p_group_id and m.person_id = p_person_id and m.ended_on is null;

    if current_role_now is not distinct from p_role then
        return;
    end if;
    if current_role_now is not null then
        if exists (
            select 1 from public.group_members m
            where m.group_id = p_group_id and m.person_id = p_person_id
              and m.ended_on is null and m.started_on > p_on
        ) then
            raise exception 'The change date is before the current role started'
                using errcode = '22007';
        end if;
        update public.group_members
        set ended_on = p_on
        where group_id = p_group_id and person_id = p_person_id and ended_on is null;
    end if;
    if p_role is not null then
        insert into public.group_members (group_id, person_id, role, started_on)
        values (p_group_id, p_person_id, p_role, p_on);
    end if;
end;
$$;
comment on function public.change_group_role(uuid, uuid, text, date) is
    'Set a person''s role in a group from a date (null: leave). Keeps the history.';

-- ---------------------------------------------------------------------------
-- Row level security (plan 3.4)
-- ---------------------------------------------------------------------------
alter table public.groups enable row level security;
alter table public.group_members enable row level security;

create policy "See groups"
    on public.groups for select to authenticated
    using (
        (select public.has_permission('groups.view'))
        or (select public.has_permission('groups.manage'))
        or id in (select public.led_group_ids())
    );
create policy "Group managers add groups"
    on public.groups for insert to authenticated
    with check ((select public.has_permission('groups.manage')));
create policy "Group managers edit groups"
    on public.groups for update to authenticated
    using ((select public.has_permission('groups.manage')))
    with check ((select public.has_permission('groups.manage')));

create policy "See group members"
    on public.group_members for select to authenticated
    using (
        (select public.has_permission('groups.view'))
        or (select public.has_permission('groups.manage'))
        or group_id in (select public.led_group_ids())
    );
create policy "Group managers add group members"
    on public.group_members for insert to authenticated
    with check ((select public.has_permission('groups.manage')));
create policy "Group managers edit group members"
    on public.group_members for update to authenticated
    using ((select public.has_permission('groups.manage')))
    with check ((select public.has_permission('groups.manage')));
-- No deletes: leaving a group ends the row, so the history stays.

revoke all on public.groups, public.group_members from anon, authenticated;
grant select, insert, update on public.groups, public.group_members to authenticated;

revoke all on function public.my_person_id() from public, anon;
revoke all on function public.led_group_ids() from public, anon;
revoke all on function public.change_group_role(uuid, uuid, text, date) from public, anon;
grant execute on function public.my_person_id() to authenticated;
grant execute on function public.led_group_ids() to authenticated;
grant execute on function public.change_group_role(uuid, uuid, text, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Audit
-- ---------------------------------------------------------------------------
create trigger audit after insert or update or delete on public.groups
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.group_members
    for each row execute function audit.log_change();
