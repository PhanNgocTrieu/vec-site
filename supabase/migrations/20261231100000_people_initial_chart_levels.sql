-- Owner, 2026-12-26.
-- 1. The member list has an A-Z bar: search_people() takes the first letter of the given name
--    (the last word of a Vietnamese full name, without accents: Đ counts as D) and returns
--    the letters that have someone under the other filters.
-- 2. People are added to a department or cell group from the org chart editor: chart_level
--    marks the role such an appointment gets, as it does for the levels above.

-- 1. Search --------------------------------------------------------------------------------

create function public.name_initial(p_full_name text) returns text
    language sql immutable
    set search_path = ''
    as $$
    select upper(left(regexp_replace(public.immutable_unaccent(btrim(p_full_name)), '^.*\s', ''), 1));
$$;
revoke all on function public.name_initial(text) from public, anon;
grant execute on function public.name_initial(text) to authenticated, service_role;

drop function public.search_people(text, text, text, uuid, text, boolean, boolean, integer, integer);
create function public.search_people(
    query text default null, faith text default null, activity text default null,
    group_id uuid default null, gender text default null, unconfirmed boolean default false,
    include_inactive boolean default false, page integer default 1, page_size integer default 25,
    initial text default null
) returns table (
    id uuid, full_name text, other_name text, gender text, birth_date date, phone text,
    email text, faith text, activity text, consent_on date, faithful boolean, groups jsonb,
    total_count bigint, initials text[]
)
    language sql stable
    set search_path = ''
    as $$
    with terms as (
        select coalesce(array_agg('%' || term || '%'), '{}') as patterns
        from unnest(public.search_terms(search_people.query)) as term
    ),
    size as (
        select least(greatest(coalesce(search_people.page_size, 25), 1), 100) as n
    ),
    filtered as (
        select p.*, public.name_initial(p.full_name) as letter
        from public.people p, terms
        where p.search_text like all (terms.patterns)
          and (search_people.faith is null or p.faith = search_people.faith)
          and (case
                 when search_people.activity is not null then p.activity = search_people.activity
                 when search_people.include_inactive then true
                 else p.activity = 'active'
               end)
          and (search_people.gender is null or p.gender = search_people.gender)
          and (not coalesce(search_people.unconfirmed, false) or p.consent_on is null)
          and (search_people.group_id is null or exists (
                select 1 from public.group_members m
                where m.person_id = p.id and m.group_id = search_people.group_id
                  and m.ended_on is null))
    ),
    matched as (
        select f.*, count(*) over () as total
        from filtered f
        where search_people.initial is null or f.letter = upper(search_people.initial)
        order by public.immutable_unaccent(f.full_name), f.id
        limit (select n from size)
        offset (greatest(coalesce(search_people.page, 1), 1) - 1) * (select n from size)
    )
    select m.id, m.full_name, m.other_name, m.gender, m.birth_date, m.phone, m.email::text,
        m.faith, m.activity, m.consent_on, m.faithful,
        coalesce((
            select jsonb_agg(jsonb_build_object(
                    'id', g.id, 'name_en', g.name_en, 'name_vi', g.name_vi, 'role', gm.role)
                order by g.kind, g.name_en)
            from public.group_members gm
            join public.groups g on g.id = gm.group_id
            where gm.person_id = m.id and gm.ended_on is null
        ), '[]'::jsonb),
        m.total,
        (select array_agg(distinct f.letter order by f.letter) from filtered f)
    from matched m
    order by public.immutable_unaccent(m.full_name), m.id;
$$;
revoke all on function public.search_people(text, text, text, uuid, text, boolean, boolean, integer, integer, text)
    from public, anon;
grant execute on function public.search_people(text, text, text, uuid, text, boolean, boolean, integer, integer, text)
    to authenticated, service_role;

-- 2. Roles of the chart ----------------------------------------------------------------------

alter table public.church_roles drop constraint church_roles_chart_level_check;
alter table public.church_roles add constraint church_roles_chart_level_check
    check (chart_level in ('head_unit', 'core_leader', 'core_team', 'department', 'cell_group'));
update public.church_roles set chart_level = case name_en
        when 'Department staff' then 'department'
        when 'Cell group staff' then 'cell_group'
    end
 where name_en in ('Department staff', 'Cell group staff') and chart_level is null;
insert into public.church_roles (name_en, name_vi, sort_order, chart_level)
select v.name_en, v.name_vi, v.sort_order, v.chart_level
from (values
    ('Department staff', 'Nhân sự ban ngành', 40, 'department'),
    ('Cell group staff', 'Nhân sự nhóm nhỏ', 50, 'cell_group')
) as v (name_en, name_vi, sort_order, chart_level)
where not exists (select 1 from public.church_roles r where r.chart_level = v.chart_level);
