-- Org chart settings (owner, 2026-12-26): only Head Unit, Core Team Leader, System admin and
-- Sub-admin change them. Core Team (deacon) still manages members, groups and the leader team,
-- which the chart is drawn from, but no longer sets:
--  - groups.overseer_id: who looks after a department or cell group;
--  - leader_assignments.chart_order: the order of the boxes.
-- Both sit in tables that groups.manage / members.manage write, so triggers guard the columns.
-- Requests without a signed-in user (server scripts, seeds) are not limited.

insert into public.permissions (code, description) values
    ('org_chart.manage', 'Change the org chart: who oversees each group, order of the boxes');
insert into public.position_permissions (position_code, permission_code) values
    ('pastoral_team', 'org_chart.manage'),
    ('core_team_leader', 'org_chart.manage');
insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('system_admin', 'org_chart.manage'),
    ('sub_admin', 'org_chart.manage');

create function public.guard_group_overseer() returns trigger
    language plpgsql security definer
    set search_path = ''
    as $$
begin
    if new.overseer_id is not distinct from (case when tg_op = 'UPDATE' then old.overseer_id end)
       or (select auth.uid()) is null
       or public.has_permission('org_chart.manage')
       -- The appointment has just been ended: ON DELETE SET NULL.
       or (new.overseer_id is null
           and not exists (select 1 from public.leader_assignments a where a.id = old.overseer_id)) then
        return new;
    end if;
    raise exception 'Only who manages the org chart sets who oversees a group'
        using errcode = '42501';
end;
$$;
revoke all on function public.guard_group_overseer() from public, anon, authenticated;

create trigger guard_group_overseer
    before insert or update of overseer_id on public.groups
    for each row execute function public.guard_group_overseer();

create function public.guard_chart_order() returns trigger
    language plpgsql security definer
    set search_path = ''
    as $$
begin
    if new.chart_order = (case when tg_op = 'UPDATE' then old.chart_order else 0 end)
       or (select auth.uid()) is null
       or public.has_permission('org_chart.manage') then
        return new;
    end if;
    raise exception 'Only who manages the org chart orders its boxes'
        using errcode = '42501';
end;
$$;
revoke all on function public.guard_chart_order() from public, anon, authenticated;

create trigger guard_chart_order
    before insert or update of chart_order on public.leader_assignments
    for each row execute function public.guard_chart_order();
