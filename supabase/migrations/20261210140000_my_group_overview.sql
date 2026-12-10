-- 004-members T031 (spec v1.5 US10, plan D30): "My cell groups" and "My departments". One
-- list per signed-in user: the groups they serve in as lead or deputy (PIC) and the groups
-- reporting to them (Care: Core Team, Core Team Leader). Not archived; a group that is both
-- shows once, as PIC. security definer: reporting lines and other groups' member counts are
-- not readable for everyone, but a user only ever gets their own groups.
create function public.my_group_overview()
returns table (
    group_id uuid,
    kind text,
    name_en text,
    name_vi text,
    relation text,
    member_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
    with me as (select public.my_person_id() as person_id),
    mine as (
        select g.id, m.role as relation
        from public.group_members m
        join public.groups g on g.id = m.group_id
        where m.person_id = (select person_id from me)
          and m.role in ('lead', 'deputy')
          and m.ended_on is null
          and g.archived_at is null
        union all
        select g.id, 'care'
        from public.groups g
        where g.reports_to_person_id = (select person_id from me)
          and g.archived_at is null
    ),
    chosen as (
        -- PIC wins over Care; lead wins over deputy.
        select distinct on (id) id, relation
        from mine
        order by id, case relation when 'lead' then 0 when 'deputy' then 1 else 2 end
    )
    select g.id, g.kind, g.name_en, g.name_vi, c.relation,
           (select count(*)::int from public.group_members gm
            where gm.group_id = g.id and gm.ended_on is null)
    from chosen c
    join public.groups g on g.id = c.id
    where (select person_id from me) is not null;
$$;
comment on function public.my_group_overview() is
    'Groups of the signed-in user: lead or deputy (PIC) or reporting to them (care), with '
    'current member counts (plan D30).';
revoke all on function public.my_group_overview() from public, anon;
grant execute on function public.my_group_overview() to authenticated;
