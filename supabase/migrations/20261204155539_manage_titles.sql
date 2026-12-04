-- 001-foundation T024: helpers for the title management page.
-- See specs/001-foundation/plan.md section 4.2 ("Quản lý chức danh").

-- How many people hold each title. People with titles.manage but without users.manage cannot
-- read other people's user_titles rows (RLS), but they need the count to know whether a
-- title can be deleted. Only counts are returned, never who holds a title.
create function public.title_holder_counts()
returns table (title_id uuid, holders bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not public.has_permission('titles.manage') then
        raise exception 'You cannot manage titles' using errcode = '42501';
    end if;
    return query
        select t.id, count(ut.user_id)
        from public.titles t
        left join public.user_titles ut on ut.title_id = t.id
        group by t.id;
end;
$$;

revoke all on function public.title_holder_counts() from public, anon;
grant execute on function public.title_holder_counts() to authenticated;

-- Moves a title one place up (direction -1) or down (+1) in the display order, in one
-- transaction. The order is renumbered 10, 20, 30, ...; only rows whose number changes are
-- updated, so the audit log shows just the swap. security invoker: RLS (titles.manage) applies.
-- The rows are locked first, so two moves at the same moment run one after the other instead
-- of overwriting each other's numbering.
create function public.move_title(target_title_id uuid, direction int)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    ids uuid[];
    pos int;
    other int;
begin
    if direction not in (-1, 1) then
        raise exception 'Direction must be -1 or 1' using errcode = '22023';
    end if;
    perform 1 from public.titles for update;
    select array_agg(t.id order by t.sort_order, t.name_en, t.id) into ids from public.titles t;
    pos := array_position(ids, target_title_id);
    if pos is null then
        raise exception 'Title not found' using errcode = 'P0002';
    end if;
    other := pos + direction;
    if other < 1 or other > array_length(ids, 1) then
        return; -- already first or last
    end if;
    ids[pos] := ids[other];
    ids[other] := target_title_id;

    update public.titles t
    set sort_order = n.rank * 10
    from unnest(ids) with ordinality as n (id, rank)
    where t.id = n.id and t.sort_order <> n.rank * 10;
    if not found then
        raise exception 'Not allowed' using errcode = '42501';
    end if;
end;
$$;

revoke all on function public.move_title(uuid, int) from public, anon;
grant execute on function public.move_title(uuid, int) to authenticated;
