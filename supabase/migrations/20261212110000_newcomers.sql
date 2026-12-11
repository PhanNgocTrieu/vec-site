-- 005-attendance-events T002 (spec v0.8 US2, plan D7–D9): the Secretary's part of the
-- Sunday service (head count, newcomers) and erasing a newcomer on request.
--
--   * save_sunday_count() records the head count and the newcomers who gave no details
--     (D7). It returns the total marked present on the small-group rolls, so the page can
--     warn when the head count is smaller; it still saves.
--   * A newcomer's details are kept only with their consent (D8): newcomers holds them,
--     newcomer_visits one row per Sunday they came. Without consent only
--     meetings.anonymous_newcomers goes up. Newcomers never link to people.
--   * newcomer_matches() suggests someone recorded before: same accent-free name, phone or
--     email, as possible_duplicates() does for people (004).
--   * erase_newcomer() (D9) removes the person, their visits and their audit rows; each
--     visit is added to the meeting's anonymous count so the Sunday totals stay.
--   * Reading: newcomers.view (every position in the leadership, spec v0.8). Writing:
--     newcomers.manage (Secretary), only through the functions.

create table public.newcomers (
    id uuid primary key default gen_random_uuid(),
    full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
    phone text check (char_length(phone) <= 30),
    email extensions.citext check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
    note text check (char_length(note) <= 1000),
    consent_on date not null,
    version int not null default 1,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint newcomers_contact check (
        nullif(btrim(phone), '') is not null or email is not null)
);
create index newcomers_name_idx on public.newcomers (public.immutable_unaccent(full_name));

create table public.newcomer_visits (
    newcomer_id uuid not null references public.newcomers (id) on delete cascade,
    meeting_id uuid not null references public.meetings (id) on delete restrict,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    primary key (newcomer_id, meeting_id)
);
create index newcomer_visits_meeting_idx on public.newcomer_visits (meeting_id);

create function public.newcomers_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.full_name := regexp_replace(btrim(new.full_name), '\s+', ' ', 'g');
    new.phone := nullif(btrim(new.phone), '');
    new.note := nullif(btrim(new.note), '');
    if tg_op = 'INSERT' then
        new.version := 1;
        new.created_by := coalesce(new.created_by, auth.uid());
        new.created_at := now();
    else
        new.version := old.version + 1;
        new.created_by := old.created_by;
        new.created_at := old.created_at;
        new.consent_on := old.consent_on;
    end if;
    new.updated_at := now();
    return new;
end;
$$;
create trigger newcomers_before_write
    before insert or update on public.newcomers
    for each row execute function public.newcomers_before_write();

create function public.guard_newcomer_visit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if not exists (select 1 from public.meetings m
                   where m.id = new.meeting_id and m.kind = 'sunday') then
        raise exception 'Newcomers are recorded at the Sunday service' using errcode = '22023';
    end if;
    return new;
end;
$$;
create trigger guard_newcomer_visit
    before insert or update on public.newcomer_visits
    for each row execute function public.guard_newcomer_visit();

-- ---------------------------------------------------------------------------
-- The Sunday service, Secretary's side (D7)
-- ---------------------------------------------------------------------------

-- Checks the caller and the date, then returns the Sunday meeting, opening it if needed.
create function public.open_sunday_for_secretary(p_date date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    meeting uuid;
begin
    if not (select public.has_permission('attendance.record_sunday')) then
        raise exception 'You cannot record the Sunday service' using errcode = '42501';
    end if;
    if p_date is null or extract(isodow from p_date) <> 7 then
        raise exception 'A Sunday service must be on a Sunday' using errcode = '22023';
    end if;
    if not public.attendance_open(p_date) then
        raise exception 'attendance_closed' using errcode = '55000',
            detail = 'Attendance is taken from the start date, up to 7 days back, not ahead.';
    end if;
    insert into public.meetings (kind, meeting_date) values ('sunday', p_date)
    on conflict on constraint meetings_one_per_day do nothing;
    select m.id into meeting from public.meetings m
    where m.kind = 'sunday' and m.meeting_date = p_date;
    return meeting;
end;
$$;
revoke execute on function public.open_sunday_for_secretary(date) from public, anon, authenticated;

-- Saves the head count and the anonymous newcomers. p_version is the version the form
-- was opened with (null when the meeting had no counts yet); a stale one is refused.
-- Returns the new version and the total marked present on the small-group rolls.
create function public.save_sunday_count(
    p_date date, p_head_count int, p_anonymous_newcomers int, p_version int)
returns table (version int, marked_total int)
language plpgsql
security definer
set search_path = ''
as $$
declare
    meeting uuid;
    current public.meetings%rowtype;
begin
    meeting := public.open_sunday_for_secretary(p_date);
    select * into current from public.meetings m where m.id = meeting for update;
    if p_version is distinct from current.version
       and not (p_version is null and current.head_count is null) then
        raise exception 'Someone else changed this Sunday; reload it' using errcode = '40001';
    end if;

    update public.meetings m
    set head_count = p_head_count,
        anonymous_newcomers = coalesce(p_anonymous_newcomers, 0)
    where m.id = meeting;

    return query
    select m.version,
        (select count(*)::int from public.attendance_marks am
         join public.attendance_rolls r on r.id = am.roll_id
         where r.meeting_id = meeting)
    from public.meetings m where m.id = meeting;
end;
$$;

-- One Sunday at a glance: counts, newcomers, and each small group's roll (present count,
-- whether it was taken). For the Secretary and those who read every group.
create function public.sunday_overview(p_date date)
returns table (
    meeting_version int, head_count int, anonymous_newcomers int, newcomers_recorded int,
    group_id uuid, name_en text, name_vi text, roll_taken boolean, present int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    m public.meetings%rowtype;
begin
    if not ((select public.has_permission('attendance.record_sunday'))
            or (select public.has_permission('attendance.view_all'))) then
        raise exception 'You cannot see the Sunday overview' using errcode = '42501';
    end if;
    select * into m from public.meetings mt where mt.kind = 'sunday' and mt.meeting_date = p_date;

    return query
    select m.version, m.head_count, coalesce(m.anonymous_newcomers, 0),
        (select count(*)::int from public.newcomer_visits v where v.meeting_id = m.id),
        g.id, g.name_en, g.name_vi,
        r.id is not null,
        (select count(*)::int from public.attendance_marks am where am.roll_id = r.id)
    from public.groups g
    left join public.attendance_rolls r on r.meeting_id = m.id and r.group_id = g.id
    where g.kind = 'small_group' and (g.archived_at is null or r.id is not null)
    order by coalesce(g.name_en, g.name_vi);
end;
$$;

-- ---------------------------------------------------------------------------
-- Newcomers (D8)
-- ---------------------------------------------------------------------------

-- Records a visit on a Sunday: of someone recorded before (p_newcomer_id), or of a new
-- newcomer who agreed to their details being kept. Returns the newcomer id.
create function public.add_newcomer_visit(
    p_date date, p_newcomer_id uuid,
    p_full_name text default null, p_phone text default null, p_email text default null,
    p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    meeting uuid;
    newcomer uuid := p_newcomer_id;
begin
    if not (select public.has_permission('newcomers.manage')) then
        raise exception 'You cannot record newcomers' using errcode = '42501';
    end if;
    meeting := public.open_sunday_for_secretary(p_date);

    if newcomer is null then
        insert into public.newcomers (full_name, phone, email, note, consent_on)
        values (p_full_name, p_phone, nullif(btrim(p_email), ''), p_note,
                (select public.attendance_today()))
        returning id into newcomer;
    elsif not exists (select 1 from public.newcomers n where n.id = newcomer) then
        raise exception 'Newcomer not found' using errcode = '22023';
    end if;

    insert into public.newcomer_visits (newcomer_id, meeting_id, created_by)
    values (newcomer, meeting, auth.uid())
    on conflict (newcomer_id, meeting_id) do nothing;
    return newcomer;
end;
$$;

-- Takes back a visit recorded by mistake, while the Sunday is still open.
create function public.remove_newcomer_visit(p_date date, p_newcomer_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    meeting uuid;
begin
    if not (select public.has_permission('newcomers.manage')) then
        raise exception 'You cannot record newcomers' using errcode = '42501';
    end if;
    meeting := public.open_sunday_for_secretary(p_date);
    delete from public.newcomer_visits v
    where v.meeting_id = meeting and v.newcomer_id = p_newcomer_id;
end;
$$;

-- Corrects what was recorded about a newcomer.
create function public.update_newcomer(
    p_id uuid, p_full_name text, p_phone text, p_email text, p_note text, p_version int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
    new_version int;
begin
    if not (select public.has_permission('newcomers.manage')) then
        raise exception 'You cannot edit newcomers' using errcode = '42501';
    end if;
    update public.newcomers n
    set full_name = p_full_name, phone = p_phone, email = nullif(btrim(p_email), ''),
        note = p_note
    where n.id = p_id and n.version = p_version
    returning n.version into new_version;
    if new_version is null then
        if exists (select 1 from public.newcomers n where n.id = p_id) then
            raise exception 'Someone else changed this newcomer; reload it' using errcode = '40001';
        end if;
        raise exception 'Newcomer not found' using errcode = '22023';
    end if;
    return new_version;
end;
$$;

-- Someone recorded before with the same accent-free name, phone or email (US2).
create function public.newcomer_matches(p_full_name text, p_phone text, p_email text)
returns table (
    id uuid, full_name text, phone text, email text, last_visit date, visits int,
    matches text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
    name_key text := nullif(regexp_replace(
        btrim(public.immutable_unaccent(coalesce(p_full_name, ''))), '\s+', ' ', 'g'), '');
    phone_key text := public.normalize_phone(p_phone);
    email_key text := nullif(lower(btrim(coalesce(p_email, ''))), '');
begin
    if not (select public.has_permission('newcomers.manage')) then
        raise exception 'You cannot look up newcomers' using errcode = '42501';
    end if;
    return query
    with hits as (
        select n.id, 'name' as match from public.newcomers n
        where name_key is not null
          and regexp_replace(public.immutable_unaccent(n.full_name), '\s+', ' ', 'g') = name_key
        union all
        select n.id, 'phone' from public.newcomers n
        where phone_key is not null and public.normalize_phone(n.phone) = phone_key
        union all
        select n.id, 'email' from public.newcomers n
        where email_key is not null and lower(n.email::text) = email_key
    )
    select n.id, n.full_name, n.phone, n.email::text,
        (select max(m.meeting_date) from public.newcomer_visits v
         join public.meetings m on m.id = v.meeting_id where v.newcomer_id = n.id),
        (select count(*)::int from public.newcomer_visits v where v.newcomer_id = n.id),
        array_agg(distinct hits.match order by hits.match)
    from hits join public.newcomers n on n.id = hits.id
    group by n.id
    order by n.full_name
    limit 10;
end;
$$;

-- The newcomers list (US2): what was recorded, first and last visit, how many visits.
create function public.newcomer_list()
returns table (
    id uuid, full_name text, phone text, email text, note text, consent_on date,
    first_visit date, last_visit date, visits int, version int)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
    if not (select public.has_permission('newcomers.view')) then
        raise exception 'You cannot see newcomers' using errcode = '42501';
    end if;
    return query
    select n.id, n.full_name, n.phone, n.email::text, n.note, n.consent_on,
        min(m.meeting_date), max(m.meeting_date), count(m.id)::int, n.version
    from public.newcomers n
    left join public.newcomer_visits v on v.newcomer_id = n.id
    left join public.meetings m on m.id = v.meeting_id
    group by n.id
    order by max(m.meeting_date) desc nulls last, n.full_name;
end;
$$;

-- Erases a newcomer on request (D9). Their visits stay in the Sunday totals as anonymous.
create function public.erase_newcomer(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    key text := p_id::text;
begin
    if not (select public.has_permission('newcomers.manage')) then
        raise exception 'You cannot erase newcomers' using errcode = '42501';
    end if;
    if not exists (select 1 from public.newcomers n where n.id = p_id for update) then
        raise exception 'Newcomer not found' using errcode = 'P0002';
    end if;

    update public.meetings m
    set anonymous_newcomers = m.anonymous_newcomers + 1
    from public.newcomer_visits v
    where v.newcomer_id = p_id and v.meeting_id = m.id;
    delete from public.newcomers n where n.id = p_id;

    perform set_config('audit.erasing', 'on', true);
    delete from audit.log l
    where (l.table_name = 'public.newcomers' and l.record_id = key)
       or (l.table_name = 'public.newcomer_visits'
           and key in (l.old_data ->> 'newcomer_id', l.new_data ->> 'newcomer_id'));
    perform set_config('audit.erasing', 'off', true);

    insert into audit.log (actor_id, action, table_name, record_id, old_data, new_data)
    values ((select auth.uid()), 'erase', 'public.newcomers', key, null, null);
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS, grants, audit
-- ---------------------------------------------------------------------------
alter table public.newcomers enable row level security;
alter table public.newcomer_visits enable row level security;
revoke all on public.newcomers, public.newcomer_visits from public, anon, authenticated;

grant select on public.newcomers, public.newcomer_visits to authenticated;
create policy "Leadership reads newcomers" on public.newcomers
    for select to authenticated
    using ((select public.has_permission('newcomers.view')));
create policy "Leadership reads newcomer visits" on public.newcomer_visits
    for select to authenticated
    using ((select public.has_permission('newcomers.view')));

revoke execute on function public.save_sunday_count(date, int, int, int) from public, anon;
revoke execute on function public.sunday_overview(date) from public, anon;
revoke execute on function public.add_newcomer_visit(date, uuid, text, text, text, text) from public, anon;
revoke execute on function public.remove_newcomer_visit(date, uuid) from public, anon;
revoke execute on function public.update_newcomer(uuid, text, text, text, text, int) from public, anon;
revoke execute on function public.newcomer_matches(text, text, text) from public, anon;
revoke execute on function public.newcomer_list() from public, anon;
revoke execute on function public.erase_newcomer(uuid) from public, anon;

create trigger audit_newcomers
    after insert or update or delete on public.newcomers
    for each row execute function audit.log_change();
create trigger audit_newcomer_visits
    after insert or update or delete on public.newcomer_visits
    for each row execute function audit.log_change('newcomer_id', 'meeting_id');

insert into audit.table_permissions (table_name, permission_code) values
    ('public.newcomers', 'newcomers.view'),
    ('public.newcomer_visits', 'newcomers.view');
