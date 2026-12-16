-- 009-ministries T001 (spec v0.2, plan D1–D8, D15, D16): plans, activities, tasks, the
-- people a task is given to, and the problem notes on a task.
--
--   * Three layers (D1): a plan belongs to one group; activities belong to a plan; tasks
--     belong to an activity and repeat its plan_id (set by trigger) so policies and
--     progress counts read one column.
--   * Who edits (D3): plan_group_ids(): every group with ministries.manage_all, the groups
--     that report to you with ministries.manage_reporting (ministries and small groups),
--     and the groups you lead or are deputy of.
--   * Who reads (D4): those editors, plus the admin users given a task in a plan (that plan
--     only).
--   * Tasks go to admin users only (D2): active accounts that hold admin.access.
--   * Task status changes only through set_task_status() (D5): the people given the task
--     and the editors; "blocked" needs a note. Notes go through add_task_note(); they are
--     never edited or deleted, and the audit log keeps them without their text (D16).
--   * An archived group's plans are read only (55000). Concurrent edits: version (D6).

-- ---------------------------------------------------------------------------
-- Permissions (plan 3.2; visits.* are used from T002)
-- ---------------------------------------------------------------------------
insert into public.permissions (code, description) values
    ('ministries.manage_all', 'Edit the plans, activities and tasks of every group'),
    ('ministries.manage_reporting', 'Edit the plans of the groups that report to you in the org chart'),
    ('visits.manage_all', 'Plan and follow visits to anyone in the church list'),
    ('visits.manage_reporting', 'Plan and follow visits to members of the groups that report to you');

insert into public.position_permissions (position_code, permission_code) values
    ('pastoral_team', 'ministries.manage_all'),
    ('pastoral_team', 'visits.manage_all'),
    ('core_team_leader', 'ministries.manage_all'),
    ('core_team_leader', 'visits.manage_all'),
    ('deacon', 'ministries.manage_reporting'),
    ('deacon', 'visits.manage_reporting');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- True for an active account whose position or responsibilities hold admin.access: the
-- people a task or a visit can be given to (D2; 007 member accounts are not).
create function public.is_admin_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.profiles p
        where p.id = p_profile_id
          and p.status = 'active'
          and (
              exists (select 1 from public.position_permissions pp
                      where pp.position_code = p.position_code
                        and pp.permission_code = 'admin.access')
              or exists (select 1 from public.user_responsibilities ur
                         join public.responsibility_permissions rp
                           on rp.responsibility_code = ur.responsibility_code
                         where ur.user_id = p.id and rp.permission_code = 'admin.access')
          )
    );
$$;
comment on function public.is_admin_profile(uuid) is
    'Active account holding admin.access: can be given tasks and visits (009 plan D2).';

create function public.plan_group_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select g.id from public.groups g
    where (select public.has_permission('ministries.manage_all'))
    union
    select g.id from public.groups g
    where (select public.has_permission('ministries.manage_reporting'))
      and g.reports_to_person_id = (select public.my_person_id())
    union
    select public.led_group_ids();
$$;
comment on function public.plan_group_ids() is
    'Groups whose plans the signed-in user edits (009 plan D3).';

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.ministry_plans (
    id uuid primary key default gen_random_uuid(),
    group_id uuid not null references public.groups (id) on delete restrict,
    title text not null check (char_length(btrim(title)) between 1 and 150),
    description text check (char_length(description) <= 4000),
    starts_on date not null,
    ends_on date not null,
    owner_id uuid references public.profiles (id) on delete set null,
    status text not null default 'active' check (status in ('active', 'done', 'cancelled')),
    version int not null default 1,
    created_by uuid default auth.uid() references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint ministry_plans_dates check (ends_on >= starts_on)
);
comment on table public.ministry_plans is
    'A dated plan of one group (009 US1), e.g. a Christmas service. Cancelled, never deleted.';
create index ministry_plans_group_idx on public.ministry_plans (group_id, starts_on);
create index ministry_plans_dates_idx on public.ministry_plans (starts_on, ends_on);
create index ministry_plans_owner_idx on public.ministry_plans (owner_id);

create table public.plan_activities (
    id uuid primary key default gen_random_uuid(),
    plan_id uuid not null references public.ministry_plans (id) on delete cascade,
    title text not null check (char_length(btrim(title)) between 1 and 150),
    due_on date,
    version int not null default 1,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.plan_activities is 'A part of a plan with its own due date (009 US1).';
create index plan_activities_plan_idx on public.plan_activities (plan_id, due_on);

create table public.plan_tasks (
    id uuid primary key default gen_random_uuid(),
    activity_id uuid not null references public.plan_activities (id) on delete cascade,
    plan_id uuid not null references public.ministry_plans (id) on delete cascade,
    title text not null check (char_length(btrim(title)) between 1 and 200),
    description text check (char_length(description) <= 2000),
    due_on date,
    status text not null default 'todo'
        check (status in ('todo', 'doing', 'blocked', 'done', 'cancelled')),
    done_at timestamptz,
    version int not null default 1,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.plan_tasks is
    'A task in an activity (009 US2). plan_id repeats the activity''s plan (trigger).';
comment on column public.plan_tasks.status is
    'Changed only through set_task_status(). Overdue is worked out when read (D7).';
create index plan_tasks_plan_idx on public.plan_tasks (plan_id, status);
create index plan_tasks_activity_idx on public.plan_tasks (activity_id);
create index plan_tasks_due_idx on public.plan_tasks (due_on);

create table public.plan_task_assignees (
    task_id uuid not null references public.plan_tasks (id) on delete cascade,
    profile_id uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (task_id, profile_id)
);
comment on table public.plan_task_assignees is 'Admin users a task is given to (009 D2).';
create index plan_task_assignees_profile_idx on public.plan_task_assignees (profile_id);

create table public.plan_task_notes (
    id uuid primary key default gen_random_uuid(),
    task_id uuid not null references public.plan_tasks (id) on delete cascade,
    author_id uuid not null default auth.uid() references public.profiles (id) on delete restrict,
    body text not null check (char_length(btrim(body)) between 1 and 2000),
    created_at timestamptz not null default now()
);
comment on table public.plan_task_notes is
    'Problem notes on a task (009 US2): a short thread. Never edited or deleted.';
create index plan_task_notes_task_idx on public.plan_task_notes (task_id, created_at);
create index plan_task_notes_author_idx on public.plan_task_notes (author_id);

-- ---------------------------------------------------------------------------
-- Reading scope (D4). Defined after the tables they read.
-- ---------------------------------------------------------------------------
create function public.my_plan_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select distinct t.plan_id
    from public.plan_task_assignees a
    join public.plan_tasks t on t.id = a.task_id
    where a.profile_id = (select auth.uid());
$$;
comment on function public.my_plan_ids() is 'Plans where the signed-in user was given a task.';

create function public.visible_plan_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select p.id from public.ministry_plans p
    where p.group_id in (select public.plan_group_ids())
    union
    select public.my_plan_ids();
$$;
comment on function public.visible_plan_ids() is
    'Plans the signed-in user reads: those of groups they edit, and those with a task of theirs.';

create function public.plan_group_plan_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select p.id from public.ministry_plans p
    where p.group_id in (select public.plan_group_ids());
$$;
comment on function public.plan_group_plan_ids() is
    'Plans the signed-in user edits: those of the groups in plan_group_ids().';

create function public.can_edit_plan(p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.ministry_plans p
        where p.id = p_plan_id and p.group_id in (select public.plan_group_ids()));
$$;

create function public.can_view_plan(p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select p_plan_id in (select public.visible_plan_ids());
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
-- Archived groups keep their plans read only (spec edge case). A plan that is not there
-- (being deleted, its activities and tasks going with it) is not refused here.
create function public.plan_group_is_open(p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select not exists (
        select 1 from public.ministry_plans p
        join public.groups g on g.id = p.group_id
        where p.id = p_plan_id and g.archived_at is not null);
$$;

create function public.ministry_plans_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if tg_op = 'UPDATE' and new.group_id <> old.group_id then
        raise exception 'A plan stays with its group' using errcode = '22023';
    end if;
    if exists (select 1 from public.groups g
               where g.id = new.group_id and g.archived_at is not null) then
        raise exception 'The group is archived: its plans are read only' using errcode = '55000';
    end if;
    if new.owner_id is not null
       and (tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id)
       and not public.is_admin_profile(new.owner_id) then
        raise exception 'The person in charge must be an active admin user' using errcode = '22023';
    end if;
    if tg_op = 'UPDATE' then
        new.version := old.version + 1;
    else
        new.version := 1;
    end if;
    return new;
end;
$$;
create trigger before_write before insert or update on public.ministry_plans
    for each row execute function public.ministry_plans_before_write();

create function public.plan_activities_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    plan_ref uuid := case when tg_op = 'DELETE' then old.plan_id else new.plan_id end;
begin
    if tg_op = 'UPDATE' and new.plan_id <> old.plan_id then
        raise exception 'An activity stays with its plan' using errcode = '22023';
    end if;
    if not public.plan_group_is_open(plan_ref) then
        raise exception 'The group is archived: its plans are read only' using errcode = '55000';
    end if;
    if tg_op = 'DELETE' then
        return old;
    end if;
    if tg_op = 'UPDATE' then
        new.version := old.version + 1;
    else
        new.version := 1;
    end if;
    return new;
end;
$$;
create trigger before_write before insert or update or delete on public.plan_activities
    for each row execute function public.plan_activities_before_write();

create function public.plan_tasks_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    activity_plan uuid;
begin
    if tg_op = 'DELETE' then
        if not public.plan_group_is_open(old.plan_id) then
            raise exception 'The group is archived: its plans are read only' using errcode = '55000';
        end if;
        return old;
    end if;

    select a.plan_id into activity_plan from public.plan_activities a where a.id = new.activity_id;
    if tg_op = 'UPDATE' and activity_plan <> old.plan_id then
        raise exception 'A task moves only between activities of its plan' using errcode = '22023';
    end if;
    new.plan_id := activity_plan;
    if not public.plan_group_is_open(new.plan_id) then
        raise exception 'The group is archived: its plans are read only' using errcode = '55000';
    end if;

    if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
        new.done_at := now();
    elsif new.status <> 'done' then
        new.done_at := null;
    end if;
    if tg_op = 'UPDATE' then
        new.version := old.version + 1;
    else
        new.version := 1;
    end if;
    return new;
end;
$$;
create trigger before_write before insert or update or delete on public.plan_tasks
    for each row execute function public.plan_tasks_before_write();

create function public.plan_task_assignees_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    task_plan uuid;
begin
    select t.plan_id into task_plan from public.plan_tasks t
    where t.id = case when tg_op = 'DELETE' then old.task_id else new.task_id end;
    -- A task being deleted takes its assignees with it: nothing to check then.
    if task_plan is null then
        return case when tg_op = 'DELETE' then old else new end;
    end if;
    if not public.plan_group_is_open(task_plan) then
        raise exception 'The group is archived: its plans are read only' using errcode = '55000';
    end if;
    if tg_op = 'DELETE' then
        return old;
    end if;
    if not public.is_admin_profile(new.profile_id) then
        raise exception 'Tasks go to active admin users only' using errcode = '22023';
    end if;
    return new;
end;
$$;
create trigger before_write before insert or delete on public.plan_task_assignees
    for each row execute function public.plan_task_assignees_before_write();

create trigger set_updated_at before update on public.ministry_plans
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.plan_activities
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.plan_tasks
    for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS (plan 3.4)
-- ---------------------------------------------------------------------------
alter table public.ministry_plans enable row level security;
alter table public.plan_activities enable row level security;
alter table public.plan_tasks enable row level security;
alter table public.plan_task_assignees enable row level security;
alter table public.plan_task_notes enable row level security;

-- Reads the row's own group (not visible_plan_ids(), which looks the row up): an insert
-- with RETURNING checks this policy before the new row is visible to a lookup.
create policy "Read visible plans" on public.ministry_plans for select to authenticated
    using (group_id in (select public.plan_group_ids()) or id in (select public.my_plan_ids()));
create policy "Editors add plans" on public.ministry_plans for insert to authenticated
    with check (group_id in (select public.plan_group_ids()));
create policy "Editors change plans" on public.ministry_plans for update to authenticated
    using (group_id in (select public.plan_group_ids()))
    with check (group_id in (select public.plan_group_ids()));
-- No delete: a plan is cancelled instead.

create policy "Read activities of visible plans" on public.plan_activities
    for select to authenticated
    using (plan_id in (select public.visible_plan_ids()));
create policy "Editors add activities" on public.plan_activities for insert to authenticated
    with check ((select public.can_edit_plan(plan_id)));
create policy "Editors change activities" on public.plan_activities for update to authenticated
    using ((select public.can_edit_plan(plan_id)))
    with check ((select public.can_edit_plan(plan_id)));
create policy "Editors remove activities" on public.plan_activities for delete to authenticated
    using ((select public.can_edit_plan(plan_id)));

create policy "Read tasks of visible plans" on public.plan_tasks for select to authenticated
    using (plan_id in (select public.visible_plan_ids()));
-- plan_id is set from the activity by the before trigger, which runs before this check.
create policy "Editors add tasks" on public.plan_tasks for insert to authenticated
    with check (plan_id in (select public.plan_group_plan_ids()));
create policy "Editors change tasks" on public.plan_tasks for update to authenticated
    using (plan_id in (select public.plan_group_plan_ids()))
    with check (plan_id in (select public.plan_group_plan_ids()));
create policy "Editors remove tasks" on public.plan_tasks for delete to authenticated
    using (plan_id in (select public.plan_group_plan_ids()));

create policy "Read assignees of visible plans" on public.plan_task_assignees
    for select to authenticated
    using (task_id in (select t.id from public.plan_tasks t
                       where t.plan_id in (select public.visible_plan_ids())));
create policy "Editors give tasks" on public.plan_task_assignees for insert to authenticated
    with check (task_id in (select t.id from public.plan_tasks t
                            where t.plan_id in (select public.plan_group_plan_ids())));
create policy "Editors take tasks back" on public.plan_task_assignees for delete to authenticated
    using (task_id in (select t.id from public.plan_tasks t
                       where t.plan_id in (select public.plan_group_plan_ids())));

create policy "Read notes of visible plans" on public.plan_task_notes for select to authenticated
    using (task_id in (select t.id from public.plan_tasks t
                       where t.plan_id in (select public.visible_plan_ids())));
-- No insert, update or delete policy: notes are added through add_task_note().

revoke all on public.ministry_plans, public.plan_activities, public.plan_tasks,
    public.plan_task_assignees, public.plan_task_notes from public, anon, authenticated;
grant select, insert on public.ministry_plans to authenticated;
grant update (title, description, starts_on, ends_on, owner_id, status)
    on public.ministry_plans to authenticated;
grant select, insert, delete on public.plan_activities to authenticated;
grant update (title, due_on) on public.plan_activities to authenticated;
grant select, insert, delete on public.plan_tasks to authenticated;
-- Status goes through set_task_status() only.
grant update (activity_id, title, description, due_on) on public.plan_tasks to authenticated;
grant select, insert, delete on public.plan_task_assignees to authenticated;
grant select on public.plan_task_notes to authenticated;

-- ---------------------------------------------------------------------------
-- Status and notes (D5)
-- ---------------------------------------------------------------------------
create function public.is_task_assignee(p_task_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (select 1 from public.plan_task_assignees a
                   where a.task_id = p_task_id and a.profile_id = (select auth.uid()));
$$;

-- Adds a note to a task the caller may read. Used by add_task_note() and set_task_status().
create function public.insert_task_note(p_task_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    task_plan uuid;
    note_id uuid;
begin
    select t.plan_id into task_plan from public.plan_tasks t where t.id = p_task_id;
    if task_plan is null or not public.can_view_plan(task_plan) then
        raise exception 'You cannot see this task' using errcode = '42501';
    end if;
    if not public.plan_group_is_open(task_plan) then
        raise exception 'The group is archived: its plans are read only' using errcode = '55000';
    end if;
    if p_body is null or char_length(btrim(p_body)) = 0 then
        raise exception 'A note needs some text' using errcode = '22023';
    end if;
    insert into public.plan_task_notes (task_id, author_id, body)
    values (p_task_id, (select auth.uid()), btrim(p_body))
    returning id into note_id;
    return note_id;
end;
$$;
revoke all on function public.insert_task_note(uuid, text) from public, anon, authenticated;

create function public.add_task_note(p_task_id uuid, p_body text)
returns uuid
language sql
security definer
set search_path = ''
as $$
    select public.insert_task_note(p_task_id, p_body);
$$;
comment on function public.add_task_note(uuid, text) is
    'Adds a problem note to a task the caller may read (009 US2).';

-- Returns the task's new version. 42501: not the assignee nor an editor; 40001: the task
-- changed since it was read; 22023: unknown status, or "blocked" without a note.
create function public.set_task_status(
    p_task_id uuid, p_status text, p_version int, p_note text default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
    t public.plan_tasks%rowtype;
    new_version int;
begin
    select * into t from public.plan_tasks where id = p_task_id for update;
    if not found
       or not (public.is_task_assignee(p_task_id) or public.can_edit_plan(t.plan_id)) then
        raise exception 'You cannot change this task' using errcode = '42501';
    end if;
    if p_status is null or p_status not in ('todo', 'doing', 'blocked', 'done', 'cancelled') then
        raise exception 'Unknown status' using errcode = '22023';
    end if;
    if t.version <> p_version then
        raise exception 'The task changed since it was opened' using errcode = '40001';
    end if;
    if p_status = 'blocked' and (p_note is null or char_length(btrim(p_note)) = 0) then
        raise exception 'Say what is blocking the task' using errcode = '22023';
    end if;

    update public.plan_tasks set status = p_status where id = p_task_id
    returning version into new_version;
    if p_note is not null and char_length(btrim(p_note)) > 0 then
        perform public.insert_task_note(p_task_id, p_note);
    end if;
    return new_version;
end;
$$;
comment on function public.set_task_status(uuid, text, int, text) is
    'Changes a task''s status (assignees and editors, 009 D5); "blocked" needs a note.';

-- ---------------------------------------------------------------------------
-- Reading with names (profiles of others are not readable through RLS)
-- ---------------------------------------------------------------------------
-- True when someone given a task in this plan no longer looks after it (D8): their account
-- is not an active admin user, or their person record left the plan's group.
create function public.assignee_not_responsible(p_profile_id uuid, p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select not public.is_admin_profile(p_profile_id)
        or exists (
            select 1
            from public.ministry_plans p
            join public.people pe on pe.profile_id = p_profile_id
            join public.group_members m on m.group_id = p.group_id and m.person_id = pe.id
            where p.id = p_plan_id and m.ended_on is not null
              and not exists (
                  select 1 from public.group_members c
                  where c.group_id = p.group_id and c.person_id = pe.id and c.ended_on is null));
$$;
revoke all on function public.assignee_not_responsible(uuid, uuid) from public, anon, authenticated;

create function public.plan_overview(p_group_id uuid default null)
returns table (
    id uuid,
    group_id uuid,
    group_name_en text,
    group_name_vi text,
    title text,
    starts_on date,
    ends_on date,
    status text,
    owner_id uuid,
    owner_name text,
    can_edit boolean,
    total_tasks int,
    done_tasks int,
    overdue_tasks int,
    blocked_tasks int
)
language sql
stable
security definer
set search_path = ''
as $$
    select p.id, p.group_id, g.name_en, g.name_vi, p.title, p.starts_on, p.ends_on, p.status,
           p.owner_id, o.full_name,
           p.group_id in (select public.plan_group_ids()),
           count(t.id) filter (where t.status <> 'cancelled')::int,
           count(t.id) filter (where t.status = 'done')::int,
           count(t.id) filter (where t.status not in ('done', 'cancelled')
                               and t.due_on < public.attendance_today())::int,
           count(t.id) filter (where t.status = 'blocked')::int
    from public.ministry_plans p
    join public.groups g on g.id = p.group_id
    left join public.profiles o on o.id = p.owner_id
    left join public.plan_tasks t on t.plan_id = p.id
    where p.id in (select public.visible_plan_ids())
      and (p_group_id is null or p.group_id = p_group_id)
    group by p.id, g.id, o.id
    order by p.starts_on, p.title;
$$;
comment on function public.plan_overview(uuid) is
    'Plans the caller reads, with group, person in charge and task counts (009 US1, US3).';

create function public.plan_task_list(p_plan_id uuid)
returns table (
    id uuid,
    activity_id uuid,
    title text,
    description text,
    due_on date,
    status text,
    version int,
    overdue boolean,
    mine boolean,
    note_count int,
    assignees jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not public.can_view_plan(p_plan_id) then
        raise exception 'You cannot see this plan' using errcode = '42501';
    end if;
    return query
        select t.id, t.activity_id, t.title, t.description, t.due_on, t.status, t.version,
               t.status not in ('done', 'cancelled') and t.due_on < public.attendance_today(),
               public.is_task_assignee(t.id),
               (select count(*)::int from public.plan_task_notes n where n.task_id = t.id),
               coalesce((
                   select jsonb_agg(jsonb_build_object(
                              'id', a.profile_id,
                              'name', pr.full_name,
                              'notResponsible', public.assignee_not_responsible(a.profile_id, t.plan_id))
                          order by pr.full_name)
                   from public.plan_task_assignees a
                   join public.profiles pr on pr.id = a.profile_id
                   where a.task_id = t.id), '[]'::jsonb)
        from public.plan_tasks t
        where t.plan_id = p_plan_id
        order by t.due_on nulls last, t.created_at;
end;
$$;
comment on function public.plan_task_list(uuid) is
    'Tasks of a plan with their assignees'' names and flags (009 US2, D8).';

create function public.task_note_thread(p_task_id uuid)
returns table (id uuid, author_name text, mine boolean, body text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    task_plan uuid;
begin
    select t.plan_id into task_plan from public.plan_tasks t where t.id = p_task_id;
    if task_plan is null or not public.can_view_plan(task_plan) then
        raise exception 'You cannot see this task' using errcode = '42501';
    end if;
    return query
        select n.id, a.full_name, n.author_id = (select auth.uid()), n.body, n.created_at
        from public.plan_task_notes n
        left join public.profiles a on a.id = n.author_id
        where n.task_id = p_task_id
        order by n.created_at, n.id;
end;
$$;
comment on function public.task_note_thread(uuid) is
    'Problem notes of a task, oldest first, with author names (009 US2).';

-- One row per person given a task (profile_id set) and one row for the whole plan
-- (profile_id null). Cancelled tasks are left out of every count.
create function public.plan_progress(p_plan_id uuid)
returns table (
    profile_id uuid,
    full_name text,
    not_responsible boolean,
    total int,
    done int,
    overdue int,
    blocked int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not public.can_view_plan(p_plan_id) then
        raise exception 'You cannot see this plan' using errcode = '42501';
    end if;
    return query
        with tasks as (
            select t.id, t.status,
                   t.status not in ('done', 'cancelled')
                       and t.due_on < public.attendance_today() as is_overdue
            from public.plan_tasks t
            where t.plan_id = p_plan_id and t.status <> 'cancelled'
        )
        select null::uuid, null::text, false,
               count(*)::int,
               count(*) filter (where status = 'done')::int,
               count(*) filter (where is_overdue)::int,
               count(*) filter (where status = 'blocked')::int
        from tasks
        union all
        select a.profile_id, pr.full_name,
               public.assignee_not_responsible(a.profile_id, p_plan_id),
               count(*)::int,
               count(*) filter (where tk.status = 'done')::int,
               count(*) filter (where tk.is_overdue)::int,
               count(*) filter (where tk.status = 'blocked')::int
        from tasks tk
        join public.plan_task_assignees a on a.task_id = tk.id
        join public.profiles pr on pr.id = a.profile_id
        group by a.profile_id, pr.full_name;
end;
$$;
comment on function public.plan_progress(uuid) is
    'Progress of a plan as a whole (profile_id null) and per assignee (009 US2, D8).';

-- Plans the caller reads that overlap [p_from, p_to] (D9); owner_overlap: another plan the
-- caller reads has the same person in charge on overlapping dates.
create function public.plan_calendar(p_from date, p_to date)
returns table (
    id uuid,
    title text,
    group_id uuid,
    group_name_en text,
    group_name_vi text,
    starts_on date,
    ends_on date,
    status text,
    owner_name text,
    owner_overlap boolean
)
language sql
stable
security definer
set search_path = ''
as $$
    with visible as (
        select p.* from public.ministry_plans p
        where p.id in (select public.visible_plan_ids()) and p.status <> 'cancelled'
    )
    select v.id, v.title, v.group_id, g.name_en, g.name_vi, v.starts_on, v.ends_on, v.status,
           o.full_name,
           v.owner_id is not null and exists (
               select 1 from visible w
               where w.id <> v.id and w.owner_id = v.owner_id
                 and w.starts_on <= v.ends_on and w.ends_on >= v.starts_on)
    from visible v
    join public.groups g on g.id = v.group_id
    left join public.profiles o on o.id = v.owner_id
    where v.starts_on <= p_to and v.ends_on >= p_from
    order by v.starts_on, v.title;
$$;
comment on function public.plan_calendar(date, date) is
    'Plans the caller reads within a date range, for the plan calendar (009 US4).';

-- Groups for the Plans page filter (D10): those whose plans the caller edits, and those of
-- plans where the caller was given a task. Group names are not readable to everyone
-- through RLS (groups.view), so this returns them.
create function public.plan_groups()
returns table (id uuid, kind text, name_en text, name_vi text, can_edit boolean, archived boolean)
language sql
stable
security definer
set search_path = ''
as $$
    select g.id, g.kind, g.name_en, g.name_vi,
           g.id in (select public.plan_group_ids()) and g.archived_at is null,
           g.archived_at is not null
    from public.groups g
    where g.id in (select public.plan_group_ids())
       or g.id in (select p.group_id from public.ministry_plans p
                   where p.id in (select public.my_plan_ids()));
$$;
comment on function public.plan_groups() is
    'Groups whose plans the caller reads, with names and whether they edit them (009 US3).';

-- Active admin users a task or a visit can be given to, for those who give them.
create function public.assignable_profiles()
returns table (id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not exists (select public.plan_group_ids())
       and not public.has_permission('visits.manage_all')
       and not public.has_permission('visits.manage_reporting') then
        raise exception 'You do not give tasks or visits' using errcode = '42501';
    end if;
    return query
        select p.id, p.full_name from public.profiles p
        where public.is_admin_profile(p.id)
        order by p.full_name;
end;
$$;
comment on function public.assignable_profiles() is
    'Active admin users, for choosing who a task or a visit goes to (009 D2).';

-- ---------------------------------------------------------------------------
-- Audit (D16). Notes are logged without their text.
-- ---------------------------------------------------------------------------
create function audit.log_plan_task_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    old_row jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) - 'body' end;
    new_row jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) - 'body' end;
begin
    insert into audit.log (actor_id, action, table_name, record_id, old_data, new_data)
    values ((select auth.uid()), lower(tg_op), 'public.plan_task_notes',
            coalesce(new_row, old_row) ->> 'id', old_row, new_row);
    return null;
end;
$$;
comment on function audit.log_plan_task_note() is
    'Audit trigger for plan_task_notes: who, when and which task; never the text.';
revoke all on function audit.log_plan_task_note() from public, anon, authenticated;

create trigger audit after insert or update or delete on public.ministry_plans
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.plan_activities
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.plan_tasks
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.plan_task_assignees
    for each row execute function audit.log_change('task_id', 'profile_id');
create trigger audit after insert or update or delete on public.plan_task_notes
    for each row execute function audit.log_plan_task_note();

insert into audit.table_permissions (table_name, permission_code) values
    ('public.ministry_plans', 'ministries.manage_all'),
    ('public.plan_activities', 'ministries.manage_all'),
    ('public.plan_tasks', 'ministries.manage_all'),
    ('public.plan_task_assignees', 'ministries.manage_all'),
    ('public.plan_task_notes', 'ministries.manage_all');

-- ---------------------------------------------------------------------------
-- Function grants
-- ---------------------------------------------------------------------------
revoke all on function public.is_admin_profile(uuid) from public, anon;
revoke all on function public.plan_group_ids() from public, anon;
revoke all on function public.my_plan_ids() from public, anon;
revoke all on function public.visible_plan_ids() from public, anon;
revoke all on function public.plan_group_plan_ids() from public, anon;
revoke all on function public.can_edit_plan(uuid) from public, anon;
revoke all on function public.can_view_plan(uuid) from public, anon;
revoke all on function public.plan_group_is_open(uuid) from public, anon;
revoke all on function public.is_task_assignee(uuid) from public, anon;
revoke all on function public.add_task_note(uuid, text) from public, anon;
revoke all on function public.set_task_status(uuid, text, int, text) from public, anon;
revoke all on function public.plan_overview(uuid) from public, anon;
revoke all on function public.plan_task_list(uuid) from public, anon;
revoke all on function public.task_note_thread(uuid) from public, anon;
revoke all on function public.plan_progress(uuid) from public, anon;
revoke all on function public.plan_calendar(date, date) from public, anon;
revoke all on function public.assignable_profiles() from public, anon;
revoke all on function public.plan_groups() from public, anon;
grant execute on function public.is_admin_profile(uuid) to authenticated;
grant execute on function public.plan_group_ids() to authenticated;
grant execute on function public.my_plan_ids() to authenticated;
grant execute on function public.visible_plan_ids() to authenticated;
grant execute on function public.plan_group_plan_ids() to authenticated;
grant execute on function public.can_edit_plan(uuid) to authenticated;
grant execute on function public.can_view_plan(uuid) to authenticated;
grant execute on function public.plan_group_is_open(uuid) to authenticated;
grant execute on function public.is_task_assignee(uuid) to authenticated;
grant execute on function public.add_task_note(uuid, text) to authenticated;
grant execute on function public.set_task_status(uuid, text, int, text) to authenticated;
grant execute on function public.plan_overview(uuid) to authenticated;
grant execute on function public.plan_task_list(uuid) to authenticated;
grant execute on function public.task_note_thread(uuid) to authenticated;
grant execute on function public.plan_progress(uuid) to authenticated;
grant execute on function public.plan_calendar(date, date) to authenticated;
grant execute on function public.assignable_profiles() to authenticated;
grant execute on function public.plan_groups() to authenticated;
