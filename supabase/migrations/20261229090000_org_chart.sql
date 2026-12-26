-- Org chart (owner, 2026-12-26), drawn from the leader team, departments and cell groups.
--  - A leader may be someone outside the member list: a typed name instead of a member.
--  - church_roles.chart_level says where a role sits on the chart.
--  - groups.overseer_id: the Core Team member looking after a department or cell group.
--  - leader_assignments.chart_order: the order of the boxes of a level.

alter table public.leader_assignments
    alter column person_id drop not null,
    add column person_other text check (char_length(btrim(person_other)) between 1 and 120),
    add column chart_order integer not null default 0,
    add constraint leader_assignments_one_person
        check (num_nonnulls(person_id, person_other) = 1);

alter table public.church_roles
    add column chart_level text check (chart_level in ('head_unit', 'core_leader', 'core_team'));
update public.church_roles set chart_level = case name_en
        when 'Head Unit' then 'head_unit'
        when 'Core Team Leader' then 'core_leader'
        when 'Core Team' then 'core_team'
    end
 where name_en in ('Head Unit', 'Core Team Leader', 'Core Team');

alter table public.groups
    add column overseer_id uuid references public.leader_assignments (id) on delete set null;
create index groups_overseer_idx on public.groups (overseer_id);

-- The names of the System admins, for their box on the chart. Accounts are readable by
-- user managers only, so this returns the names and nothing else.
create function public.org_chart_admins() returns setof text
language sql stable security definer set search_path = '' as $$
    select p.full_name
      from public.profiles p
      join public.user_responsibilities r on r.user_id = p.id
     where r.responsibility_code = 'system_admin'
       and (select public.has_permission('members.view'))
     order by p.full_name
$$;
revoke all on function public.org_chart_admins() from public, anon;
grant execute on function public.org_chart_admins() to authenticated;
