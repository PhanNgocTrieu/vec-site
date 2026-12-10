-- 004-members T035 (spec v1.5 US4, plan D32): milestones are marked by the Head Unit, the
-- Core Team Leader and Core Team, without approval (the audit trigger stays). Milestone
-- types are shared configuration for System admin only. Every user sees their own
-- milestones in "My milestones".

insert into public.permissions (code, description) values
    ('milestones.manage', 'Add, edit and remove people''s milestones');

insert into public.position_permissions (position_code, permission_code) values
    ('pastoral_team', 'milestones.manage'),
    ('core_team_leader', 'milestones.manage'),
    ('deacon', 'milestones.manage');

delete from public.responsibility_permissions
where responsibility_code = 'secretary' and permission_code = 'milestone_types.manage';

update public.permissions
set description = 'Add and edit people and households'
where code = 'members.manage';

-- Writes need the new permission and a person the user can see (the read policy's scope).
drop policy "Member managers add milestones" on public.milestones;
create policy "Milestone markers add milestones"
    on public.milestones for insert to authenticated
    with check (
        (select public.has_permission('milestones.manage'))
        and (select public.has_permission('members.view'))
    );
drop policy "Member managers edit milestones" on public.milestones;
create policy "Milestone markers edit milestones"
    on public.milestones for update to authenticated
    using (
        (select public.has_permission('milestones.manage'))
        and (select public.has_permission('members.view'))
    )
    with check (
        (select public.has_permission('milestones.manage'))
        and (select public.has_permission('members.view'))
    );
drop policy "Member managers remove milestones" on public.milestones;
create policy "Milestone markers remove milestones"
    on public.milestones for delete to authenticated
    using (
        (select public.has_permission('milestones.manage'))
        and (select public.has_permission('members.view'))
    );

-- "My milestones" (spec US4, US14): read only, the signed-in user's own record. security
-- definer: a user without members.view cannot read milestones through RLS.
create function public.my_milestones()
returns table (
    id uuid,
    type_code text,
    name_en text,
    name_vi text,
    occurred_on date,
    "precision" text,
    note text
)
language sql
stable
security definer
set search_path = ''
as $$
    select m.id, m.type_code, t.name_en, t.name_vi, m.occurred_on, m.precision, m.note
    from public.milestones m
    join public.milestone_types t on t.code = m.type_code
    where m.person_id = public.my_person_id()
    order by m.occurred_on, t.sort_order;
$$;
comment on function public.my_milestones() is
    'Milestones of the signed-in user''s own person record, oldest first (plan D32).';
revoke all on function public.my_milestones() from public, anon;
grant execute on function public.my_milestones() to authenticated;
