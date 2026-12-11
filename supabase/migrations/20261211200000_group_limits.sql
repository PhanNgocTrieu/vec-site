-- 004-members T037 (spec v1.6, plan D33): at most one small group and two ministries per
-- person at a time, and lead or deputy of at most one ministry. Checked in the database so
-- every path (group page, "My cell groups", direct API calls, the Excel import) follows it.
-- Rows that already break the rules are left alone; group_limit_violations() lists them.

-- Names of the person's current groups of one kind, other than the given group.
-- p_leads_only: only groups where they are lead or deputy.
create function public.current_groups_of_kind(
    p_person_id uuid,
    p_kind text,
    p_except_group_id uuid,
    p_leads_only boolean
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(
        jsonb_agg(jsonb_build_object('nameEn', g.name_en, 'nameVi', g.name_vi)
            order by g.name_en),
        '[]'::jsonb)
    from public.group_members m
    join public.groups g on g.id = m.group_id
    where m.person_id = p_person_id
      and m.ended_on is null
      and g.kind = p_kind
      and m.group_id <> p_except_group_id
      and (not p_leads_only or m.role in ('lead', 'deputy'));
$$;
comment on function public.current_groups_of_kind(uuid, text, uuid, boolean) is
    'Helper of guard_group_limits(); not callable by API users.';
revoke all on function public.current_groups_of_kind(uuid, text, uuid, boolean)
    from public, anon, authenticated;

-- Raises P0001 with one of three messages, and the groups in the way as JSON in the detail
-- ([{nameEn, nameVi}]), which the server actions turn into a message. security definer: it
-- locks and reads the person's groups whatever the caller may read.
create function public.check_group_limits(p_group_id uuid, p_person_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    group_kind text;
    others jsonb;
begin
    -- Only for someone who may change this group's members (a group manager, or its lead
    -- through change_group_role). Anyone else learns nothing here; RLS refuses them.
    if not (coalesce(p_group_id in (select public.managed_group_ids()), false)
            or public.my_group_role(p_group_id) is not distinct from 'lead') then
        return;
    end if;

    -- Two additions for the same person at once must not both pass the count.
    perform 1 from public.people where id = p_person_id for update;

    select g.kind into group_kind from public.groups g where g.id = p_group_id;

    if group_kind = 'small_group' then
        others := public.current_groups_of_kind(p_person_id, 'small_group', p_group_id, false);
        if jsonb_array_length(others) >= 1 then
            raise exception 'group_limit_small_group' using detail = others::text;
        end if;
    elsif group_kind = 'ministry' then
        others := public.current_groups_of_kind(p_person_id, 'ministry', p_group_id, false);
        if jsonb_array_length(others) >= 2 then
            raise exception 'group_limit_ministry' using detail = others::text;
        end if;
        if p_role in ('lead', 'deputy') then
            others := public.current_groups_of_kind(p_person_id, 'ministry', p_group_id, true);
            if jsonb_array_length(others) >= 1 then
                raise exception 'group_limit_ministry_lead' using detail = others::text;
            end if;
        end if;
    end if;
end;
$$;
comment on function public.check_group_limits(uuid, uuid, text) is
    'One small group, two ministries, one led ministry per person (004 v1.6, D33). Called '
    'by the guard_group_limits() trigger; does nothing for callers who cannot edit the group.';
revoke all on function public.check_group_limits(uuid, uuid, text) from public, anon;
grant execute on function public.check_group_limits(uuid, uuid, text) to authenticated;

-- Runs as the caller (no security definer) so current_user tells a direct API write
-- (authenticated) from one made through change_group_role (its owner).
create function public.guard_group_limits()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.ended_on is not null then
        return new;
    end if;
    -- A direct API write to a group the caller may not edit: leave it to RLS (42501), so
    -- the refusal does not name the person's other groups.
    if current_user = 'authenticated'
       and not coalesce(new.group_id in (select public.managed_group_ids()), false) then
        return new;
    end if;
    perform public.check_group_limits(new.group_id, new.person_id, new.role);
    return new;
end;
$$;

-- Named to run after guard_group_members (triggers fire in name order), so an archived
-- group still answers "archived" first.
create trigger limit_group_members
    before insert or update of group_id, person_id, role, ended_on on public.group_members
    for each row execute function public.guard_group_limits();

-- People whose current groups break the limits (rows from before v1.6), for the
-- Secretary to sort out by hand. groups.manage only.
create function public.group_limit_violations()
returns table (person_id uuid, full_name text, rule text, groups jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not (select public.has_permission('groups.manage')) then
        raise exception 'You cannot list these people' using errcode = '42501';
    end if;
    return query
    with current_rows as (
        select m.person_id, g.kind, m.role, g.name_en, g.name_vi
        from public.group_members m
        join public.groups g on g.id = m.group_id
        where m.ended_on is null
    ),
    broken as (
        select c.person_id, 'small_group'::text as rule
        from current_rows c where c.kind = 'small_group'
        group by c.person_id having count(*) > 1
        union all
        select c.person_id, 'ministry'
        from current_rows c where c.kind = 'ministry'
        group by c.person_id having count(*) > 2
        union all
        select c.person_id, 'ministry_lead'
        from current_rows c where c.kind = 'ministry' and c.role in ('lead', 'deputy')
        group by c.person_id having count(*) > 1
    )
    select b.person_id, p.full_name, b.rule,
        (select jsonb_agg(jsonb_build_object('nameEn', c.name_en, 'nameVi', c.name_vi)
                order by c.name_en)
         from current_rows c
         where c.person_id = b.person_id
           and c.kind = case b.rule when 'small_group' then 'small_group' else 'ministry' end
           and (b.rule <> 'ministry_lead' or c.role in ('lead', 'deputy')))
    from broken b
    join public.people p on p.id = b.person_id
    order by p.full_name, b.rule;
end;
$$;
comment on function public.group_limit_violations() is
    'People whose current groups break the one small group / two ministries / one led '
    'ministry rules (004 v1.6, D33), for groups.manage.';
revoke all on function public.group_limit_violations() from public, anon;
grant execute on function public.group_limit_violations() to authenticated;
