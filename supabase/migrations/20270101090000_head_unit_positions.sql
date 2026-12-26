-- The org chart shows positions, not people (owner, 2026-12-27).
--  - Head Unit is made of positions (church_roles with chart_level 'head_unit'): Senior
--    Pastor, Assistant Pastor, Co-worker Pastor. Whoever already sat in Head Unit moves to
--    the position their title names; the general "Head Unit" role goes once nobody holds it.
--  - Someone new goes to the end of their list: leader_assignments.chart_order is given
--    here, so that who may appoint but not order (Core Team) can add people.

insert into public.church_roles (name_en, name_vi, sort_order, chart_level)
select v.name_en, v.name_vi, v.sort_order, 'head_unit'
  from (values
    ('Senior Pastor', 'Mục sư quản nhiệm', 10),
    ('Assistant Pastor', 'Mục sư phụ tá', 11),
    ('Co-worker Pastor', 'Mục sư cộng sự', 12)
  ) as v (name_en, name_vi, sort_order)
 where not exists (
    select 1 from public.church_roles r where lower(btrim(r.name_en)) = lower(v.name_en));
update public.church_roles set chart_level = 'head_unit'
 where chart_level is null
   and lower(btrim(name_en)) in ('senior pastor', 'assistant pastor', 'co-worker pastor');

update public.leader_assignments a
   set role_id = p.id,
       -- The title only repeated the position: the position says it now.
       title = case when lower(btrim(a.title)) in (lower(p.name_en), lower(p.name_vi))
                    then null else a.title end
  from public.church_roles general, public.church_roles p
 where general.name_en = 'Head Unit' and general.chart_level = 'head_unit'
   and a.role_id = general.id
   and p.chart_level = 'head_unit' and p.id <> general.id
   and (lower(btrim(a.title)) like lower(p.name_en) || '%'
        or lower(btrim(a.title)) like lower(p.name_vi) || '%');

delete from public.church_roles r
 where r.name_en = 'Head Unit' and r.chart_level = 'head_unit'
   and not exists (select 1 from public.leader_assignments a where a.role_id = r.id);

create function public.place_new_leader() returns trigger
    language plpgsql
    set search_path = ''
    as $$
begin
    if new.chart_order = 0 then
        new.chart_order := 1 + coalesce(
            (select max(a.chart_order) from public.leader_assignments a), 0);
    end if;
    return new;
end;
$$;
revoke all on function public.place_new_leader() from public, anon, authenticated;

-- After guard_chart_order (triggers run by name), which refuses a typed order.
create trigger place_new_leader
    before insert on public.leader_assignments
    for each row execute function public.place_new_leader();
