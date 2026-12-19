-- Plans v2 (spec decisions 34-38):
--   * plan categories become data (public.plan_categories), set in Functions → Plan categories;
--   * a plan has ONE title and ONE description (the en/vi pairs are merged, English first),
--     an address (was location), an object (free text; replaces the group it was for), a
--     category and a PIC (an admin user; both optional);
--   * a task gets a description and a deadline (date, optional); its PIC stays optional.
-- A plan's status (To Do / In Progress / Done) is not stored: the app derives it from the
-- progress of its tasks. plans.view reads categories; plans.manage writes them.

-- 1. Categories -----------------------------------------------------------------------------
create table public.plan_categories (
    id uuid primary key default gen_random_uuid(),
    name_en text check (char_length(name_en) <= 80),
    name_vi text check (char_length(name_vi) <= 80),
    sort_order int not null default 100 check (sort_order between 0 and 9999),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint plan_categories_has_a_name check (
        coalesce(nullif(btrim(name_en), ''), nullif(btrim(name_vi), '')) is not null)
);
comment on table public.plan_categories is
    'Kinds of plan (Worship, Outreach...), edited by plan managers in Functions → Plan categories. A category that plans use cannot be deleted.';
create trigger set_updated_at before update on public.plan_categories
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.plan_categories
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code)
values ('public.plan_categories', 'plans.view');

alter table public.plan_categories enable row level security;
revoke all on public.plan_categories from public, anon, authenticated;
grant select, insert, update, delete on public.plan_categories to authenticated;
grant all on public.plan_categories to service_role;
create policy "Plan viewers read plan categories" on public.plan_categories
    for select to authenticated using ((select public.has_permission('plans.view')));
create policy "Plan managers add plan categories" on public.plan_categories
    for insert to authenticated with check ((select public.has_permission('plans.manage')));
create policy "Plan managers edit plan categories" on public.plan_categories
    for update to authenticated
    using ((select public.has_permission('plans.manage')))
    with check ((select public.has_permission('plans.manage')));
create policy "Plan managers delete plan categories" on public.plan_categories
    for delete to authenticated using ((select public.has_permission('plans.manage')));

insert into public.plan_categories (name_en, name_vi, sort_order) values
    ('Worship', 'Thờ phượng', 10),
    ('Fellowship', 'Thông công', 20),
    ('Outreach', 'Truyền giảng', 30),
    ('Training', 'Huấn luyện', 40),
    ('Other', 'Khác', 90);

-- 2. Plans ----------------------------------------------------------------------------------
alter table public.plans
    add column title text,
    add column description text check (char_length(description) <= 5000),
    add column address text check (char_length(address) <= 200),
    add column object text check (char_length(object) <= 200),
    add column category_id uuid references public.plan_categories (id) on delete restrict,
    add column pic_id uuid references public.profiles (id) on delete set null;

update public.plans p set
    title = coalesce(nullif(btrim(p.title_en), ''), nullif(btrim(p.title_vi), '')),
    description = coalesce(nullif(btrim(p.description_en), ''), nullif(btrim(p.description_vi), '')),
    address = p.location,
    object = (select coalesce(g.name_en, g.name_vi) from public.groups g where g.id = p.group_id);

alter table public.plans
    drop constraint plans_has_a_title,
    drop column title_en, drop column title_vi,
    drop column description_en, drop column description_vi,
    drop column location, drop column group_id,
    alter column title set not null,
    add constraint plans_title_length check (char_length(btrim(title)) between 1 and 150);
create index plans_category_idx on public.plans (category_id);
create index plans_pic_idx on public.plans (pic_id);

-- Dropping columns dropped their grants; set the column grants again.
revoke insert, update on public.plans from authenticated;
grant insert (id, title, description, address, object, category_id, pic_id, starts_at, ends_at)
    on public.plans to authenticated;
grant update (title, description, address, object, category_id, pic_id, starts_at, ends_at)
    on public.plans to authenticated;

-- 3. Tasks ----------------------------------------------------------------------------------
alter table public.plan_tasks
    add column description text check (char_length(description) <= 5000),
    add column deadline date;
comment on column public.plan_tasks.deadline is 'Last day to finish the task; optional.';
revoke insert, update on public.plan_tasks from authenticated;
grant insert (id, plan_id, title, description, deadline, pic_id, status, notes, sort_order)
    on public.plan_tasks to authenticated;
grant update (title, description, deadline, pic_id, status, notes, sort_order)
    on public.plan_tasks to authenticated;
