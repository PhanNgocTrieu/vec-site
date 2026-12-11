-- 005-attendance-events T003 (spec v0.8 US5, plan D3): yearly totals, worked out when read.
--
-- A person is absent from a roll when (1) the roll exists, i.e. the group took attendance,
-- (2) they were a member of that group on the meeting date, (3) the date is on or after
-- the attendance start date, and (4) they have no presence mark on it. Present is every
-- mark, visitors included; a visitor is never absent from a group they are not in.
-- A year that ends before the start date has no data: present and absent come back null,
-- shown as "-" (spec US5).

create function public.attendance_year_summary(p_year int, p_kind text)
returns table (person_id uuid, full_name text, groups jsonb, present int, absent int)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
    start_date date := (select public.attendance_start_date());
    year_from date;
    year_to date;
    group_kind text;
    has_data boolean;
begin
    if p_kind is null or p_kind not in ('sunday', 'small_group', 'ministry') then
        raise exception 'Unknown meeting kind' using errcode = '22023';
    end if;
    if p_year is null or p_year < 2000 or p_year > 2100 then
        raise exception 'Give a year' using errcode = '22023';
    end if;
    year_from := make_date(p_year, 1, 1);
    year_to := make_date(p_year, 12, 31);
    group_kind := case when p_kind = 'sunday' then 'small_group' else p_kind end;
    has_data := year_to >= start_date;

    return query
    with visible as (
        select g.id, g.name_en, g.name_vi from public.groups g
        where g.kind = group_kind and g.id in (select public.attendance_group_ids())
    ),
    rolls as (
        select r.id, r.group_id, m.meeting_date
        from public.attendance_rolls r
        join public.meetings m on m.id = r.meeting_id
        where has_data
          and m.kind = p_kind
          and m.meeting_date between greatest(year_from, start_date) and year_to
          and r.group_id in (select v.id from visible v)
    ),
    -- Members of a visible group at some time in the year.
    members as (
        select distinct gm.person_id, gm.group_id
        from public.group_members gm
        where gm.group_id in (select v.id from visible v)
          and gm.started_on <= year_to
          and (gm.ended_on is null or gm.ended_on > year_from)
    ),
    marks as (
        select am.person_id, count(*)::int as n
        from public.attendance_marks am
        where am.roll_id in (select r.id from rolls r)
        group by am.person_id
    ),
    absences as (
        select gm.person_id, count(*)::int as n
        from rolls r
        join public.group_members gm
          on gm.group_id = r.group_id
         and gm.started_on <= r.meeting_date
         and (gm.ended_on is null or gm.ended_on > r.meeting_date)
        where not exists (select 1 from public.attendance_marks am
                          where am.roll_id = r.id and am.person_id = gm.person_id)
        group by gm.person_id
    ),
    people_in as (
        select mb.person_id from members mb
        union
        select mk.person_id from marks mk
    )
    select p.id, p.full_name,
        coalesce((
            select jsonb_agg(jsonb_build_object('id', v.id, 'nameEn', v.name_en, 'nameVi', v.name_vi)
                    order by coalesce(v.name_en, v.name_vi))
            from members mb join visible v on v.id = mb.group_id
            where mb.person_id = p.id), '[]'::jsonb),
        case when has_data then coalesce(mk.n, 0) end,
        case when has_data then coalesce(ab.n, 0) end
    from people_in pi
    join public.people p on p.id = pi.person_id
    left join marks mk on mk.person_id = p.id
    left join absences ab on ab.person_id = p.id
    order by public.immutable_unaccent(p.full_name), p.id;
end;
$$;

-- Sunday totals of a year (US5): services counted, the Secretary's head counts, newcomers
-- (recorded plus anonymous). Null when the year ends before the start date.
create function public.sunday_year_totals(p_year int)
returns table (services int, head_count bigint, newcomers int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    start_date date := (select public.attendance_start_date());
begin
    if not (exists (select 1 from public.attendance_group_ids())
            or (select public.has_permission('attendance.record_sunday'))) then
        raise exception 'You cannot see attendance totals' using errcode = '42501';
    end if;
    if p_year is null or p_year < 2000 or p_year > 2100 then
        raise exception 'Give a year' using errcode = '22023';
    end if;
    if make_date(p_year, 12, 31) < start_date then
        return query select null::int, null::bigint, null::int;
        return;
    end if;

    return query
    with sundays as (
        select m.id, m.head_count, m.anonymous_newcomers
        from public.meetings m
        where m.kind = 'sunday'
          and m.meeting_date between greatest(make_date(p_year, 1, 1), start_date)
                                 and make_date(p_year, 12, 31)
    )
    select (select count(*)::int from sundays),
        (select coalesce(sum(s.head_count), 0)::bigint from sundays s),
        (select coalesce(sum(s.anonymous_newcomers), 0)::int from sundays s)
        + (select count(*)::int from public.newcomer_visits v
           where v.meeting_id in (select s.id from sundays s));
end;
$$;

revoke execute on function public.attendance_year_summary(int, text) from public, anon;
revoke execute on function public.sunday_year_totals(int) from public, anon;
