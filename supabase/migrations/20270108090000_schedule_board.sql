-- Schedule (owner, 2026-12-28; spec decision 80).
--   * Logistics leaves the Sunday table: one person in charge per month, twelve months a
--     year (schedule_logistics). What was typed per Sunday is gathered under its month; the
--     old column stays, no longer shown.
--   * An announcement is now a card on its Sunday: a title, and optionally when, where and
--     an image. Cards are edited, moved and copied to another Sunday.
-- sermons.view reads, sermons.manage writes, as for the rest of the page.

-- 1. Logistics by month --------------------------------------------------------------------
create table public.schedule_logistics (
    -- The first day of the month.
    month date primary key check (extract(day from month) = 1),
    person text check (char_length(person) <= 200),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.schedule_logistics is
    'Who is in charge of logistics each month, on the Schedule page (spec decision 80).';

insert into public.schedule_logistics (month, person)
select month, left(string_agg(person, ', ' order by first_sunday), 200)
  from (select date_trunc('month', sunday)::date as month, btrim(logistics) as person,
               min(sunday) as first_sunday
          from public.sermon_schedule
         where btrim(logistics) <> ''
         group by 1, 2) typed
 group by month;

create trigger set_updated_at before update on public.schedule_logistics
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.schedule_logistics
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code)
    values ('public.schedule_logistics', 'sermons.view');

alter table public.schedule_logistics enable row level security;
revoke all on public.schedule_logistics from public, anon, authenticated;
grant all on public.schedule_logistics to service_role;
grant select, insert, update on public.schedule_logistics to authenticated;
create policy "Schedule viewers read logistics" on public.schedule_logistics
    for select to authenticated using ((select public.has_permission('sermons.view')));
create policy "Schedule managers add a month" on public.schedule_logistics
    for insert to authenticated with check ((select public.has_permission('sermons.manage')));
create policy "Schedule managers edit a month" on public.schedule_logistics
    for update to authenticated
    using ((select public.has_permission('sermons.manage')))
    with check ((select public.has_permission('sermons.manage')));

comment on table public.sermon_schedule is
    'The Sunday schedule: opening prayer, worship leader, preacher, interpreter and welcoming. The title and scripture of the sermon and logistics (now by month, schedule_logistics) are no longer shown.';

-- 2. Announcement cards ---------------------------------------------------------------------
alter table public.schedule_announcements
    add column title text check (char_length(btrim(title)) between 1 and 200),
    add column time_text text check (char_length(time_text) <= 120),
    add column location text check (char_length(location) <= 200),
    add column updated_at timestamptz not null default now(),
    alter column file_path drop not null;
update public.schedule_announcements set title = 'Announcement' where title is null;
alter table public.schedule_announcements alter column title set not null;
comment on table public.schedule_announcements is
    'Announcement cards of a Sunday, on the Schedule page (spec decisions 79, 80).';
comment on column public.schedule_announcements.time_text is
    'When it happens, as typed ("Sat 15/3, 19:00", "every Friday evening").';

create trigger set_updated_at before update on public.schedule_announcements
    for each row execute function public.set_updated_at();
grant insert (title, time_text, location) on public.schedule_announcements to authenticated;
grant update (sunday, title, time_text, location, file_path)
    on public.schedule_announcements to authenticated;
create policy "Schedule managers edit announcements" on public.schedule_announcements
    for update to authenticated
    using ((select public.has_permission('sermons.manage')))
    with check ((select public.has_permission('sermons.manage')));
