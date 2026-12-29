-- Schedule (owner, 2026-12-29; spec decision 81): a cell group, not a person, is in charge
-- of logistics each month. What was typed before stays readable in `person` until a group is
-- chosen for that month; where it is the name of a cell group, the group is set.
alter table public.schedule_logistics
    -- No "on delete": a group with a past in the schedule is archived, not deleted.
    add column group_id uuid references public.groups (id);
create index schedule_logistics_group_id_idx on public.schedule_logistics (group_id);

update public.schedule_logistics l
   set group_id = g.id, person = null
  from public.groups g
 where g.kind = 'small_group'
   and lower(btrim(l.person)) in (lower(btrim(g.name_en)), lower(btrim(g.name_vi)));

comment on table public.schedule_logistics is
    'The cell group in charge of logistics each month, on the Schedule page (spec decision 81).';
comment on column public.schedule_logistics.person is
    'Typed before groups were chosen from a list; shown only while group_id is empty.';
