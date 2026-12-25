-- Tasks edited in the list, and one kind of PIC for tasks and program frames (owner,
-- 2026-12-25).
--   * The PIC of a task or a frame row is one church member, one department or cell group, or
--     a typed name (a guest): at most one of the three.
--   * A task keeps its own status (To Do / In Progress / Done), no longer counted from its
--     subtasks; a subtask has the same three statuses instead of a tick.
--   * "+" adds a blank task or subtask, so the title may be empty.
--   * The task page is gone: the old description moves into the notes.
--   * A task's PIC still updates its status, notes and subtasks when the member is linked to
--     their own account (people.profile_id).
-- plan_tasks.pic_id and .description and plan_subtasks.done are no longer used by the app;
-- they stay until a later release.

-- 1. PIC ------------------------------------------------------------------------------------
alter table public.plan_tasks
    alter column title drop not null,
    add column pic_group_id uuid references public.groups (id) on delete set null,
    add column pic_person_id uuid references public.people (id) on delete set null,
    add column pic_other text check (char_length(btrim(pic_other)) between 1 and 120),
    add constraint plan_tasks_one_pic
        check (num_nonnulls(pic_group_id, pic_person_id, pic_other) <= 1);
create index plan_tasks_pic_group_idx on public.plan_tasks (pic_group_id);
create index plan_tasks_pic_person_idx on public.plan_tasks (pic_person_id);

alter table public.plan_program_items
    add column pic_other text check (char_length(btrim(pic_other)) between 1 and 120),
    drop constraint plan_program_items_one_pic,
    add constraint plan_program_items_one_pic
        check (num_nonnulls(pic_group_id, pic_person_id, pic_other) <= 1);

-- The PIC account becomes its member record; without one, its name is kept as typed text.
update public.plan_tasks t
   set pic_person_id = (select p.id from public.people p where p.profile_id = t.pic_id)
 where t.pic_id is not null;
update public.plan_tasks t
   set pic_other = (select left(btrim(a.full_name), 120) from public.profiles a
                     where a.id = t.pic_id and btrim(a.full_name) <> '')
 where t.pic_id is not null and t.pic_person_id is null;

-- 2. Status ---------------------------------------------------------------------------------
alter table public.plan_subtasks
    alter column title drop not null,
    add column status text not null default 'todo'
        check (status in ('todo', 'in_progress', 'done'));
update public.plan_subtasks set status = 'done' where done;

-- A task with subtasks showed their share done: keep what it showed.
update public.plan_tasks t
   set status = case when s.done = s.total then 'done'
                     when s.done > 0 then 'in_progress'
                     else 'todo' end
  from (select task_id, count(*) as total, count(*) filter (where done) as done
          from public.plan_subtasks group by task_id) s
 where s.task_id = t.id;

-- 3. Notes ----------------------------------------------------------------------------------
update public.plan_tasks
   set notes = left(concat_ws(E'\n', nullif(btrim(description), ''), nullif(btrim(notes), '')), 5000)
 where nullif(btrim(description), '') is not null;

-- 4. Grants and the PIC ---------------------------------------------------------------------
grant insert (pic_group_id, pic_person_id, pic_other),
      update (pic_group_id, pic_person_id, pic_other)
    on public.plan_tasks to authenticated;
grant insert (status), update (status) on public.plan_subtasks to authenticated;

create or replace function public.is_task_pic(p_task uuid)
returns boolean language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.plan_tasks t
                     join public.people p on p.id = t.pic_person_id
                    where t.id = p_task and p.profile_id = auth.uid());
$$;

-- Null leaves a value as it is (the list saves one cell at a time); '' clears the notes.
create or replace function public.update_my_task(p_task uuid, p_status text, p_notes text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null or not (
        public.has_permission('plans.manage') or public.is_task_pic(p_task)) then
        raise exception 'Only the person in charge may change this task'
            using errcode = '42501';
    end if;
    update public.plan_tasks
       set status = coalesce(p_status, status),
           notes = case when p_notes is null then notes else nullif(btrim(p_notes), '') end
     where id = p_task;
    return found;
end;
$$;
