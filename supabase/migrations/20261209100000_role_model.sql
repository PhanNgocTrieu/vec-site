-- 004-members T019 (spec 001 v0.4, spec 004 v1.2, plan section 11): the new role model.
--   * Position codes stay; only their names change (plan D15):
--       pastoral_team    = Head Unit
--       core_team_leader = Core Team Leader (new)
--       deacon           = Deacon / Core Team
--       leader           = group Lead / Deputy
--       staff            = Personnel
--   * New permissions and the matrix of plan 11.2. Only the System admin responsibility
--     manages users now; the Head Unit no longer does.
--   * managed_group_ids(): which groups the signed-in user may edit (plan D17).
--     my_group_role(): lead or deputy of a group (plan D19).
--   * change_group_role(): group managers change anything in the groups they manage; a
--     group lead adds and removes plain members of their own group only.
--   * Milestone types are configuration: milestone_types.manage (plan D23).

-- ---------------------------------------------------------------------------
-- Positions (plan D15)
-- ---------------------------------------------------------------------------
update public.positions set name_en = 'Head Unit', name_vi = 'Head Unit'
where code = 'pastoral_team';
update public.positions set name_en = 'Deacon / Core Team', name_vi = 'Chấp sự / Core Team'
where code = 'deacon';
update public.positions set name_en = 'Group lead / deputy', name_vi = 'Trưởng/Phó nhóm'
where code = 'leader';
update public.positions set name_en = 'Personnel', name_vi = 'Nhân sự'
where code = 'staff';
insert into public.positions (code, name_en, name_vi, sort_order) values
    ('core_team_leader', 'Core Team Leader', 'Core Team Leader', 15);

-- ---------------------------------------------------------------------------
-- Permissions (plan 11.2)
-- ---------------------------------------------------------------------------
insert into public.permissions (code, description) values
    ('groups.manage_reporting', 'Edit the ministries that report to you in the org chart (not small groups)'),
    ('my_groups.access', 'Open My groups: the groups you lead or are deputy of'),
    ('member_changes.review', 'Approve or reject requested changes to people''s records'),
    ('groups.comment_all', 'Read and write comments on every group'),
    ('milestone_types.manage', 'Add and edit milestone types (shared configuration)');

-- The Head Unit no longer manages users (spec 001 v0.4). The System admin responsibility
-- does; a change that would leave no active user manager is still refused (VEC01), but
-- removing a position's permission is not such a change: check the data before running.
delete from public.position_permissions
where position_code = 'pastoral_team' and permission_code = 'users.manage';
-- Group leads and deputies work in My groups only (plan D18).
delete from public.position_permissions
where position_code = 'leader' and permission_code = 'org_chart.view';

insert into public.position_permissions (position_code, permission_code) values
    -- Head Unit: edits records, groups and the org chart; reviews record changes.
    ('pastoral_team', 'members.manage'),
    ('pastoral_team', 'groups.manage'),
    ('pastoral_team', 'org_chart.manage'),
    ('pastoral_team', 'member_changes.review'),
    ('pastoral_team', 'groups.comment_all'),
    -- Core Team Leader: as the Head Unit for members, groups and the org chart.
    ('core_team_leader', 'admin.access'),
    ('core_team_leader', 'audit.view'),
    ('core_team_leader', 'members.view'),
    ('core_team_leader', 'groups.view'),
    ('core_team_leader', 'org_chart.view'),
    ('core_team_leader', 'pastoral_notes.access'),
    ('core_team_leader', 'members.manage'),
    ('core_team_leader', 'groups.manage'),
    ('core_team_leader', 'org_chart.manage'),
    ('core_team_leader', 'member_changes.review'),
    ('core_team_leader', 'groups.comment_all'),
    -- Core Team: edits the ministries that report to them.
    ('deacon', 'groups.manage_reporting'),
    -- Group leads and deputies.
    ('leader', 'my_groups.access');

insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('system_admin', 'member_changes.review'),
    ('system_admin', 'milestone_types.manage'),
    ('secretary', 'milestone_types.manage');

-- ---------------------------------------------------------------------------
-- Group scope (plan D17, D19). security definer, like led_group_ids(): policies call them
-- without going through each other's RLS. They only answer about the signed-in user.
-- ---------------------------------------------------------------------------
create function public.managed_group_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select g.id from public.groups g
    where (select public.has_permission('groups.manage'))
    union
    select g.id from public.groups g
    where (select public.has_permission('groups.manage_reporting'))
      and g.kind = 'ministry'
      and g.reports_to_person_id = (select public.my_person_id());
$$;
comment on function public.managed_group_ids() is
    'Groups the signed-in user may edit: every group with groups.manage; with '
    'groups.manage_reporting, the ministries that report to their person record.';

create function public.my_group_role(p_group_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select m.role
    from public.group_members m
    join public.groups g on g.id = m.group_id
    where m.group_id = p_group_id
      and m.person_id = (select public.my_person_id())
      and m.role in ('lead', 'deputy')
      and m.ended_on is null
      and g.archived_at is null;
$$;
comment on function public.my_group_role(uuid) is
    'lead or deputy when the signed-in user''s person record currently holds that role in '
    'the (not archived) group; otherwise null.';

-- Who changes what in a group's members, checked in one place. Group managers
-- (managed_group_ids) change any role. A group lead with my_groups.access adds and
-- removes plain members of their own group, and cannot touch leads or deputies.
-- security definer so leads need no write access to group_members (they cannot edit rows
-- directly); auth.uid() is unchanged, so the audit log still names the caller.
create or replace function public.change_group_role(
    p_group_id uuid,
    p_person_id uuid,
    p_role text,
    p_on date default current_date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    current_role_now text;
    manages boolean;
begin
    manages := coalesce(p_group_id in (select public.managed_group_ids()), false);

    select m.role into current_role_now
    from public.group_members m
    where m.group_id = p_group_id and m.person_id = p_person_id and m.ended_on is null;

    if not manages and not (
        (select public.has_permission('my_groups.access'))
        -- is not distinct from: null (no role in this group) must count as false.
        and public.my_group_role(p_group_id) is not distinct from 'lead'
        and coalesce(current_role_now, 'member') = 'member'
        and coalesce(p_role, 'member') = 'member'
    ) then
        raise exception 'You cannot change the members of this group' using errcode = '42501';
    end if;

    if current_role_now is not distinct from p_role then
        return;
    end if;
    if current_role_now is not null then
        if exists (
            select 1 from public.group_members m
            where m.group_id = p_group_id and m.person_id = p_person_id
              and m.ended_on is null and m.started_on > p_on
        ) then
            raise exception 'The change date is before the current role started'
                using errcode = '22007';
        end if;
        update public.group_members
        set ended_on = p_on
        where group_id = p_group_id and person_id = p_person_id and ended_on is null;
    end if;
    if p_role is not null then
        insert into public.group_members (group_id, person_id, role, started_on)
        values (p_group_id, p_person_id, p_role, p_on);
    end if;
end;
$$;
comment on function public.change_group_role(uuid, uuid, text, date) is
    'Set a person''s role in a group from a date (null: leave). Keeps the history. Group '
    'managers: any role; a group lead: add or remove plain members of their group.';

-- ---------------------------------------------------------------------------
-- RLS of groups and group members (plan D17): writes follow managed_group_ids(). Adding a
-- group still needs groups.manage. Reading is unchanged.
-- ---------------------------------------------------------------------------
drop policy "Group managers edit groups" on public.groups;
create policy "Group managers edit groups"
    on public.groups for update to authenticated
    using (id in (select public.managed_group_ids()))
    with check (id in (select public.managed_group_ids()));

drop policy "Group managers add group members" on public.group_members;
create policy "Group managers add group members"
    on public.group_members for insert to authenticated
    with check (group_id in (select public.managed_group_ids()));
drop policy "Group managers edit group members" on public.group_members;
create policy "Group managers edit group members"
    on public.group_members for update to authenticated
    using (group_id in (select public.managed_group_ids()))
    with check (group_id in (select public.managed_group_ids()));

-- A Core Team member edits the ministries reporting to them, but may not change what makes
-- it theirs: its kind or who it reports to (that is org chart work, plan D17). Checked for
-- signed-in API callers (role authenticated); migrations, seed and the service role are not.
create function public.guard_group_scope()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if current_user = 'authenticated'
       and (new.kind is distinct from old.kind
            or new.reports_to_person_id is distinct from old.reports_to_person_id)
       and not (select public.has_permission('groups.manage')) then
        raise exception 'Only group managers change a group''s kind or reporting line'
            using errcode = '42501';
    end if;
    return new;
end;
$$;
create trigger guard_group_scope before update on public.groups
    for each row execute function public.guard_group_scope();

-- ---------------------------------------------------------------------------
-- Milestone types are shared configuration (plan D23).
-- ---------------------------------------------------------------------------
drop policy "Member managers add milestone types" on public.milestone_types;
create policy "Configuration managers add milestone types"
    on public.milestone_types for insert to authenticated
    with check ((select public.has_permission('milestone_types.manage')));
drop policy "Member managers edit milestone types" on public.milestone_types;
create policy "Configuration managers edit milestone types"
    on public.milestone_types for update to authenticated
    using ((select public.has_permission('milestone_types.manage')))
    with check ((select public.has_permission('milestone_types.manage')));

revoke all on function public.managed_group_ids() from public, anon;
revoke all on function public.my_group_role(uuid) from public, anon;
revoke all on function public.change_group_role(uuid, uuid, text, date) from public, anon;
grant execute on function public.managed_group_ids() to authenticated;
grant execute on function public.my_group_role(uuid) to authenticated;
grant execute on function public.change_group_role(uuid, uuid, text, date) to authenticated;
