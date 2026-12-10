-- 004-members T032 (spec v1.5 US6, plan D28): the org chart page shows the chart and the
-- job description of each of its six fixed blocks, in both languages, edited by
-- org_chart.manage. The drawn chart gains a System admin block (names only).

create table public.org_chart_blocks (
    code text primary key check (
        code in ('head_unit', 'core_team', 'departments', 'cell_groups', 'assembly', 'system_admin')
    ),
    sort_order int not null,
    description_en text check (char_length(description_en) <= 1000),
    description_vi text check (char_length(description_vi) <= 1000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.org_chart_blocks is
    'Job descriptions of the fixed blocks of the org chart (plan D28). Rows are fixed: no '
    'insert or delete through the API.';

insert into public.org_chart_blocks (code, sort_order) values
    ('head_unit', 10),
    ('core_team', 20),
    ('departments', 30),
    ('cell_groups', 40),
    ('assembly', 50),
    ('system_admin', 60);

create trigger set_updated_at before update on public.org_chart_blocks
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.org_chart_blocks
    for each row execute function audit.log_change('code');

alter table public.org_chart_blocks enable row level security;
create policy "Org chart readers read block descriptions"
    on public.org_chart_blocks for select to authenticated
    using ((select public.has_permission('org_chart.view')));
create policy "Org chart managers edit block descriptions"
    on public.org_chart_blocks for update to authenticated
    using ((select public.has_permission('org_chart.manage')))
    with check ((select public.has_permission('org_chart.manage')));

revoke all on public.org_chart_blocks from anon, authenticated;
grant select on public.org_chart_blocks to authenticated;
grant update (description_en, description_vi) on public.org_chart_blocks to authenticated;

-- org_chart_graph(): as before, plus the System admin block.
create or replace function public.org_chart_graph()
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
        'assembly', (select count(*) from public.people p where p.activity = 'active'),
        -- v1.5 (plan D28): the System admin block, names of active accounts only.
        'system_admins', coalesce(
            (select jsonb_agg(pr.full_name order by pr.full_name)
             from public.profiles pr
             join public.user_responsibilities ur on ur.user_id = pr.id
             where ur.responsibility_code = 'system_admin' and pr.status = 'active'),
            '[]'::jsonb)
    )
    into result;
    return result;
end;
$$;
