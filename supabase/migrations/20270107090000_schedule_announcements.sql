-- Announcements on the Schedule (owner, 2026-12-28; spec decision 79): images shown each
-- Sunday, as a gallery under the schedule of the month. Images only, no text.
--   * Table schedule_announcements: one row per image, under a Sunday. Who reads the
--     schedule sees them (sermons.view); who fills it in adds and deletes them
--     (sermons.manage). An image is never edited: delete it and add another.
--   * Private bucket announcements: JPEG only (the browser converts and shrinks), 5 MB.

create table public.schedule_announcements (
    id uuid primary key default gen_random_uuid(),
    sunday date not null check (extract(isodow from sunday) = 7),
    file_path text not null unique check (file_path ~ '^[0-9a-f-]{36}\.jpg$'),
    created_by uuid default auth.uid() references public.profiles (id) on delete set null,
    created_at timestamptz not null default now()
);
comment on table public.schedule_announcements is
    'Announcement images of a Sunday, on the Schedule page (spec 3.2, decision 79).';
create index schedule_announcements_sunday_idx
    on public.schedule_announcements (sunday, created_at);
create index schedule_announcements_created_by_idx
    on public.schedule_announcements (created_by);

create trigger audit after insert or update or delete on public.schedule_announcements
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code)
    values ('public.schedule_announcements', 'sermons.view');

alter table public.schedule_announcements enable row level security;
revoke all on public.schedule_announcements from public, anon, authenticated;
grant all on public.schedule_announcements to service_role;
grant select, delete on public.schedule_announcements to authenticated;
grant insert (sunday, file_path) on public.schedule_announcements to authenticated;

create policy "Schedule viewers see announcements" on public.schedule_announcements
    for select to authenticated using ((select public.has_permission('sermons.view')));
create policy "Schedule managers add announcements" on public.schedule_announcements
    for insert to authenticated with check ((select public.has_permission('sermons.manage')));
create policy "Schedule managers delete announcements" on public.schedule_announcements
    for delete to authenticated using ((select public.has_permission('sermons.manage')));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('announcements', 'announcements', false, 5242880, array['image/jpeg']);
create policy "Schedule viewers see announcement images" on storage.objects
    for select to authenticated
    using (bucket_id = 'announcements' and (select public.has_permission('sermons.view')));
create policy "Schedule managers add announcement images" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'announcements' and (select public.has_permission('sermons.manage')));
create policy "Schedule managers delete announcement images" on storage.objects
    for delete to authenticated
    using (bucket_id = 'announcements' and (select public.has_permission('sermons.manage')));
