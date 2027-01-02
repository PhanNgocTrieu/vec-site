-- Programs (owner, 2027-01-02; spec decision 84). The status of a program is chosen by a
-- program manager, no longer counted from its tasks. A program that is Done is locked: its
-- details, frames, tasks and subtasks cannot change until its status goes back. It can still
-- be deleted.
alter table public.plans
    add column status text not null default 'todo'
        check (status in ('todo', 'in_progress', 'done'));
comment on column public.plans.status is
    'Chosen by hand (spec decision 84); done locks the program and what belongs to it.';
grant update (status) on public.plans to authenticated;

-- Every program keeps the status it was shown with.
update public.plans p
   set status = case when s.done = s.total then 'done' when s.todo = s.total then 'todo'
                     else 'in_progress' end
  from (select plan_id, count(*) as total,
               count(*) filter (where status = 'done') as done,
               count(*) filter (where status = 'todo') as todo
          from public.plan_tasks group by plan_id) s
 where s.plan_id = p.id;

-- Refuses a change to a locked program or to what belongs to it. Changes the database makes
-- itself (a deleted program, person or group: cascade, set null) run inside another trigger
-- and go through. Error 55000: the program is not in a state that allows it.
create function public.guard_done_plan() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
    v_row jsonb;
    v_plan uuid;
begin
    if pg_trigger_depth() > 1 then
        return coalesce(new, old);
    end if;
    if tg_table_name = 'plans' then
        if old.status = 'done' and new.status = 'done' then
            raise exception 'This program is done' using errcode = '55000';
        end if;
        return new;
    end if;
    foreach v_row in array array_remove(array[to_jsonb(old), to_jsonb(new)], null) loop
        v_plan := coalesce(
            (v_row ->> 'plan_id')::uuid,
            (select t.plan_id from public.plan_tasks t where t.id = (v_row ->> 'task_id')::uuid));
        if exists (select 1 from public.plans p where p.id = v_plan and p.status = 'done') then
            raise exception 'This program is done' using errcode = '55000';
        end if;
    end loop;
    return coalesce(new, old);
end;
$$;
revoke all on function public.guard_done_plan() from public, anon, authenticated;

create trigger guard_done before update on public.plans
    for each row execute function public.guard_done_plan();
create trigger guard_done before insert or update or delete on public.plan_tasks
    for each row execute function public.guard_done_plan();
create trigger guard_done before insert or update or delete on public.plan_subtasks
    for each row execute function public.guard_done_plan();
create trigger guard_done before insert or update or delete on public.plan_frames
    for each row execute function public.guard_done_plan();
create trigger guard_done before insert or update or delete on public.plan_program_items
    for each row execute function public.guard_done_plan();
