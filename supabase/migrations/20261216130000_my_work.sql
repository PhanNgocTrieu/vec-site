-- 009-ministries T003 (spec v0.2 US6, plan D13): "My tasks", the tasks and visits given to
-- the signed-in user that are not finished, and the overdue count shown on the menu.
-- Overdue is worked out against today in Vietnam time (attendance_today(), 005).

create function public.my_work()
returns table (
    kind text,
    id uuid,
    title text,
    plan_id uuid,
    plan_title text,
    group_name_en text,
    group_name_vi text,
    due_on date,
    status text,
    method text,
    version int,
    overdue boolean
)
language sql
stable
security definer
set search_path = ''
as $$
    select 'task', t.id, t.title, p.id, p.title, g.name_en, g.name_vi, t.due_on, t.status,
           null::text, t.version,
           t.due_on < public.attendance_today()
    from public.plan_task_assignees a
    join public.plan_tasks t on t.id = a.task_id
    join public.ministry_plans p on p.id = t.plan_id
    join public.groups g on g.id = p.group_id
    where a.profile_id = (select auth.uid())
      and t.status not in ('done', 'cancelled')
      and p.status = 'active'
    union all
    select 'visit', v.id, pe.full_name, null, null, null, null, v.planned_on, v.status,
           v.method, v.version,
           v.planned_on < public.attendance_today()
    from public.visits v
    join public.people pe on pe.id = v.person_id
    where v.visitor_id = (select auth.uid())
      and v.status <> 'visited'
    order by 8 nulls last, 3;
$$;
comment on function public.my_work() is
    'Unfinished tasks and visits given to the signed-in user (009 US6).';

create function public.my_overdue_count()
returns int
language sql
stable
security definer
set search_path = ''
as $$
    select count(*)::int from public.my_work() w where w.overdue;
$$;
comment on function public.my_overdue_count() is
    'How many of the signed-in user''s tasks and visits are overdue, for the menu (009 US6).';

revoke all on function public.my_work() from public, anon;
revoke all on function public.my_overdue_count() from public, anon;
grant execute on function public.my_work() to authenticated;
grant execute on function public.my_overdue_count() to authenticated;
