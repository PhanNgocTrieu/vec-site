-- 004-members T020 (spec v1.2, plan section 11): reporting lines and the data behind the
-- drawn org chart.
--   * groups.reports_to_person_id: a ministry or small group reports to a person in the
--     church's management (Head Unit, Core Team). Later (T019) this sets which groups a
--     Core Team member may edit (plan D16, D17).
--   * board_terms.reports_to_person_id: a person in the management reports to another
--     (Core Team -> Core Team Leader -> Head Unit).
--   * The starting boards become Head Unit, Core Team and Staff Team (plan 11.3).
--   * org_chart_graph(): everything the drawing needs, names and roles only.

-- ---------------------------------------------------------------------------
-- Reporting lines
-- ---------------------------------------------------------------------------
alter table public.groups
    add column reports_to_person_id uuid references public.people (id) on delete set null;
comment on column public.groups.reports_to_person_id is
    'The person in the church management this group reports to (spec 004 v1.2 US6).';
create index groups_reports_to_idx on public.groups (reports_to_person_id);

alter table public.board_terms
    add column reports_to_person_id uuid references public.people (id) on delete set null,
    add constraint board_terms_not_reporting_to_self
        check (reports_to_person_id is null or reports_to_person_id <> person_id);
comment on column public.board_terms.reports_to_person_id is
    'The person this holder reports to while holding the role (spec 004 v1.2 US6).';

-- ---------------------------------------------------------------------------
-- Starting boards (spec v1.2): Head Unit, Core Team, Staff Team. Found by their starting
-- names so this also runs on a database that already has terms; renamed boards are left
-- alone.
-- ---------------------------------------------------------------------------
update public.boards
set name_en = 'Head Unit', name_vi = 'Head Unit', sort_order = 10,
    include_group_leads = false
where name_en = 'Leadership Board';

update public.boards
set name_en = 'Staff Team', name_vi = 'Ban điều hành nhóm (Staff Team)', sort_order = 30,
    include_group_leads = true, include_group_deputies = true, include_board_id = null
where name_en = 'Extended Staff Board';

with core as (
    insert into public.boards (name_en, name_vi, sort_order)
    values ('Core Team', 'Core Team', 20)
    returning id
)
insert into public.board_roles (board_id, name_en, name_vi, sort_order)
select core.id, 'Core Team Leader', 'Core Team Leader', 10 from core;

-- The Deacon role moves to the Core Team with its terms (deacons are Core Team, spec v1.2).
update public.board_roles
set board_id = (select id from public.boards where name_en = 'Core Team'),
    name_en = 'Deacon / Core Team', name_vi = 'Chấp sự / Core Team', sort_order = 20
where name_en = 'Deacon'
  and board_id = (select id from public.boards where name_en = 'Head Unit');

-- ---------------------------------------------------------------------------
-- org_chart_graph(): the drawn chart (plan D22). For org_chart.view. Returns
--   boards:   active boards with manual roles, in order; each with its current holders
--             (person_id, full_name, roles [{name_en, name_vi, started_on}], reports_to).
--             Boards that only gather group leads and deputies are drawn as the groups.
--   groups:   active groups (kind, names, reports_to, leads and deputies by name).
--   assembly: how many people are active (a number only).
-- No contact details. person ids are only there to draw the lines.
-- ---------------------------------------------------------------------------
create function public.org_chart_graph()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    result jsonb;
begin
    if not (select public.has_permission('org_chart.view')) then
        raise exception 'You cannot view the org chart' using errcode = '42501';
    end if;

    with holders as (
        select r.board_id, t.person_id, p.full_name,
            jsonb_agg(
                jsonb_build_object(
                    'name_en', r.name_en, 'name_vi', r.name_vi, 'started_on', t.started_on)
                order by r.sort_order, t.started_on
            ) as roles,
            min(r.sort_order) as first_role,
            (array_agg(t.reports_to_person_id order by r.sort_order)
                filter (where t.reports_to_person_id is not null))[1] as reports_to
        from public.board_terms t
        join public.board_roles r on r.id = t.board_role_id and r.archived_at is null
        join public.people p on p.id = t.person_id
        where t.ended_on is null
        group by r.board_id, t.person_id, p.full_name
    ),
    boards as (
        select b.id, b.name_en, b.name_vi, b.sort_order,
            coalesce(
                (select jsonb_agg(
                        jsonb_build_object(
                            'person_id', h.person_id, 'full_name', h.full_name,
                            'roles', h.roles, 'reports_to', h.reports_to)
                        order by h.first_role, h.full_name)
                 from holders h where h.board_id = b.id),
                '[]'::jsonb) as people
        from public.boards b
        where b.archived_at is null
          and exists (
              select 1 from public.board_roles r
              where r.board_id = b.id and r.archived_at is null)
    ),
    groups as (
        select g.id, g.kind, g.name_en, g.name_vi, g.reports_to_person_id,
            coalesce(
                (select jsonb_agg(p.full_name order by m.started_on, p.full_name)
                 from public.group_members m join public.people p on p.id = m.person_id
                 where m.group_id = g.id and m.ended_on is null and m.role = 'lead'),
                '[]'::jsonb) as leads,
            coalesce(
                (select jsonb_agg(p.full_name order by m.started_on, p.full_name)
                 from public.group_members m join public.people p on p.id = m.person_id
                 where m.group_id = g.id and m.ended_on is null and m.role = 'deputy'),
                '[]'::jsonb) as deputies
        from public.groups g
        where g.archived_at is null
    )
    select jsonb_build_object(
        'boards', coalesce(
            (select jsonb_agg(
                    jsonb_build_object(
                        'id', b.id, 'name_en', b.name_en, 'name_vi', b.name_vi,
                        'people', b.people)
                    order by b.sort_order, b.id)
             from boards b),
            '[]'::jsonb),
        'groups', coalesce(
            (select jsonb_agg(
                    jsonb_build_object(
                        'id', g.id, 'kind', g.kind, 'name_en', g.name_en,
                        'name_vi', g.name_vi, 'reports_to', g.reports_to_person_id,
                        'leads', g.leads, 'deputies', g.deputies)
                    order by g.kind, coalesce(g.name_en, g.name_vi))
             from groups g),
            '[]'::jsonb),
        'assembly', (select count(*) from public.people p where p.activity = 'active')
    )
    into result;
    return result;
end;
$$;
comment on function public.org_chart_graph() is
    'Drawn org chart for org_chart.view: management boards, groups with leads and deputies, reporting lines, active people count. No contact details.';

revoke all on function public.org_chart_graph() from public, anon;
grant execute on function public.org_chart_graph() to authenticated;
