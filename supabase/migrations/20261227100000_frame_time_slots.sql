-- One time slot of a program frame may hold several programs (owner, 2026-12-25). A row with
-- same_slot shares the time of the row above it; the first row of a slot holds the time.
-- All functions are security invoker: RLS applies.

alter table public.plan_program_items
    add column same_slot boolean not null default false,
    add constraint plan_program_items_slot_time
        check (not same_slot or (start_time is null and end_time is null));

-- The rows of the frame of p_item, in order, with the number of their slot.
create function public.program_item_slots(p_item uuid)
returns table (id uuid, pos bigint, slot bigint)
language sql stable set search_path = '' as $$
    select x.id,
           row_number() over w,
           count(*) filter (where not x.same_slot) over w
      from public.plan_program_items x
     where x.frame_id = (select frame_id from public.plan_program_items i where i.id = p_item)
    window w as (order by x.sort_order, x.created_at, x.id)
$$;

-- Moves a row one place up or down. A row that shares its slot moves inside it (the time stays
-- at the top of the slot). A row alone in its slot, or p_slot, moves the whole slot.
drop function public.move_program_item(uuid, boolean);
create function public.move_program_item(p_item uuid, p_up boolean, p_slot boolean default false)
returns boolean
language plpgsql set search_path = '' as $$
declare
    v_slot bigint;
    v_pos bigint;
    v_size bigint;
    v_to bigint;
    v_other uuid;
    a public.plan_program_items;
    b public.plan_program_items;
begin
    select s.slot, s.pos into v_slot, v_pos
      from public.program_item_slots(p_item) s where s.id = p_item;
    if v_slot is null or not (select public.has_permission('plans.manage')) then
        return false;
    end if;
    select count(*) into v_size from public.program_item_slots(p_item) s where s.slot = v_slot;

    if p_slot or v_size = 1 then
        v_to := v_slot + case when p_up then -1 else 1 end;
        if not exists (select 1 from public.program_item_slots(p_item) s where s.slot = v_to) then
            return true;
        end if;
        update public.plan_program_items i
           set sort_order = o.n
          from (select s.id,
                       row_number() over (order by case s.slot when v_slot then v_to
                                                               when v_to then v_slot
                                                               else s.slot end, s.pos) as n
                  from public.program_item_slots(p_item) s) o
         where i.id = o.id;
        return true;
    end if;

    select s.id into v_other from public.program_item_slots(p_item) s
     where s.slot = v_slot and s.pos = v_pos + case when p_up then -1 else 1 end;
    if v_other is null then
        return true;
    end if;
    select * into a from public.plan_program_items where id = p_item;
    select * into b from public.plan_program_items where id = v_other;
    update public.plan_program_items
       set sort_order = b.sort_order, same_slot = b.same_slot,
           start_time = b.start_time, end_time = b.end_time
     where id = a.id;
    update public.plan_program_items
       set sort_order = a.sort_order, same_slot = a.same_slot,
           start_time = a.start_time, end_time = a.end_time
     where id = b.id;
    return true;
end;
$$;

-- A new blank row at the end of the slot of p_item.
create function public.add_program_item_in_slot(p_item uuid) returns boolean
language plpgsql set search_path = '' as $$
declare
    v_last int;
    v_new uuid;
    a public.plan_program_items;
begin
    select * into a from public.plan_program_items where id = p_item;
    if a.id is null or not (select public.has_permission('plans.manage')) then
        return false;
    end if;
    select max(i.sort_order) into v_last
      from public.program_item_slots(p_item) s
      join public.plan_program_items i on i.id = s.id
     where s.slot = (select x.slot from public.program_item_slots(p_item) x where x.id = p_item);
    update public.plan_program_items set sort_order = sort_order + 1
     where frame_id = a.frame_id and sort_order > v_last;
    insert into public.plan_program_items (plan_id, frame_id, same_slot)
    values (a.plan_id, a.frame_id, true) returning id into v_new;
    update public.plan_program_items set sort_order = v_last + 1 where id = v_new;
    return true;
end;
$$;

-- Merges a row into the slot above (its own time is dropped), or gives it its own slot.
-- The first row of a frame has nothing above to merge into.
create function public.merge_program_item(p_item uuid, p_merge boolean) returns boolean
language plpgsql set search_path = '' as $$
declare
    v_pos bigint;
begin
    select s.pos into v_pos from public.program_item_slots(p_item) s where s.id = p_item;
    if v_pos is null or not (select public.has_permission('plans.manage')) then
        return false;
    end if;
    if p_merge and v_pos = 1 then
        return false;
    end if;
    update public.plan_program_items
       set same_slot = p_merge,
           start_time = case when p_merge then null else start_time end,
           end_time = case when p_merge then null else end_time end
     where id = p_item;
    return true;
end;
$$;

-- Deletes a row; when it held the time of a shared slot, the next row takes it over.
create function public.delete_program_item(p_item uuid) returns boolean
language plpgsql set search_path = '' as $$
declare
    v_next uuid;
    a public.plan_program_items;
begin
    select * into a from public.plan_program_items where id = p_item;
    if a.id is null or not (select public.has_permission('plans.manage')) then
        return false;
    end if;
    if not a.same_slot then
        select n.id into v_next
          from public.program_item_slots(p_item) s
          join public.program_item_slots(p_item) n on n.pos = s.pos + 1 and n.slot = s.slot
         where s.id = p_item;
    end if;
    delete from public.plan_program_items where id = p_item;
    update public.plan_program_items
       set same_slot = false, start_time = a.start_time, end_time = a.end_time
     where id = v_next;
    return true;
end;
$$;

revoke all on function public.program_item_slots(uuid) from public, anon;
revoke all on function public.move_program_item(uuid, boolean, boolean) from public, anon;
revoke all on function public.add_program_item_in_slot(uuid) from public, anon;
revoke all on function public.merge_program_item(uuid, boolean) from public, anon;
revoke all on function public.delete_program_item(uuid) from public, anon;
grant execute on function public.program_item_slots(uuid) to authenticated;
grant execute on function public.move_program_item(uuid, boolean, boolean) to authenticated;
grant execute on function public.add_program_item_in_slot(uuid) to authenticated;
grant execute on function public.merge_program_item(uuid, boolean) to authenticated;
grant execute on function public.delete_program_item(uuid) to authenticated;
