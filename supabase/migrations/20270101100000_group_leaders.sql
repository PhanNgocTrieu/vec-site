-- Leaders of departments and cell groups on the leader team page (owner, 2026-12-27).
-- leader_assignments.is_leader: this person leads the department or cell group they are in.
-- A group may have several. Someone moved to another group does not lead it.
-- A title that only said "Leader" becomes the mark.

alter table public.leader_assignments
    add column is_leader boolean not null default false;
update public.leader_assignments
   set is_leader = true, title = null
 where group_id is not null
   and lower(btrim(title)) in ('leader', 'trưởng', 'trưởng ban', 'trưởng nhóm');
alter table public.leader_assignments
    add constraint leader_assignments_leads_a_group check (not is_leader or group_id is not null);

create function public.clear_leader_on_move() returns trigger
    language plpgsql
    set search_path = ''
    as $$
begin
    if new.group_id is distinct from old.group_id then
        new.is_leader := false;
    end if;
    return new;
end;
$$;
revoke all on function public.clear_leader_on_move() from public, anon, authenticated;

create trigger clear_leader_on_move
    before update of group_id on public.leader_assignments
    for each row execute function public.clear_leader_on_move();
