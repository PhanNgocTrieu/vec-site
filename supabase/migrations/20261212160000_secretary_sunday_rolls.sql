-- 005 T014 (spec v0.9, plan D19): at the Sunday service the Secretary manages every cell
-- group's roll. Group leads and deputies still take their own; the Secretary
-- (attendance.record_sunday) may mark and correct any cell group's Sunday roll, within
-- the same dates (D5). Cell group and department meetings are unchanged.

-- Whether the caller may write the roll of p_group_id in a meeting of p_kind (dates are
-- checked apart, by attendance_open()).
create function public.can_write_roll(p_kind text, p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select (select public.my_group_role(p_group_id)) is not null
        or (p_kind = 'sunday'
            and (select public.has_permission('attendance.record_sunday'))
            and exists (select 1 from public.groups g
                        where g.id = p_group_id and g.kind = 'small_group'));
$$;
revoke execute on function public.can_write_roll(text, uuid) from public, anon;
grant execute on function public.can_write_roll(text, uuid) to authenticated;

create or replace function public.open_roll_for_write(p_kind text, p_group_id uuid, p_date date)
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
    if not public.can_write_roll(p_kind, p_group_id) then
        raise exception 'Only the lead or deputy of this group, or the Secretary on Sundays, takes its attendance'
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

create or replace function public.attendance_roll(p_kind text, p_group_id uuid, p_date date)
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
    can_edit := public.can_write_roll(p_kind, p_group_id)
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
