-- Milestones of a member (owner, 2026-12-21): a list per person of the moments in their life
-- with the church ("Joined the church", "Baptism"...). The text is typed freely, never chosen
-- from options; the date is optional. Added, changed and deleted by whoever manages members
-- (members.manage); everyone who can read members reads them. Audited like the person.

create table public.person_milestones (
    id uuid primary key default gen_random_uuid(),
    person_id uuid not null references public.people (id) on delete cascade,
    content text not null check (char_length(btrim(content)) between 1 and 300),
    happened_on date check (happened_on > date '1900-01-01'),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.person_milestones is
    'Free-text milestones of a person (joined the church, baptism...), newest first.';
create index person_milestones_person_idx on public.person_milestones (person_id, happened_on desc);

create trigger set_updated_at before update on public.person_milestones
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.person_milestones
    for each row execute function audit.log_change();

alter table public.person_milestones enable row level security;
revoke all on public.person_milestones from public, anon, authenticated;
grant all on public.person_milestones to service_role;
grant select, insert, update, delete on public.person_milestones to authenticated;

create policy "Member viewers read milestones" on public.person_milestones for select
    to authenticated using ((select public.has_permission('members.view')));
create policy "Member managers add milestones" on public.person_milestones for insert
    to authenticated with check ((select public.has_permission('members.manage')));
create policy "Member managers edit milestones" on public.person_milestones for update
    to authenticated using ((select public.has_permission('members.manage')))
    with check ((select public.has_permission('members.manage')));
create policy "Member managers delete milestones" on public.person_milestones for delete
    to authenticated using ((select public.has_permission('members.manage')));

-- Who may read the audit rows of this table: the same as for people.
insert into audit.table_permissions (table_name, permission_code)
    values ('public.person_milestones', 'members.view');
