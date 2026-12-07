-- 004-members T007: search, name lookup, duplicate check and import.
-- See specs/004-members/plan.md D3, D5, D6, D12, section 3.3 and spike S2.

-- ---------------------------------------------------------------------------
-- Spike S2 (plan section 9): row by row, can_view_person() in the read policies made a
-- 2,000-person list take 0.3 s (members.view) to 0.8 s (Leader). Fallback chosen: the
-- policies test membership in the Leader's scope computed once per query
-- (led_person_ids(), a hashed subplan) instead of calling a function for every row.
-- can_view_person() stays for single-row checks (inserts, updates, lookups).
-- ---------------------------------------------------------------------------
create function public.led_person_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select m.person_id
    from public.group_members m
    where m.ended_on is null
      and m.group_id in (select public.led_group_ids())
      and (select public.has_permission('members.view_led'));
$$;
comment on function public.led_person_ids() is
    'People in the signed-in Leader''s scope: current members of the groups they lead.';
revoke all on function public.led_person_ids() from public, anon;
grant execute on function public.led_person_ids() to authenticated;

drop policy "See people in scope" on public.people;
create policy "See people in scope"
    on public.people for select to authenticated
    using (
        (select public.has_permission('members.view'))
        or id in (select public.led_person_ids())
    );

drop policy "See milestones of people in scope" on public.milestones;
create policy "See milestones of people in scope"
    on public.milestones for select to authenticated
    using (
        (select public.has_permission('members.view'))
        or person_id in (select public.led_person_ids())
    );

drop policy "See households of people in scope" on public.households;
create policy "See households of people in scope"
    on public.households for select to authenticated
    using (
        (select public.has_permission('members.view'))
        or id in (
            select p.household_id from public.people p
            where p.id in (select public.led_person_ids()))
    );

drop policy "Carers see notes of people in scope" on public.pastoral_notes;
create policy "Carers see notes of people in scope"
    on public.pastoral_notes for select to authenticated
    using (
        (select public.has_permission('pastoral_notes.access'))
        and (
            (select public.has_permission('members.view'))
            or person_id in (select public.led_person_ids())
        )
    );

-- Accent-free search terms from what the user typed: lower case, no marks, a leading +84 on
-- a phone number becomes 0, LIKE wildcards escaped. Empty input: no terms.
create function public.search_terms(query text)
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
    select coalesce(array_agg(
        replace(replace(replace(
            regexp_replace(term, '^\+84', '0'),
            '\', '\\'), '%', '\%'), '_', '\_')
        order by ord), '{}')
    from regexp_split_to_table(public.immutable_unaccent(coalesce(query, '')), '\s+')
        with ordinality as t (term, ord)
    where term <> '';
$$;
comment on function public.search_terms(text) is
    'Split a search box value into accent-free LIKE terms (wildcards escaped).';

-- ---------------------------------------------------------------------------
-- search_people (D6): one page of the people list. security invoker: RLS decides who is
-- in it (everyone for members.view, the Leader's groups for members.view_led, nobody else).
-- Every term must appear in the name, other name, email or phone digits. Without an
-- activity filter only active people are listed, unless include_inactive.
-- ---------------------------------------------------------------------------
create function public.search_people(
    query text default null,
    faith text default null,
    activity text default null,
    group_id uuid default null,
    gender text default null,
    unconfirmed boolean default false,
    baptized_from date default null,
    baptized_to date default null,
    joined_from date default null,
    joined_to date default null,
    include_inactive boolean default false,
    page int default 1,
    page_size int default 25
)
returns table (
    id uuid,
    full_name text,
    other_name text,
    gender text,
    birth_date date,
    phone text,
    email text,
    faith text,
    activity text,
    consent_on date,
    household_id uuid,
    household_name text,
    groups jsonb,
    total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
    with terms as (
        select coalesce(array_agg('%' || term || '%'), '{}') as patterns
        from unnest(public.search_terms(search_people.query)) as term
    ),
    size as (
        select least(greatest(coalesce(search_people.page_size, 25), 1), 100) as n
    ),
    matched as (
        select p.*, count(*) over () as total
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
          and (search_people.baptized_from is null and search_people.baptized_to is null
               or exists (
                select 1 from public.milestones ms
                where ms.person_id = p.id and ms.type_code = 'baptized'
                  and (search_people.baptized_from is null or ms.occurred_on >= search_people.baptized_from)
                  and (search_people.baptized_to is null or ms.occurred_on <= search_people.baptized_to)))
          and (search_people.joined_from is null and search_people.joined_to is null
               or exists (
                select 1 from public.milestones ms
                where ms.person_id = p.id and ms.type_code = 'joined'
                  and (search_people.joined_from is null or ms.occurred_on >= search_people.joined_from)
                  and (search_people.joined_to is null or ms.occurred_on <= search_people.joined_to)))
        order by public.immutable_unaccent(p.full_name), p.id
        limit (select n from size)
        offset (greatest(coalesce(search_people.page, 1), 1) - 1) * (select n from size)
    )
    select m.id, m.full_name, m.other_name, m.gender, m.birth_date, m.phone, m.email::text,
        m.faith, m.activity, m.consent_on, m.household_id, h.name,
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
    left join public.households h on h.id = m.household_id
    order by public.immutable_unaccent(m.full_name), m.id;
$$;
comment on function public.search_people is
    'One page of the people list the caller may see (RLS), with filters and accent-free search.';

-- ---------------------------------------------------------------------------
-- person_lookup (D3): name and household only, for the Treasurer (members.lookup) and
-- anyone who may see people. security definer so the Treasurer needs no SELECT on people;
-- a Leader still gets only the people in their scope.
-- ---------------------------------------------------------------------------
create function public.person_lookup(query text, max_results int default 10)
returns table (id uuid, full_name text, household_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
    terms text[] := public.search_terms(query);
    see_all boolean := (select public.has_permission('members.view'))
        or (select public.has_permission('members.lookup'));
begin
    if not see_all and not (select public.has_permission('members.view_led')) then
        raise exception 'You cannot look up people' using errcode = '42501';
    end if;
    if cardinality(terms) = 0 then
        return;
    end if;
    return query
        select p.id, p.full_name, h.name
        from public.people p
        left join public.households h on h.id = p.household_id
        where (select bool_and(p.search_text like '%' || term || '%') from unnest(terms) as term)
          and (see_all or public.can_view_person(p.id))
        order by p.activity <> 'active', public.immutable_unaccent(p.full_name), p.id
        limit least(greatest(coalesce(max_results, 10), 1), 50);
end;
$$;
comment on function public.person_lookup(text, int) is
    'Look up people by name: id, full name and household name only.';

-- ---------------------------------------------------------------------------
-- Possible duplicates (members.manage): same accent-free name, same phone (+84/0 alike) or
-- same email. possible_duplicates_many checks a batch (import preview, one call per file);
-- candidates: [{"full_name", "phone", "email"}], answered by position (0-based).
-- ---------------------------------------------------------------------------
create function public.possible_duplicates_many(candidates jsonb, exclude_id uuid default null)
returns table (candidate int, id uuid, full_name text, household_name text, matches text[])
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
    if not (select public.has_permission('members.manage')) then
        raise exception 'You cannot check for duplicates' using errcode = '42501';
    end if;
    if jsonb_typeof(candidates) is distinct from 'array' or jsonb_array_length(candidates) > 2000 then
        raise exception 'Give at most 2000 candidates as a JSON array' using errcode = '22023';
    end if;
    return query
        with c as (
            select (ord - 1)::int as candidate,
                nullif(regexp_replace(btrim(public.immutable_unaccent(x ->> 'full_name')), '\s+', ' ', 'g'), '') as name_key,
                public.normalize_phone(x ->> 'phone') as phone_key,
                nullif(lower(btrim(x ->> 'email')), '') as email_key
            from jsonb_array_elements(candidates) with ordinality as e (x, ord)
        ),
        hits as (
            select c.candidate, p.id, 'name' as match
            from c join public.people p
                on c.name_key is not null
               and regexp_replace(public.immutable_unaccent(p.full_name), '\s+', ' ', 'g') = c.name_key
            union all
            select c.candidate, p.id, 'phone'
            from c join public.people p
                on c.phone_key is not null and public.normalize_phone(p.phone) = c.phone_key
            union all
            select c.candidate, p.id, 'email'
            from c join public.people p
                on c.email_key is not null and lower(p.email::text) = c.email_key
        )
        select hits.candidate, p.id, p.full_name, h.name,
            array_agg(distinct hits.match order by hits.match)
        from hits
        join public.people p on p.id = hits.id
        left join public.households h on h.id = p.household_id
        where exclude_id is null or p.id <> exclude_id
        group by hits.candidate, p.id, p.full_name, h.name
        order by hits.candidate, p.full_name;
end;
$$;

create function public.possible_duplicates(
    full_name text,
    phone text default null,
    email text default null,
    exclude_id uuid default null
)
returns table (id uuid, full_name text, household_name text, matches text[])
language sql
stable
security invoker
set search_path = ''
as $$
    select d.id, d.full_name, d.household_name, d.matches
    from public.possible_duplicates_many(
        jsonb_build_array(jsonb_build_object(
            'full_name', possible_duplicates.full_name,
            'phone', possible_duplicates.phone,
            'email', possible_duplicates.email)),
        possible_duplicates.exclude_id) d;
$$;

-- ---------------------------------------------------------------------------
-- import_people (D12): add every row or none. security invoker: RLS (members.manage) and
-- the table checks apply to every row, and the audit log names the importer. Rows:
-- [{"full_name", "other_name", "gender", "birth_date", "phone", "email", "address",
--   "faith", "activity", "note", "consent_on"}]. An error names its row (1-based).
-- ---------------------------------------------------------------------------
create function public.import_people(rows jsonb)
returns int
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
    r record;
begin
    if not (select public.has_permission('members.import')) then
        raise exception 'You cannot import people' using errcode = '42501';
    end if;
    if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) = 0
       or jsonb_array_length(rows) > 2000 then
        raise exception 'Give 1 to 2000 rows as a JSON array' using errcode = '22023';
    end if;
    for r in
        select ord, x from jsonb_array_elements(rows) with ordinality as e (x, ord)
    loop
        begin
            insert into public.people (
                full_name, other_name, gender, birth_date, phone, email, address,
                faith, activity, note, consent_on)
            values (
                btrim(r.x ->> 'full_name'),
                nullif(btrim(r.x ->> 'other_name'), ''),
                nullif(r.x ->> 'gender', ''),
                (nullif(r.x ->> 'birth_date', ''))::date,
                nullif(btrim(r.x ->> 'phone'), ''),
                nullif(btrim(r.x ->> 'email'), ''),
                nullif(btrim(r.x ->> 'address'), ''),
                r.x ->> 'faith',
                coalesce(nullif(r.x ->> 'activity', ''), 'active'),
                nullif(btrim(r.x ->> 'note'), ''),
                (nullif(r.x ->> 'consent_on', ''))::date);
        exception when others then
            raise exception 'Row %: %', r.ord, sqlerrm using errcode = sqlstate;
        end;
    end loop;
    return jsonb_array_length(rows);
end;
$$;
comment on function public.import_people(jsonb) is
    'Add people from an import (members.import): all rows or none; errors name the row.';

revoke all on function public.search_people from public, anon;
revoke all on function public.person_lookup(text, int) from public, anon;
revoke all on function public.possible_duplicates_many(jsonb, uuid) from public, anon;
revoke all on function public.possible_duplicates(text, text, text, uuid) from public, anon;
revoke all on function public.import_people(jsonb) from public, anon;
grant execute on function public.search_people to authenticated;
grant execute on function public.person_lookup(text, int) to authenticated;
grant execute on function public.possible_duplicates_many(jsonb, uuid) to authenticated;
grant execute on function public.possible_duplicates(text, text, text, uuid) to authenticated;
grant execute on function public.import_people(jsonb) to authenticated;
