-- 004-members T038 (spec v1.6, plan D34): a department's meeting time, and a warning (not
-- a refusal) when someone joins a second department that meets at the same time.

alter table public.groups
    add column meeting_weekday smallint,
    add column meeting_start time,
    add column meeting_end time,
    -- ISO weekday: 1 = Monday … 7 = Sunday.
    add constraint groups_meeting_weekday check (meeting_weekday between 1 and 7),
    -- All three or none; departments only; the end after the start.
    add constraint groups_meeting_time check (
        (meeting_weekday is null and meeting_start is null and meeting_end is null)
        or (meeting_weekday is not null and meeting_start is not null
            and meeting_end is not null and kind = 'ministry'
            and meeting_end > meeting_start)
    );

comment on column public.groups.meeting_weekday is
    'Departments: the day they meet, ISO (1 = Monday … 7 = Sunday). Null: not set.';

-- The person's current departments that meet at the same time as the given department
-- (same day, overlapping hours; times that only touch do not overlap). Nothing when the
-- target is not a department with a meeting time, or the person is already in it.
-- security invoker: the caller's RLS applies (group managers and leads read groups).
create function public.ministry_schedule_conflicts(p_person_id uuid, p_group_id uuid)
returns table (
    group_id uuid,
    name_en text,
    name_vi text,
    meeting_weekday smallint,
    meeting_start time,
    meeting_end time
)
language sql
stable
set search_path = ''
as $$
    select o.id, o.name_en, o.name_vi, o.meeting_weekday, o.meeting_start, o.meeting_end
    from public.groups t
    join public.group_members m on m.person_id = p_person_id and m.ended_on is null
    join public.groups o on o.id = m.group_id
    where t.id = p_group_id
      and t.kind = 'ministry'
      and t.meeting_weekday is not null
      and o.kind = 'ministry'
      and o.id <> t.id
      and o.meeting_weekday = t.meeting_weekday
      and o.meeting_start < t.meeting_end
      and t.meeting_start < o.meeting_end
      and not exists (
          select 1 from public.group_members x
          where x.group_id = p_group_id and x.person_id = p_person_id and x.ended_on is null
      )
    order by o.name_en;
$$;
comment on function public.ministry_schedule_conflicts(uuid, uuid) is
    'Current departments of a person meeting at the same time as the given department '
    '(004 v1.6, D34): a warning before adding them.';
revoke all on function public.ministry_schedule_conflicts(uuid, uuid) from public, anon;
grant execute on function public.ministry_schedule_conflicts(uuid, uuid) to authenticated;
