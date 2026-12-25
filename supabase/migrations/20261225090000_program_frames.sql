-- Program frames edited in the list (owner, 2026-12-25).
--   * A program has any number of frames (one per day of a retreat, for example), each with a
--     title typed by the user; the rows belong to a frame.
--   * Rows keep the order the user gives them (up / down buttons), no longer sorted by time.
--   * "+" adds a blank row at once, so the start time and the item may be empty.
--   * The PIC of a row is one department (groups) or one leader (people), not an account.
-- plan_program_items.slot_date and .pic_id are no longer used by the app; they stay until a
-- later release so the running version keeps working while this one deploys.

-- 1. Frames ---------------------------------------------------------------------------------
create table public.plan_frames (
    id uuid primary key default gen_random_uuid(),
    plan_id uuid not null references public.plans (id) on delete cascade,
    title text not null check (char_length(btrim(title)) between 1 and 80),
    sort_order integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (id, plan_id)
);
comment on table public.plan_frames is
    'A program frame of a plan (for example one day); its rows are in plan_program_items.';
create index plan_frames_plan_idx on public.plan_frames (plan_id, sort_order);

create trigger set_updated_at before update on public.plan_frames
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.plan_frames
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code)
    values ('public.plan_frames', 'plans.view');

alter table public.plan_frames enable row level security;
revoke all on public.plan_frames from public, anon, authenticated;
grant all on public.plan_frames to service_role;
grant select, insert, update, delete on public.plan_frames to authenticated;

create policy "Plan viewers read program frames" on public.plan_frames
    for select to authenticated using ((select public.has_permission('plans.view')));
create policy "Plan managers add program frames" on public.plan_frames
    for insert to authenticated with check ((select public.has_permission('plans.manage')));
create policy "Plan managers edit program frames" on public.plan_frames
    for update to authenticated
    using ((select public.has_permission('plans.manage')))
    with check ((select public.has_permission('plans.manage')));
create policy "Plan managers delete program frames" on public.plan_frames
    for delete to authenticated using ((select public.has_permission('plans.manage')));

-- 2. Rows -----------------------------------------------------------------------------------
alter table public.plan_program_items
    alter column start_time drop not null,
    alter column title drop not null,
    add column frame_id uuid,
    add column sort_order integer not null default 0,
    add column pic_group_id uuid references public.groups (id) on delete set null,
    add column pic_person_id uuid references public.people (id) on delete set null,
    add constraint plan_program_items_frame foreign key (frame_id, plan_id)
        references public.plan_frames (id, plan_id) on delete cascade,
    add constraint plan_program_items_one_pic
        check (num_nonnulls(pic_group_id, pic_person_id) <= 1);
create index plan_program_items_frame_idx on public.plan_program_items (frame_id, sort_order);
create index plan_program_items_pic_group_idx on public.plan_program_items (pic_group_id);
create index plan_program_items_pic_person_idx on public.plan_program_items (pic_person_id);

-- 3. Existing rows: one frame per day, in their old order; the PIC account becomes the member
--    record linked to it, when there is one.
insert into public.plan_frames (plan_id, title, sort_order)
select d.plan_id, 'Day ' || d.n, d.n
  from (select plan_id, slot_date,
               row_number() over (partition by plan_id order by slot_date nulls first) as n
          from public.plan_program_items
         group by plan_id, slot_date) d;

with placed as (
    select i.id, f.id as frame_id,
           row_number() over (partition by f.id order by i.start_time, i.created_at, i.id) as n
      from (select *, dense_rank() over (partition by plan_id order by slot_date nulls first) as day
              from public.plan_program_items) i
      join public.plan_frames f on f.plan_id = i.plan_id and f.sort_order = i.day
)
update public.plan_program_items i
   set frame_id = placed.frame_id,
       sort_order = placed.n,
       pic_person_id = (select p.id from public.people p where p.profile_id = i.pic_id)
  from placed
 where placed.id = i.id;

-- 4. A new frame or row goes to the end.
create function public.plan_frames_append() returns trigger
language plpgsql set search_path = '' as $$
begin
    select coalesce(max(sort_order), 0) + 1 into new.sort_order
      from public.plan_frames where plan_id = new.plan_id;
    return new;
end;
$$;
create function public.plan_program_items_append() returns trigger
language plpgsql set search_path = '' as $$
begin
    select coalesce(max(sort_order), 0) + 1 into new.sort_order
      from public.plan_program_items where frame_id = new.frame_id;
    return new;
end;
$$;
revoke all on function public.plan_frames_append() from public, anon, authenticated;
revoke all on function public.plan_program_items_append() from public, anon, authenticated;
create trigger append before insert on public.plan_frames
    for each row execute function public.plan_frames_append();
create trigger append before insert on public.plan_program_items
    for each row execute function public.plan_program_items_append();

-- 5. A new frame with its first blank row, in one step. RLS applies (security invoker).
create function public.add_program_frame(p_plan uuid, p_title text) returns uuid
language plpgsql set search_path = '' as $$
declare
    v_frame uuid;
begin
    insert into public.plan_frames (plan_id, title) values (p_plan, p_title)
        returning id into v_frame;
    insert into public.plan_program_items (plan_id, frame_id) values (p_plan, v_frame);
    return v_frame;
end;
$$;

-- 6. Moves a row one place up or down in its frame. False when the row is not there (or may
--    not be changed: RLS applies).
create function public.move_program_item(p_item uuid, p_up boolean) returns boolean
language plpgsql set search_path = '' as $$
declare
    v_ids uuid[];
    v_at int;
    v_to int;
begin
    select array_agg(x.id order by x.sort_order, x.created_at, x.id) into v_ids
      from public.plan_program_items x
     where x.frame_id = (select frame_id from public.plan_program_items where id = p_item);
    v_at := array_position(v_ids, p_item);
    if v_at is null or not (select public.has_permission('plans.manage')) then
        return false;
    end if;
    v_to := v_at + case when p_up then -1 else 1 end;
    if v_to between 1 and array_length(v_ids, 1) then
        v_ids[v_at] := v_ids[v_to];
        v_ids[v_to] := p_item;
        update public.plan_program_items i
           set sort_order = o.n
          from unnest(v_ids) with ordinality as o(id, n)
         where i.id = o.id and i.sort_order <> o.n;
    end if;
    return true;
end;
$$;
revoke all on function public.add_program_frame(uuid, text) from public, anon;
revoke all on function public.move_program_item(uuid, boolean) from public, anon;
grant execute on function public.add_program_frame(uuid, text) to authenticated;
grant execute on function public.move_program_item(uuid, boolean) to authenticated;
