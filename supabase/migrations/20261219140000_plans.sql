-- Plans replace Events (spec-structure.md decisions 28-31).
--
-- A plan is a programme of the church with a start and an end (one day: both on the same day,
-- with times). A plan has tasks; a task has one PIC (an admin user) and may be split into
-- subtasks, each optionally given to a church member. The PIC updates progress: a task with
-- subtasks shows the share of subtasks done; one without has a status (todo, in progress,
-- done). A task also has notes for what needs discussing.
--
-- Who may do what:
--   plans.view   every admin user reads plans, tasks and subtasks.
--   plans.manage Head Unit, Core Team Leader, Core Team, System admin: plans, tasks, anything.
--   the PIC      changes the status and notes of their own task (update_my_task) and adds,
--                edits and deletes the subtasks of their own task.
--
-- The events table, its public site columns and the events.* permissions are dropped; the
-- permission holders carry over to plans.*, and existing events become plans.

-- 1. Permissions ----------------------------------------------------------------------------
insert into public.permissions (code, description) values
    ('plans.view', 'See every plan, its tasks and subtasks'),
    ('plans.manage', 'Add, edit and delete plans and their tasks');
insert into public.position_permissions (position_code, permission_code)
select position_code, replace(permission_code, 'events.', 'plans.')
  from public.position_permissions where permission_code like 'events.%';
insert into public.responsibility_permissions (responsibility_code, permission_code)
select responsibility_code, replace(permission_code, 'events.', 'plans.')
  from public.responsibility_permissions where permission_code like 'events.%';

-- 2. Tables ---------------------------------------------------------------------------------
create table public.plans (
    id uuid primary key default gen_random_uuid(),
    title_en text check (char_length(title_en) <= 150),
    title_vi text check (char_length(title_vi) <= 150),
    description_en text check (char_length(description_en) <= 5000),
    description_vi text check (char_length(description_vi) <= 5000),
    location text check (char_length(location) <= 200),
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    group_id uuid references public.groups (id) on delete restrict,
    created_by uuid default auth.uid() references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint plans_has_a_title check (
        coalesce(nullif(btrim(title_en), ''), nullif(btrim(title_vi), '')) is not null),
    constraint plans_dates check (ends_at >= starts_at)
);
comment on table public.plans is
    'Programmes of the church on a timeline (spec 3.2, decisions 28-31); replaces events.';
create index plans_starts_idx on public.plans (starts_at);
create index plans_group_idx on public.plans (group_id);

create table public.plan_tasks (
    id uuid primary key default gen_random_uuid(),
    plan_id uuid not null references public.plans (id) on delete cascade,
    title text not null check (char_length(btrim(title)) between 1 and 200),
    pic_id uuid references public.profiles (id) on delete set null,
    status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
    notes text check (char_length(notes) <= 5000),
    sort_order int not null default 100 check (sort_order between 0 and 9999),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.plan_tasks is
    'Tasks of a plan. pic_id: the admin user in charge (null only after that user was removed). status counts only when the task has no subtasks.';
create index plan_tasks_plan_idx on public.plan_tasks (plan_id, sort_order);
create index plan_tasks_pic_idx on public.plan_tasks (pic_id);

create table public.plan_subtasks (
    id uuid primary key default gen_random_uuid(),
    task_id uuid not null references public.plan_tasks (id) on delete cascade,
    title text not null check (char_length(btrim(title)) between 1 and 200),
    assignee_id uuid references public.people (id) on delete set null,
    done boolean not null default false,
    sort_order int not null default 100 check (sort_order between 0 and 9999),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.plan_subtasks is
    'Smaller steps of a task. assignee_id: a church member asked to help (they need no account); the PIC tracks progress.';
create index plan_subtasks_task_idx on public.plan_subtasks (task_id, sort_order);

create trigger set_updated_at before update on public.plans
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.plan_tasks
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.plan_subtasks
    for each row execute function public.set_updated_at();
-- Tasks carry free-text notes, so only plans themselves are audited.
create trigger audit after insert or update or delete on public.plans
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code)
values ('public.plans', 'plans.view');

-- 3. RLS and grants -------------------------------------------------------------------------
alter table public.plans enable row level security;
alter table public.plan_tasks enable row level security;
alter table public.plan_subtasks enable row level security;
revoke all on public.plans, public.plan_tasks, public.plan_subtasks
    from public, anon, authenticated;
grant select, delete on public.plans, public.plan_tasks, public.plan_subtasks to authenticated;
grant insert (id, title_en, title_vi, description_en, description_vi, location, starts_at, ends_at,
              group_id) on public.plans to authenticated;
grant update (title_en, title_vi, description_en, description_vi, location, starts_at, ends_at,
              group_id) on public.plans to authenticated;
-- A task's status and notes are changed by its PIC through update_my_task(); managers also
-- edit them directly.
grant insert (id, plan_id, title, pic_id, status, notes, sort_order)
    on public.plan_tasks to authenticated;
grant update (title, pic_id, status, notes, sort_order) on public.plan_tasks to authenticated;
grant insert (id, task_id, title, assignee_id, done, sort_order)
    on public.plan_subtasks to authenticated;
grant update (title, assignee_id, done, sort_order) on public.plan_subtasks to authenticated;
grant all on public.plans, public.plan_tasks, public.plan_subtasks to service_role;

create policy "Plan viewers read plans" on public.plans
    for select to authenticated using ((select public.has_permission('plans.view')));
create policy "Plan managers add plans" on public.plans
    for insert to authenticated with check ((select public.has_permission('plans.manage')));
create policy "Plan managers edit plans" on public.plans
    for update to authenticated
    using ((select public.has_permission('plans.manage')))
    with check ((select public.has_permission('plans.manage')));
create policy "Plan managers delete plans" on public.plans
    for delete to authenticated using ((select public.has_permission('plans.manage')));

create policy "Plan viewers read tasks" on public.plan_tasks
    for select to authenticated using ((select public.has_permission('plans.view')));
create policy "Plan managers add tasks" on public.plan_tasks
    for insert to authenticated with check ((select public.has_permission('plans.manage')));
create policy "Plan managers edit tasks" on public.plan_tasks
    for update to authenticated
    using ((select public.has_permission('plans.manage')))
    with check ((select public.has_permission('plans.manage')));
create policy "Plan managers delete tasks" on public.plan_tasks
    for delete to authenticated using ((select public.has_permission('plans.manage')));

-- The PIC of a task works on its subtasks like a manager does.
create function public.is_task_pic(p_task uuid)
returns boolean language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.plan_tasks t
                    where t.id = p_task and t.pic_id = auth.uid());
$$;
revoke all on function public.is_task_pic(uuid) from public, anon;
grant execute on function public.is_task_pic(uuid) to authenticated;

create policy "Plan viewers read subtasks" on public.plan_subtasks
    for select to authenticated using ((select public.has_permission('plans.view')));
create policy "Managers and PIC add subtasks" on public.plan_subtasks
    for insert to authenticated
    with check ((select public.has_permission('plans.manage'))
                or (select public.is_task_pic(task_id)));
create policy "Managers and PIC edit subtasks" on public.plan_subtasks
    for update to authenticated
    using ((select public.has_permission('plans.manage')) or (select public.is_task_pic(task_id)))
    with check ((select public.has_permission('plans.manage'))
                or (select public.is_task_pic(task_id)));
create policy "Managers and PIC delete subtasks" on public.plan_subtasks
    for delete to authenticated
    using ((select public.has_permission('plans.manage')) or (select public.is_task_pic(task_id)));

-- 4. The PIC changes status and notes of their own task -------------------------------------
create function public.update_my_task(p_task uuid, p_status text, p_notes text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null or not (
        public.has_permission('plans.manage') or public.is_task_pic(p_task)) then
        raise exception 'Only the person in charge may change this task'
            using errcode = '42501';
    end if;
    update public.plan_tasks
       set status = p_status, notes = nullif(btrim(p_notes), '')
     where id = p_task;
    return found;
end;
$$;
revoke all on function public.update_my_task(uuid, text, text) from public, anon;
grant execute on function public.update_my_task(uuid, text, text) to authenticated;

-- 5. Events become plans, then go ------------------------------------------------------------
insert into public.plans (id, title_en, title_vi, description_en, description_vi, location,
                          starts_at, ends_at, group_id, created_by, created_at)
select id, title_en, title_vi, description_en, description_vi, location, starts_at,
       coalesce(ends_at, starts_at), group_id, created_by, created_at
  from public.events where cancelled_at is null;

drop table public.events cascade;
drop function public.events_before_write();
delete from audit.table_permissions where table_name = 'public.events';
delete from public.position_permissions where permission_code like 'events.%';
delete from public.responsibility_permissions where permission_code like 'events.%';
delete from public.permissions where code like 'events.%';

-- 6. Names of the admin users, to choose and show a PIC --------------------------------------
-- profiles are readable by their owner and the user managers only; every plan reader needs
-- the names of the people in charge.
create function public.plan_pic_choices()
returns table (id uuid, full_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
    if not (select public.has_permission('plans.view')) then
        raise exception 'You cannot see these names' using errcode = '42501';
    end if;
    return query
    select p.id, p.full_name from public.profiles p
     where p.status = 'active' order by p.full_name;
end;
$$;
revoke all on function public.plan_pic_choices() from public, anon;
grant execute on function public.plan_pic_choices() to authenticated;
