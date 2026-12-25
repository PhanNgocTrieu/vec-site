-- Sermon schedule (owner, 2026-12-25): who preaches each Sunday. One row per Sunday with a
-- title, a scripture and the names of the preacher and the interpreter (typed, so a guest can
-- be named). Rows
-- exist only once something is typed; the app lists every Sunday of a month.
-- sermons.view reads (every admin position), sermons.manage writes (who manages programs).
-- Nothing is deleted: clearing the fields empties the Sunday.

insert into public.permissions (code, description) values
    ('sermons.view', 'See the sermon schedule'),
    ('sermons.manage', 'Fill in the sermon schedule');
insert into public.position_permissions (position_code, permission_code)
select position_code, replace(permission_code, 'plans.', 'sermons.')
  from public.position_permissions where permission_code like 'plans.%';
insert into public.responsibility_permissions (responsibility_code, permission_code)
select responsibility_code, replace(permission_code, 'plans.', 'sermons.')
  from public.responsibility_permissions where permission_code like 'plans.%';

create table public.sermon_schedule (
    id uuid primary key default gen_random_uuid(),
    sunday date not null unique check (extract(isodow from sunday) = 7),
    title text check (char_length(title) <= 200),
    scripture text check (char_length(scripture) <= 200),
    preacher text check (char_length(preacher) <= 120),
    interpreter text check (char_length(interpreter) <= 120),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.sermon_schedule is
    'The sermon schedule: title, scripture, preacher and interpreter of each Sunday.';

create trigger set_updated_at before update on public.sermon_schedule
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.sermon_schedule
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code)
    values ('public.sermon_schedule', 'sermons.view');

alter table public.sermon_schedule enable row level security;
revoke all on public.sermon_schedule from public, anon, authenticated;
grant all on public.sermon_schedule to service_role;
grant select, insert, update on public.sermon_schedule to authenticated;

create policy "Sermon viewers read the schedule" on public.sermon_schedule
    for select to authenticated using ((select public.has_permission('sermons.view')));
create policy "Sermon managers add a Sunday" on public.sermon_schedule
    for insert to authenticated with check ((select public.has_permission('sermons.manage')));
create policy "Sermon managers edit a Sunday" on public.sermon_schedule
    for update to authenticated
    using ((select public.has_permission('sermons.manage')))
    with check ((select public.has_permission('sermons.manage')));
