-- Programs (owner, 2026-12-22): plans are called "programs" on screen (Retreat, Christmas,
-- Worship Night...). The tables keep their names (plans, plan_tasks) and the permission codes
-- stay plans.view / plans.manage.
--   * a plan gets its situation (thực trạng: what the church and people face now) and its goal
--     (mục tiêu: what the program should achieve), shown at the top of the program;
--   * a plan gets a program frame: its running order, one row per item (time slot, the item
--     such as an ice breaker or worship, its details, a PIC and a note).
-- plans.view reads the frame, plans.manage adds, changes and deletes its rows. Audited.

-- 1. Situation and goal ---------------------------------------------------------------------
alter table public.plans
    add column situation text check (char_length(situation) <= 5000),
    add column goal text check (char_length(goal) <= 5000);
-- plans has column grants (plans v2): add the two new columns to them.
grant insert (situation, goal), update (situation, goal) on public.plans to authenticated;

-- 2. Program frame --------------------------------------------------------------------------
create table public.plan_program_items (
    id uuid primary key default gen_random_uuid(),
    plan_id uuid not null references public.plans (id) on delete cascade,
    -- The day, for a program over several days (a retreat); null for a one-day program.
    slot_date date,
    start_time time not null,
    end_time time,
    title text not null check (char_length(btrim(title)) between 1 and 200),
    details text check (char_length(details) <= 5000),
    pic_id uuid references public.profiles (id) on delete set null,
    note text check (char_length(note) <= 2000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint plan_program_items_times check (end_time is null or end_time >= start_time)
);
comment on table public.plan_program_items is
    'The program frame of a plan: its running order (time slot, item, details, PIC, note).';
create index plan_program_items_plan_idx
    on public.plan_program_items (plan_id, slot_date, start_time);
create index plan_program_items_pic_idx on public.plan_program_items (pic_id);

create trigger set_updated_at before update on public.plan_program_items
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.plan_program_items
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code)
    values ('public.plan_program_items', 'plans.view');

alter table public.plan_program_items enable row level security;
revoke all on public.plan_program_items from public, anon, authenticated;
grant all on public.plan_program_items to service_role;
grant select, insert, update, delete on public.plan_program_items to authenticated;

create policy "Plan viewers read program items" on public.plan_program_items
    for select to authenticated using ((select public.has_permission('plans.view')));
create policy "Plan managers add program items" on public.plan_program_items
    for insert to authenticated with check ((select public.has_permission('plans.manage')));
create policy "Plan managers edit program items" on public.plan_program_items
    for update to authenticated
    using ((select public.has_permission('plans.manage')))
    with check ((select public.has_permission('plans.manage')));
create policy "Plan managers delete program items" on public.plan_program_items
    for delete to authenticated using ((select public.has_permission('plans.manage')));
