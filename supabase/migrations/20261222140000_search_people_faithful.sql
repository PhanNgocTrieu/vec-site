-- The church member list shows whether a person is faithful (owner, 2026-12-22): search_people()
-- also returns people.faithful. Same filters, order and paging; it stays security invoker, so the
-- RLS of public.people still decides who reads what (members.view). The return type changes, so
-- the function is dropped and created again in this one transaction. Old code reads columns by
-- name and ignores the new one.

drop function "public"."search_people"("query" "text", "faith" "text", "activity" "text", "group_id" "uuid", "gender" "text", "unconfirmed" boolean, "include_inactive" boolean, "page" integer, "page_size" integer);

CREATE FUNCTION "public"."search_people"("query" "text" DEFAULT NULL::"text", "faith" "text" DEFAULT NULL::"text", "activity" "text" DEFAULT NULL::"text", "group_id" "uuid" DEFAULT NULL::"uuid", "gender" "text" DEFAULT NULL::"text", "unconfirmed" boolean DEFAULT false, "include_inactive" boolean DEFAULT false, "page" integer DEFAULT 1, "page_size" integer DEFAULT 25) RETURNS TABLE("id" "uuid", "full_name" "text", "other_name" "text", "gender" "text", "birth_date" "date", "phone" "text", "email" "text", "faith" "text", "activity" "text", "consent_on" "date", "faithful" boolean, "groups" "jsonb", "total_count" bigint)
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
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
        order by public.immutable_unaccent(p.full_name), p.id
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
        m.total
    from matched m
    order by public.immutable_unaccent(m.full_name), m.id;
$$;

revoke all on function "public"."search_people"("query" "text", "faith" "text", "activity" "text", "group_id" "uuid", "gender" "text", "unconfirmed" boolean, "include_inactive" boolean, "page" integer, "page_size" integer) from public, anon;
grant execute on function "public"."search_people"("query" "text", "faith" "text", "activity" "text", "group_id" "uuid", "gender" "text", "unconfirmed" boolean, "include_inactive" boolean, "page" integer, "page_size" integer) to authenticated, service_role;
