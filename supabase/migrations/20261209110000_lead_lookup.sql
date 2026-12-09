-- 004-members T026 (spec 004 v1.3, plan D24): group leads and deputies look up names
-- across the church and view every group read-only.
--   * Position leader gains members.lookup (person_lookup(): name and household only,
--     like the Treasurer) and groups.view (RLS on groups and group_members already
--     follows groups.view).
--   * group_roster(): who is in a group and in which role, with names, for anyone who
--     may see groups. RLS on people still limits group leads to the people of their own
--     groups (contact details, profiles); this function gives names only.

insert into public.position_permissions (position_code, permission_code) values
    ('leader', 'members.lookup'),
    ('leader', 'groups.view');

create function public.group_roster(p_group_id uuid default null)
returns table (
    group_id uuid,
    person_id uuid,
    full_name text,
    role text,
    started_on date,
    ended_on date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
    if not ((select public.has_permission('groups.view'))
            or (select public.has_permission('groups.manage'))) then
        raise exception 'You cannot see groups' using errcode = '42501';
    end if;
    return query
        select m.group_id, m.person_id, p.full_name, m.role, m.started_on, m.ended_on
        from public.group_members m
        join public.people p on p.id = m.person_id
        where p_group_id is null or m.group_id = p_group_id;
end;
$$;
comment on function public.group_roster(uuid) is
    'Members of one group (or every group when null): names, roles and dates only, no '
    'contact details. For groups.view or groups.manage.';

revoke all on function public.group_roster(uuid) from public, anon;
grant execute on function public.group_roster(uuid) to authenticated;
