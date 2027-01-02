-- Member list (owner, 2027-01-02; spec decision 85): sorted by any column, people without a
-- value last; the version comes along so the list can edit a person. The A-Z bar is gone, and
-- with it the letter. Still through the RLS of people (security invoker).
drop function public.search_people(text, text, text, uuid, text, boolean, boolean, int, int, text);
drop function public.name_initial(text);

create function public.search_people(
    query text default null, faith text default null, activity text default null,
    group_id uuid default null, gender text default null, unconfirmed boolean default false,
    include_inactive boolean default false, page int default 1, page_size int default 25,
    sort text default 'name', descending boolean default false)
returns table (id uuid, full_name text, other_name text, gender text, birth_date date,
    phone text, email text, faith text, activity text, consent_on date, faithful boolean,
    version int, groups jsonb, total_count bigint)
language sql stable set search_path = '' as $$
    with terms as (
        select coalesce(array_agg('%' || term || '%'), '{}') as patterns
        from unnest(public.search_terms(search_people.query)) as term
    ),
    size as (
        select least(greatest(coalesce(search_people.page_size, 25), 1), 100) as n
    ),
    filtered as (
        select p.*, public.immutable_unaccent(p.full_name) as plain_name,
            case search_people.sort
                when 'phone' then p.phone
                when 'email' then lower(p.email::text)
                when 'faithful' then case when p.faithful then '1' when not p.faithful then '2' end
                when 'consent' then case when p.consent_on is null then '2' else '1' end
                when 'groups' then (
                    select min(public.immutable_unaccent(coalesce(g.name_en, g.name_vi)))
                      from public.group_members m join public.groups g on g.id = m.group_id
                     where m.person_id = p.id and m.ended_on is null)
                else public.immutable_unaccent(p.full_name)
            end as sort_key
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
        select f.*, count(*) over () as total,
            row_number() over (order by f.sort_key is null,
                case when not search_people.descending then f.sort_key end,
                case when search_people.descending then f.sort_key end desc,
                f.plain_name, f.id) as place
        from filtered f
        order by place
        limit (select n from size)
        offset (greatest(coalesce(search_people.page, 1), 1) - 1) * (select n from size)
    )
    select m.id, m.full_name, m.other_name, m.gender, m.birth_date, m.phone, m.email::text,
        m.faith, m.activity, m.consent_on, m.faithful, m.version,
        coalesce((
            select jsonb_agg(jsonb_build_object(
                    'id', g.id, 'name_en', g.name_en, 'name_vi', g.name_vi, 'role', gm.role)
                order by g.kind, g.name_en)
            from public.group_members gm
            join public.groups g on g.id = gm.group_id
            where gm.person_id = m.id and gm.ended_on is null
        ), '[]'::jsonb),
        m.total
    from matched m
    order by m.place;
$$;
revoke all on function public.search_people(text, text, text, uuid, text, boolean, boolean, int, int, text, boolean)
    from public, anon;
grant execute on function public.search_people(text, text, text, uuid, text, boolean, boolean, int, int, text, boolean)
    to authenticated, service_role;
