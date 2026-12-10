-- 006-finance T009 (spec US2; plan D7, D8): save an offering count and its lines in one
-- transaction, so a count is never left without its amounts.
--
-- security invoker: the counter's own RLS applies (counters add counts and correct only
-- their own open ones), and the triggers of T003 still guard statuses and archived funds.
-- p_lines: [{"fund_id": uuid, "amount": bigint, "from_fund_id": uuid|null}]. A line with
-- from_fund_id changes the saved line of that fund (fund and amount); without, it is new.
-- Saved lines are never removed (plan D4), so each must appear once.
create function public.save_offering_count(
    p_id uuid,
    p_service_date date,
    p_service_name text,
    p_note text,
    p_lines jsonb,
    p_version int default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_count uuid := p_id;
    current_version int;
    line record;
begin
    if not (select public.has_permission('offering_counts.enter')) then
        raise exception 'You cannot enter offering counts' using errcode = '42501';
    end if;
    if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
        raise exception 'A count needs at least one amount' using errcode = '22023';
    end if;

    if v_count is null then
        insert into public.offering_counts (service_date, service_name, note)
        values (p_service_date, btrim(p_service_name), nullif(btrim(p_note), ''))
        returning id into v_count;
    else
        -- No FOR UPDATE: under RLS it would need the update policy, and the UPDATE below
        -- locks the row anyway.
        select c.version into current_version
        from public.offering_counts c where c.id = v_count;
        if not found then
            raise exception 'Count not found' using errcode = 'P0002';
        end if;
        if current_version <> p_version then
            raise exception 'The count changed: reload it' using errcode = '40001';
        end if;
        update public.offering_counts
        set service_date = p_service_date, service_name = btrim(p_service_name),
            note = nullif(btrim(p_note), '')
        where id = v_count;
        if not found then
            raise exception 'Only the person who made an open count corrects it'
                using errcode = '42501';
        end if;
        if exists (
            select 1 from public.offering_count_lines l
            where l.count_id = v_count
              and l.fund_id not in (
                  select (x ->> 'from_fund_id')::uuid from jsonb_array_elements(p_lines) x
                  where x ->> 'from_fund_id' is not null)
        ) then
            raise exception 'A saved line cannot be removed' using errcode = '22023';
        end if;
    end if;

    -- Moves first, so a fund freed by one line can be taken by another.
    for line in
        select (x ->> 'fund_id')::uuid as fund_id, (x ->> 'amount')::bigint as amount,
               (x ->> 'from_fund_id')::uuid as from_fund_id
        from jsonb_array_elements(p_lines) x
        order by (x ->> 'from_fund_id') is null
    loop
        if line.from_fund_id is not null then
            update public.offering_count_lines l
            set fund_id = line.fund_id, amount = line.amount
            where l.count_id = v_count and l.fund_id = line.from_fund_id;
            if not found then
                raise exception 'Line not found' using errcode = 'P0002';
            end if;
        else
            insert into public.offering_count_lines (count_id, fund_id, amount)
            values (v_count, line.fund_id, line.amount);
        end if;
    end loop;
    return v_count;
end;
$$;
comment on function public.save_offering_count(uuid, date, text, text, jsonb, int) is
    'Add or correct an offering count with its lines, in one transaction (006 US2).';
revoke all on function public.save_offering_count(uuid, date, text, text, jsonb, int) from public, anon;
grant execute on function public.save_offering_count(uuid, date, text, text, jsonb, int) to authenticated;
