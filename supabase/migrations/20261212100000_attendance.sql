-- 005-attendance-events T001 (spec v0.8, plan D1–D6, D10, D17): meetings, rolls and
-- presence marks.
--
--   * Three layers (D1). meetings: one Sunday service, one small-group meeting or one
--     ministry meeting on a date. attendance_rolls: the roll of one group in that meeting
--     (a Sunday has one per small group; a group meeting has exactly one, its own).
--     attendance_marks: one row per person PRESENT on a roll. A roll that exists means the
--     group took attendance; absence is worked out when read (D3, T003).
--   * Writes go one person at a time through set_attendance() (D2), so two people marking
--     the same meeting keep both changes. The first mark opens the meeting and the roll;
--     open_empty_roll() records a meeting nobody came to.
--   * The database checks every write (D5): only the current lead or deputy of the group,
--     from the attendance start date, not after today, at most 7 days back, in Vietnam time;
--     a Sunday service is on a Sunday; an archived group opens no new meeting.
--   * Reading (D6) goes through attendance_group_ids(): everything for attendance.view_all,
--     the groups that report to you for attendance.view_reporting, your own groups as lead
--     or deputy.
--   * The attendance start date (D10) lives in attendance_settings, one row, 2027-01-01.

-- ---------------------------------------------------------------------------
-- Permissions (plan 3.2; newcomers.* and events.* are used from T002 and T004)
-- ---------------------------------------------------------------------------
insert into public.permissions (code, description) values
    ('attendance.view_all', 'See attendance and yearly totals of every group'),
    ('attendance.view_reporting', 'See attendance of the groups that report to you in the org chart'),
    ('attendance.record_sunday', 'Record the Sunday head count and newcomers'),
    ('attendance.configure', 'Set the attendance start date'),
    ('newcomers.view', 'See the newcomers who visited and what was recorded about them'),
    ('newcomers.manage', 'Record newcomers and erase them on request'),
    ('events.manage_all', 'Manage every event and its registrations'),
    ('events.manage_public', 'Manage public events and their registrations');

insert into public.position_permissions (position_code, permission_code) values
    ('pastoral_team', 'attendance.view_all'),
    ('pastoral_team', 'newcomers.view'),
    ('core_team_leader', 'attendance.view_all'),
    ('core_team_leader', 'newcomers.view'),
    ('deacon', 'attendance.view_reporting'),
    ('deacon', 'newcomers.view'),
    ('leader', 'newcomers.view'),
    -- Personnel (Staff Team) ranks with group leads and deputies (spec v0.8).
    ('staff', 'newcomers.view');

insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('secretary', 'attendance.view_all'),
    ('secretary', 'attendance.record_sunday'),
    ('secretary', 'newcomers.view'),
    ('secretary', 'newcomers.manage'),
    ('secretary', 'events.manage_all'),
    ('media', 'events.manage_public'),
    ('system_admin', 'attendance.configure');

-- ---------------------------------------------------------------------------
-- Settings (D10)
-- ---------------------------------------------------------------------------
create table public.attendance_settings (
    id boolean primary key default true check (id),
    start_date date not null default date '2027-01-01',
    updated_at timestamptz not null default now()
);
comment on table public.attendance_settings is
    'One row. Attendance is taken and counted from start_date on (005 D10).';
insert into public.attendance_settings default values;

-- ---------------------------------------------------------------------------
-- Meetings, rolls, marks (D1)
-- ---------------------------------------------------------------------------
create table public.meetings (
    id uuid primary key default gen_random_uuid(),
    kind text not null check (kind in ('sunday', 'small_group', 'ministry')),
    group_id uuid references public.groups (id) on delete restrict,
    meeting_date date not null,
    -- Sunday only, recorded by the Secretary (D7, T002).
    head_count int check (head_count between 0 and 5000),
    anonymous_newcomers int not null default 0 check (anonymous_newcomers between 0 and 5000),
    version int not null default 1,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint meetings_group_by_kind check ((kind = 'sunday') = (group_id is null)),
    constraint meetings_sunday_counts check (
        kind = 'sunday' or (head_count is null and anonymous_newcomers = 0)),
    constraint meetings_one_per_day unique nulls not distinct (kind, group_id, meeting_date)
);
create index meetings_date_idx on public.meetings (meeting_date);

create table public.attendance_rolls (
    id uuid primary key default gen_random_uuid(),
    meeting_id uuid not null references public.meetings (id) on delete cascade,
    group_id uuid not null references public.groups (id) on delete restrict,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    constraint attendance_rolls_one_per_group unique (meeting_id, group_id)
);
create index attendance_rolls_group_idx on public.attendance_rolls (group_id);

create table public.attendance_marks (
    roll_id uuid not null references public.attendance_rolls (id) on delete cascade,
    person_id uuid not null references public.people (id) on delete cascade,
    marked_by uuid references public.profiles (id) on delete set null,
    marked_at timestamptz not null default now(),
    primary key (roll_id, person_id)
);
create index attendance_marks_person_idx on public.attendance_marks (person_id);

-- A meeting's group matches its kind; a Sunday service is on a Sunday. version and
-- updated_at as elsewhere (004 D7).
create function public.guard_meeting()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    group_kind text;
begin
    if new.kind = 'sunday' then
        if extract(isodow from new.meeting_date) <> 7 then
            raise exception 'A Sunday service must be on a Sunday' using errcode = '22023';
        end if;
    else
        select g.kind into group_kind from public.groups g where g.id = new.group_id;
        if group_kind is distinct from new.kind then
            raise exception 'The group does not match the meeting kind' using errcode = '22023';
        end if;
    end if;

    if tg_op = 'INSERT' then
        new.version := 1;
        new.created_by := coalesce(new.created_by, auth.uid());
        new.created_at := now();
    else
        if new.kind <> old.kind or new.group_id is distinct from old.group_id
           or new.meeting_date <> old.meeting_date then
            raise exception 'A meeting keeps its kind, group and date' using errcode = '22023';
        end if;
        new.version := old.version + 1;
        new.created_by := old.created_by;
        new.created_at := old.created_at;
    end if;
    new.updated_at := now();
    return new;
end;
$$;
create trigger guard_meeting
    before insert or update on public.meetings
    for each row execute function public.guard_meeting();

-- A Sunday roll belongs to a small group; a group meeting has the roll of its own group.
create function public.guard_attendance_roll()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    m public.meetings%rowtype;
begin
    select * into m from public.meetings where id = new.meeting_id;
    if m.kind = 'sunday' then
        if not exists (select 1 from public.groups g
                       where g.id = new.group_id and g.kind = 'small_group') then
            raise exception 'A Sunday roll belongs to a small group' using errcode = '22023';
        end if;
    elsif new.group_id <> m.group_id then
        raise exception 'A group meeting has the roll of its own group' using errcode = '22023';
    end if;
    return new;
end;
$$;
create trigger guard_attendance_roll
    before insert or update on public.attendance_rolls
    for each row execute function public.guard_attendance_roll();

-- ---------------------------------------------------------------------------
-- Dates and scope (D5, D6)
-- ---------------------------------------------------------------------------

-- Today in Vietnam: the server runs in UTC.
create function public.attendance_today()
returns date
language sql
stable
set search_path = ''
as $$
    select (now() at time zone 'Asia/Ho_Chi_Minh')::date;
$$;

create function public.attendance_start_date()
returns date
language sql
stable
security definer
set search_path = ''
as $$
    select s.start_date from public.attendance_settings s;
$$;

-- A meeting on this date can still be marked: from the start date, not after today, at
-- most 7 days back (spec US1).
create function public.attendance_open(p_date date)
returns boolean
language sql
stable
set search_path = ''
as $$
    select p_date is not null
       and p_date >= (select public.attendance_start_date())
       and p_date <= (select public.attendance_today())
       and p_date >= (select public.attendance_today()) - 7;
$$;

-- The groups whose attendance the caller may read (D6).
create function public.attendance_group_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select g.id from public.groups g
    where (select public.has_permission('attendance.view_all'))
    union
    select g.id from public.groups g
    where (select public.has_permission('attendance.view_reporting'))
      and g.reports_to_person_id = (select public.my_person_id())
    union
    select public.led_group_ids();
$$;

-- The groups the caller takes attendance for: current lead or deputy, group not archived.
create function public.my_roll_groups()
returns table (group_id uuid, kind text, name_en text, name_vi text, role text)
language sql
stable
security definer
set search_path = ''
as $$
    select g.id, g.kind, g.name_en, g.name_vi, m.role
    from public.group_members m
    join public.groups g on g.id = m.group_id
    where m.person_id = (select public.my_person_id())
      and m.role in ('lead', 'deputy')
      and m.ended_on is null
      and g.archived_at is null
    order by g.kind, coalesce(g.name_en, g.name_vi);
$$;

-- Checks a write to the roll of p_group_id in a meeting of p_kind on p_date, then returns
-- the roll id, opening the meeting and the roll when needed.
create function public.open_roll_for_write(p_kind text, p_group_id uuid, p_date date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    g public.groups%rowtype;
    meeting uuid;
    roll uuid;
begin
    if p_kind is null or p_kind not in ('sunday', 'small_group', 'ministry') then
        raise exception 'Unknown meeting kind' using errcode = '22023';
    end if;
    select * into g from public.groups where id = p_group_id;
    if not found then
        raise exception 'Group not found' using errcode = '22023';
    end if;
    if (p_kind = 'sunday' and g.kind <> 'small_group')
       or (p_kind <> 'sunday' and g.kind <> p_kind) then
        raise exception 'The group does not match the meeting kind' using errcode = '22023';
    end if;
    if g.archived_at is not null then
        raise exception 'This group is archived' using errcode = '55000';
    end if;
    if (select public.my_group_role(p_group_id)) is null then
        raise exception 'Only the lead or deputy of this group takes its attendance'
            using errcode = '42501';
    end if;
    if p_kind = 'sunday' and extract(isodow from p_date) <> 7 then
        raise exception 'A Sunday service must be on a Sunday' using errcode = '22023';
    end if;
    if not public.attendance_open(p_date) then
        raise exception 'attendance_closed' using errcode = '55000',
            detail = 'Attendance is taken from the start date, up to 7 days back, not ahead.';
    end if;

    insert into public.meetings (kind, group_id, meeting_date)
    values (p_kind, case when p_kind = 'sunday' then null else p_group_id end, p_date)
    on conflict on constraint meetings_one_per_day do nothing;
    select m.id into meeting from public.meetings m
    where m.kind = p_kind
      and m.group_id is not distinct from case when p_kind = 'sunday' then null else p_group_id end
      and m.meeting_date = p_date;

    insert into public.attendance_rolls (meeting_id, group_id, created_by)
    values (meeting, p_group_id, auth.uid())
    on conflict on constraint attendance_rolls_one_per_group do nothing;
    select r.id into roll from public.attendance_rolls r
    where r.meeting_id = meeting and r.group_id = p_group_id;
    return roll;
end;
$$;
revoke execute on function public.open_roll_for_write(text, uuid, date) from public, anon, authenticated;

-- Marks one person present or not (D2). Returns how many are present on the roll now.
create function public.set_attendance(
    p_kind text, p_group_id uuid, p_date date, p_person_id uuid, p_present boolean)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
    roll uuid;
begin
    if p_person_id is null or p_present is null then
        raise exception 'person and presence are required' using errcode = '22023';
    end if;
    roll := public.open_roll_for_write(p_kind, p_group_id, p_date);
    if not exists (select 1 from public.people where id = p_person_id) then
        raise exception 'Person not found' using errcode = '22023';
    end if;

    if p_present then
        insert into public.attendance_marks (roll_id, person_id, marked_by)
        values (roll, p_person_id, auth.uid())
        on conflict (roll_id, person_id) do nothing;
    else
        delete from public.attendance_marks where roll_id = roll and person_id = p_person_id;
    end if;
    return (select count(*)::int from public.attendance_marks where roll_id = roll);
end;
$$;

-- "Nobody came": the roll exists, so the meeting counts as taken (D2).
create function public.open_empty_roll(p_kind text, p_group_id uuid, p_date date)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
    roll uuid;
begin
    roll := public.open_roll_for_write(p_kind, p_group_id, p_date);
    return (select count(*)::int from public.attendance_marks where roll_id = roll);
end;
$$;

-- The roll of a group on a date: its members on that date, plus anyone else marked present
-- (visitors from outside the group, D4). taken says whether the roll exists; editable
-- whether the caller may still change it.
create function public.attendance_roll(p_kind text, p_group_id uuid, p_date date)
returns table (
    person_id uuid, full_name text, role text, is_member boolean, present boolean,
    taken boolean, editable boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    roll uuid;
    meeting uuid;
    can_edit boolean;
begin
    if p_group_id is null
       or p_group_id not in (select public.attendance_group_ids()) then
        raise exception 'You cannot see this roll' using errcode = '42501';
    end if;
    can_edit := (select public.my_group_role(p_group_id)) is not null
        and public.attendance_open(p_date);

    select m.id into meeting from public.meetings m
    where m.kind = p_kind
      and m.group_id is not distinct from case when p_kind = 'sunday' then null else p_group_id end
      and m.meeting_date = p_date;
    select r.id into roll from public.attendance_rolls r
    where r.meeting_id = meeting and r.group_id = p_group_id;

    return query
    with members as (
        select gm.person_id, gm.role
        from public.group_members gm
        where gm.group_id = p_group_id
          and gm.started_on <= p_date
          and (gm.ended_on is null or gm.ended_on > p_date)
    ),
    everyone as (
        select mb.person_id, mb.role, true as is_member from members mb
        union all
        select am.person_id, null, false
        from public.attendance_marks am
        where am.roll_id = roll
          and am.person_id not in (select mb.person_id from members mb)
    )
    select e.person_id, p.full_name, e.role, e.is_member,
        exists (select 1 from public.attendance_marks am
                where am.roll_id = roll and am.person_id = e.person_id),
        roll is not null,
        can_edit
    from everyone e
    join public.people p on p.id = e.person_id
    order by e.is_member desc,
        case e.role when 'lead' then 0 when 'deputy' then 1 else 2 end,
        public.immutable_unaccent(p.full_name);
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS (plan 3.4): reads by scope, writes only through the functions above
-- ---------------------------------------------------------------------------
alter table public.attendance_settings enable row level security;
alter table public.meetings enable row level security;
alter table public.attendance_rolls enable row level security;
alter table public.attendance_marks enable row level security;

revoke all on public.attendance_settings, public.meetings, public.attendance_rolls,
    public.attendance_marks from public, anon, authenticated;

grant select, update (start_date) on public.attendance_settings to authenticated;
create policy "Admin users read the attendance settings" on public.attendance_settings
    for select to authenticated
    using ((select public.has_permission('admin.access')));
create policy "System admins set the attendance start date" on public.attendance_settings
    for update to authenticated
    using ((select public.has_permission('attendance.configure')))
    with check ((select public.has_permission('attendance.configure')));

grant select on public.meetings to authenticated;
create policy "Attendance readers see meetings in scope" on public.meetings
    for select to authenticated
    using (
        group_id in (select public.attendance_group_ids())
        or (kind = 'sunday' and (
            exists (select 1 from public.attendance_group_ids())
            or (select public.has_permission('attendance.record_sunday'))))
    );

grant select on public.attendance_rolls to authenticated;
create policy "Attendance readers see rolls in scope" on public.attendance_rolls
    for select to authenticated
    using (group_id in (select public.attendance_group_ids()));

grant select on public.attendance_marks to authenticated;
create policy "Attendance readers see marks in scope" on public.attendance_marks
    for select to authenticated
    using (roll_id in (
        select r.id from public.attendance_rolls r
        where r.group_id in (select public.attendance_group_ids())));

revoke execute on function public.attendance_start_date() from public, anon;
revoke execute on function public.attendance_group_ids() from public, anon;
revoke execute on function public.my_roll_groups() from public, anon;
revoke execute on function public.set_attendance(text, uuid, date, uuid, boolean) from public, anon;
revoke execute on function public.open_empty_roll(text, uuid, date) from public, anon;
revoke execute on function public.attendance_roll(text, uuid, date) from public, anon;

-- ---------------------------------------------------------------------------
-- Audit (D17)
-- ---------------------------------------------------------------------------
create trigger audit_attendance_settings
    after insert or update or delete on public.attendance_settings
    for each row execute function audit.log_change();
create trigger audit_meetings
    after insert or update or delete on public.meetings
    for each row execute function audit.log_change();
create trigger audit_attendance_rolls
    after insert or update or delete on public.attendance_rolls
    for each row execute function audit.log_change();
create trigger audit_attendance_marks
    after insert or update or delete on public.attendance_marks
    for each row execute function audit.log_change('roll_id', 'person_id');

insert into audit.table_permissions (table_name, permission_code) values
    ('public.attendance_settings', 'attendance.configure'),
    ('public.meetings', 'attendance.view_all'),
    ('public.attendance_rolls', 'attendance.view_all'),
    ('public.attendance_marks', 'attendance.view_all');
