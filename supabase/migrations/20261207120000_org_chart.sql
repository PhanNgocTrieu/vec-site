-- 004-members T004: org chart. Boards, roles in a board, terms (who held a role when), and
-- automatic members from groups (leads, deputies) and from another board.
-- See specs/004-members/plan.md sections 3.1-3.4 (D8, D9).
-- A place in the org chart never grants permissions (spec US6).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.boards (
    id uuid primary key default gen_random_uuid(),
    name_en text check (char_length(name_en) <= 80),
    name_vi text check (char_length(name_vi) <= 80),
    sort_order integer not null default 0,
    include_group_leads boolean not null default false,
    include_group_deputies boolean not null default false,
    -- Everyone shown in that board is shown in this one too (no cycles, see trigger).
    include_board_id uuid references public.boards (id) on delete restrict,
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint boards_has_a_name check (
        coalesce(nullif(btrim(name_en), ''), nullif(btrim(name_vi), '')) is not null
    ),
    constraint boards_not_self_included check (include_board_id <> id)
);

create table public.board_roles (
    id uuid primary key default gen_random_uuid(),
    board_id uuid not null references public.boards (id) on delete restrict,
    name_en text check (char_length(name_en) <= 80),
    name_vi text check (char_length(name_vi) <= 80),
    sort_order integer not null default 0,
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint board_roles_has_a_name check (
        coalesce(nullif(btrim(name_en), ''), nullif(btrim(name_vi), '')) is not null
    )
);
create index board_roles_board_idx on public.board_roles (board_id);

-- One row per term. A role can have several people at once; one person holds a given
-- role at most once at a time.
create table public.board_terms (
    id uuid primary key default gen_random_uuid(),
    board_role_id uuid not null references public.board_roles (id) on delete restrict,
    person_id uuid not null references public.people (id) on delete cascade,
    started_on date not null default current_date,
    ended_on date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint board_terms_dates check (ended_on is null or ended_on >= started_on)
);
create unique index board_terms_current_idx
    on public.board_terms (board_role_id, person_id) where ended_on is null;
create index board_terms_person_idx on public.board_terms (person_id);

create trigger set_updated_at before update on public.boards
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.board_roles
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.board_terms
    for each row execute function public.set_updated_at();

-- A board cannot include itself through a chain (A includes B includes A).
create function public.guard_board_cycle()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    next_id uuid := new.include_board_id;
    steps integer := 0;
begin
    while next_id is not null loop
        if next_id = new.id then
            raise exception 'A board cannot include itself, directly or through other boards'
                using errcode = '23514';
        end if;
        steps := steps + 1;
        if steps > 100 then
            raise exception 'Board chain too long' using errcode = '23514';
        end if;
        select b.include_board_id into next_id from public.boards b where b.id = next_id;
    end loop;
    return new;
end;
$$;
create trigger guard_board_cycle before insert or update of include_board_id on public.boards
    for each row execute function public.guard_board_cycle();

-- The two starting boards (spec US6, v1.1). Configuration, not fake data. English names
-- are proposals; they can be renamed in admin.
with leadership as (
    insert into public.boards (name_en, name_vi, sort_order, include_group_leads)
    values ('Leadership Board', 'Ban lãnh đạo', 10, true)
    returning id
), roles as (
    insert into public.board_roles (board_id, name_en, name_vi, sort_order)
    select leadership.id, v.name_en, v.name_vi, v.sort_order
    from leadership,
        (values ('Senior Pastor', 'Mục sư quản nhiệm', 10), ('Deacon', 'Chấp sự', 20))
            as v (name_en, name_vi, sort_order)
    returning id
)
insert into public.boards (name_en, name_vi, sort_order, include_group_deputies, include_board_id)
select 'Extended Staff Board', 'Ban nhân sự mở rộng', 20, true, leadership.id
from leadership;

-- ---------------------------------------------------------------------------
-- Reading the chart (plan D9). security definer: anyone with org_chart.view sees names and
-- roles without reading the people, group or board tables. Returns no contact details.
-- ---------------------------------------------------------------------------

-- Every entry of every active board: manual terms of the board and of the boards it
-- includes (recursively), plus group leads/deputies when a board in the chain asks for
-- them. current_only: drop ended terms and group roles. One row per (board, person, role).
create function public.org_chart_entries(current_only boolean)
returns table (
    board_id uuid,
    person_id uuid,
    full_name text,
    kind text,
    name_en text,
    name_vi text,
    sort_key integer,
    started_on date,
    ended_on date
)
language sql
stable
security definer
set search_path = ''
as $$
    with recursive chain (board_id, source_id, depth) as (
        select b.id, b.id, 0 from public.boards b where b.archived_at is null
        union all
        select c.board_id, s.include_board_id, c.depth + 1
        from chain c
        join public.boards s on s.id = c.source_id
        where s.include_board_id is not null and c.depth < 100
    ),
    sources as (
        select c.board_id, s.id as source_id, s.include_group_leads, s.include_group_deputies
        from chain c join public.boards s on s.id = c.source_id
        where s.archived_at is null
    )
    -- Manual terms.
    select src.board_id, p.id, p.full_name, 'role', r.name_en, r.name_vi, r.sort_order,
        t.started_on, t.ended_on
    from sources src
    join public.board_roles r on r.board_id = src.source_id and r.archived_at is null
    join public.board_terms t on t.board_role_id = r.id
    join public.people p on p.id = t.person_id
    where not current_only or t.ended_on is null
    union
    -- Group leads and deputies, labelled with the group's name.
    select src.board_id, p.id, p.full_name,
        case m.role when 'lead' then 'group_lead' else 'group_deputy' end,
        g.name_en, g.name_vi,
        case m.role when 'lead' then 100000 else 200000 end,
        m.started_on, m.ended_on
    from sources src
    join public.group_members m
        on (m.role = 'lead' and src.include_group_leads)
        or (m.role = 'deputy' and src.include_group_deputies)
    join public.groups g on g.id = m.group_id and g.archived_at is null
    join public.people p on p.id = m.person_id
    where not current_only or m.ended_on is null;
$$;
revoke all on function public.org_chart_entries(boolean) from public, anon, authenticated;

-- The current chart: one row per person per board, with all their roles in that board
-- (a deacon who also leads a group appears once). roles: [{kind, name_en, name_vi,
-- started_on}], kind = role | group_lead | group_deputy (name_* is the group's name).
create function public.org_chart()
returns table (
    board_id uuid,
    board_name_en text,
    board_name_vi text,
    board_sort_order integer,
    full_name text,
    roles jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not (select public.has_permission('org_chart.view')) then
        raise exception 'You cannot view the org chart' using errcode = '42501';
    end if;
    return query
    select b.id, b.name_en, b.name_vi, b.sort_order, e.full_name,
        jsonb_agg(
            jsonb_build_object(
                'kind', e.kind, 'name_en', e.name_en, 'name_vi', e.name_vi,
                'started_on', e.started_on)
            order by e.sort_key, e.name_en, e.name_vi
        )
    from public.org_chart_entries(true) e
    join public.boards b on b.id = e.board_id
    group by b.id, b.name_en, b.name_vi, b.sort_order, e.person_id, e.full_name
    order by b.sort_order, b.id, min(e.sort_key), e.full_name;
end;
$$;
comment on function public.org_chart() is
    'Current org chart for org_chart.view: board, person name, roles. No contact details.';

-- Term history of one board, newest first, ended terms included.
create function public.org_chart_history(p_board_id uuid)
returns table (
    full_name text,
    kind text,
    name_en text,
    name_vi text,
    started_on date,
    ended_on date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not (select public.has_permission('org_chart.view')) then
        raise exception 'You cannot view the org chart' using errcode = '42501';
    end if;
    return query
    select e.full_name, e.kind, e.name_en, e.name_vi, e.started_on, e.ended_on
    from public.org_chart_entries(false) e
    where e.board_id = p_board_id
    order by e.started_on desc, e.sort_key, e.full_name;
end;
$$;
comment on function public.org_chart_history(uuid) is
    'Term history of one board for org_chart.view, ended terms and group roles included.';

revoke all on function public.org_chart() from public, anon;
revoke all on function public.org_chart_history(uuid) from public, anon;
grant execute on function public.org_chart() to authenticated;
grant execute on function public.org_chart_history(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security (plan 3.4): the tables are for org_chart.manage only; everyone else
-- reads the chart through org_chart().
-- ---------------------------------------------------------------------------
alter table public.boards enable row level security;
alter table public.board_roles enable row level security;
alter table public.board_terms enable row level security;

create policy "Org chart managers see boards"
    on public.boards for select to authenticated
    using ((select public.has_permission('org_chart.manage')));
create policy "Org chart managers add boards"
    on public.boards for insert to authenticated
    with check ((select public.has_permission('org_chart.manage')));
create policy "Org chart managers edit boards"
    on public.boards for update to authenticated
    using ((select public.has_permission('org_chart.manage')))
    with check ((select public.has_permission('org_chart.manage')));

create policy "Org chart managers see board roles"
    on public.board_roles for select to authenticated
    using ((select public.has_permission('org_chart.manage')));
create policy "Org chart managers add board roles"
    on public.board_roles for insert to authenticated
    with check ((select public.has_permission('org_chart.manage')));
create policy "Org chart managers edit board roles"
    on public.board_roles for update to authenticated
    using ((select public.has_permission('org_chart.manage')))
    with check ((select public.has_permission('org_chart.manage')));

create policy "Org chart managers see terms"
    on public.board_terms for select to authenticated
    using ((select public.has_permission('org_chart.manage')));
create policy "Org chart managers add terms"
    on public.board_terms for insert to authenticated
    with check ((select public.has_permission('org_chart.manage')));
create policy "Org chart managers edit terms"
    on public.board_terms for update to authenticated
    using ((select public.has_permission('org_chart.manage')))
    with check ((select public.has_permission('org_chart.manage')));
-- No deletes: boards and roles are archived, terms are ended, so history stays.

revoke all on public.boards, public.board_roles, public.board_terms from anon, authenticated;
grant select, insert, update on public.boards, public.board_roles, public.board_terms
    to authenticated;

-- ---------------------------------------------------------------------------
-- Audit
-- ---------------------------------------------------------------------------
create trigger audit after insert or update or delete on public.boards
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.board_roles
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.board_terms
    for each row execute function audit.log_change();
