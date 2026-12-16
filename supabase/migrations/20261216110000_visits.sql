-- 009-ministries T002 (spec v0.2 US5, plan D11, D12, D16): planned visits and their status.
--
--   * A visit is to one person in the church list, by one admin user (the visitor), with a
--     planned date, a method (home, phone, church, other), a status (to_visit, waiting,
--     visited), the real date once visited, and a short follow-up note. It is not a pastoral
--     note: private matters stay in pastoral_notes (004), for the Head Unit and Core Team.
--   * Who plans (visit_person_ids()): visits.manage_all, everyone; visits.manage_reporting,
--     current members of the groups that report to you; group leads and deputies, current
--     members of their groups (spec v0.2, question 3).
--   * The visitor reads and updates their visits; changing who visits whom, or removing a
--     visit, stays with those who plan for that person.

create function public.visit_person_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
    select p.id from public.people p
    where (select public.has_permission('visits.manage_all'))
    union
    select m.person_id
    from public.group_members m
    join public.groups g on g.id = m.group_id
    where (select public.has_permission('visits.manage_reporting'))
      and g.reports_to_person_id = (select public.my_person_id())
      and m.ended_on is null
    union
    select m.person_id
    from public.group_members m
    where m.group_id in (select public.led_group_ids())
      and m.ended_on is null;
$$;
comment on function public.visit_person_ids() is
    'People the signed-in user plans visits for (009 plan D11).';

create table public.visits (
    id uuid primary key default gen_random_uuid(),
    person_id uuid not null references public.people (id) on delete cascade,
    visitor_id uuid not null references public.profiles (id) on delete restrict,
    planned_on date not null,
    method text not null default 'home' check (method in ('home', 'phone', 'church', 'other')),
    status text not null default 'to_visit' check (status in ('to_visit', 'waiting', 'visited')),
    visited_on date,
    follow_up text check (char_length(follow_up) <= 500),
    created_by uuid default auth.uid() references public.profiles (id) on delete set null,
    version int not null default 1,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint visits_visited_on check ((status = 'visited') = (visited_on is not null))
);
comment on table public.visits is
    'A planned visit and its status (009 US5). Not a pastoral note: no private content.';
create index visits_person_idx on public.visits (person_id, visited_on desc);
create index visits_visitor_idx on public.visits (visitor_id, status);

create function public.visits_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    plans_for_person boolean := new.person_id in (select public.visit_person_ids());
begin
    if tg_op = 'UPDATE' and not plans_for_person
       and (new.person_id <> old.person_id or new.visitor_id <> old.visitor_id
            or new.planned_on <> old.planned_on) then
        raise exception 'Only those who plan this visit change who, whom or when'
            using errcode = '42501';
    end if;
    if (tg_op = 'INSERT' or new.visitor_id <> old.visitor_id)
       and not public.is_admin_profile(new.visitor_id) then
        raise exception 'The visitor must be an active admin user' using errcode = '22023';
    end if;
    if new.status <> 'visited' then
        new.visited_on := null;
    elsif new.visited_on is null then
        raise exception 'Give the date of the visit' using errcode = '22023';
    elsif new.visited_on > public.attendance_today() then
        raise exception 'A visit cannot be in the future' using errcode = '22023';
    end if;
    if tg_op = 'UPDATE' then
        new.version := old.version + 1;
    else
        new.version := 1;
    end if;
    return new;
end;
$$;
create trigger before_write before insert or update on public.visits
    for each row execute function public.visits_before_write();
create trigger set_updated_at before update on public.visits
    for each row execute function public.set_updated_at();

alter table public.visits enable row level security;
create policy "Visitors and planners read visits" on public.visits for select to authenticated
    using (visitor_id = (select auth.uid()) or person_id in (select public.visit_person_ids()));
create policy "Planners add visits" on public.visits for insert to authenticated
    with check (person_id in (select public.visit_person_ids()));
create policy "Visitors and planners update visits" on public.visits for update to authenticated
    using (visitor_id = (select auth.uid()) or person_id in (select public.visit_person_ids()))
    with check (visitor_id = (select auth.uid()) or person_id in (select public.visit_person_ids()));
create policy "Planners remove visits" on public.visits for delete to authenticated
    using (person_id in (select public.visit_person_ids()));

revoke all on public.visits from public, anon, authenticated;
grant select, insert, delete on public.visits to authenticated;
grant update (person_id, visitor_id, planned_on, method, status, visited_on, follow_up)
    on public.visits to authenticated;

-- ---------------------------------------------------------------------------
-- Reading with names (the visitor may not read people or profiles otherwise)
-- ---------------------------------------------------------------------------
create function public.visit_list(
    p_group_id uuid default null, p_status text default null, p_method text default null)
returns table (
    id uuid,
    person_id uuid,
    person_name text,
    visitor_id uuid,
    visitor_name text,
    planned_on date,
    method text,
    status text,
    visited_on date,
    follow_up text,
    version int,
    can_plan boolean,
    mine boolean
)
language sql
stable
security definer
set search_path = ''
as $$
    select v.id, v.person_id, pe.full_name, v.visitor_id, pr.full_name, v.planned_on,
           v.method, v.status, v.visited_on, v.follow_up, v.version,
           v.person_id in (select public.visit_person_ids()),
           v.visitor_id = (select auth.uid())
    from public.visits v
    join public.people pe on pe.id = v.person_id
    join public.profiles pr on pr.id = v.visitor_id
    where (v.visitor_id = (select auth.uid()) or v.person_id in (select public.visit_person_ids()))
      and (p_status is null or v.status = p_status)
      and (p_method is null or v.method = p_method)
      and (p_group_id is null or exists (
              select 1 from public.group_members m
              where m.group_id = p_group_id and m.person_id = v.person_id and m.ended_on is null))
    order by v.status = 'visited', coalesce(v.visited_on, v.planned_on) desc, pe.full_name;
$$;
comment on function public.visit_list(uuid, text, text) is
    'Visits the caller reads, with names, filtered by group, status and method (009 US5).';

-- Each person the caller plans visits for: the last visit done and the next one planned
-- (D12). The page marks "not visited for a long time" from last_visited_on.
create function public.visit_overview(p_group_id uuid default null)
returns table (
    person_id uuid,
    person_name text,
    last_visited_on date,
    next_planned_on date,
    open_visits int
)
language sql
stable
security definer
set search_path = ''
as $$
    select pe.id, pe.full_name,
           (select max(v.visited_on) from public.visits v
            where v.person_id = pe.id and v.status = 'visited'),
           (select min(v.planned_on) from public.visits v
            where v.person_id = pe.id and v.status <> 'visited'),
           (select count(*)::int from public.visits v
            where v.person_id = pe.id and v.status <> 'visited')
    from public.people pe
    where pe.id in (select public.visit_person_ids())
      and pe.activity = 'active'
      and (p_group_id is null or exists (
              select 1 from public.group_members m
              where m.group_id = p_group_id and m.person_id = pe.id and m.ended_on is null))
    order by 3 nulls first, pe.full_name;
$$;
comment on function public.visit_overview(uuid) is
    'People in the caller''s visit scope with their last and next visit (009 US5, D12).';

-- People the caller may plan a visit for, to pick from (leads cannot read people outside
-- their groups through RLS; this lists only their scope).
create function public.visit_candidates(p_query text default null)
returns table (id uuid, full_name text)
language sql
stable
security definer
set search_path = ''
as $$
    select pe.id, pe.full_name from public.people pe
    where pe.id in (select public.visit_person_ids())
      and pe.activity = 'active'
      and (p_query is null or btrim(p_query) = ''
           or pe.search_text like '%' || public.immutable_unaccent(lower(btrim(p_query))) || '%')
    order by pe.full_name
    limit 50;
$$;
comment on function public.visit_candidates(text) is
    'People in the caller''s visit scope, optionally filtered by name (009 US5).';

-- ---------------------------------------------------------------------------
-- Audit (D16)
-- ---------------------------------------------------------------------------
create trigger audit after insert or update or delete on public.visits
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code) values
    ('public.visits', 'visits.manage_all');

revoke all on function public.visit_person_ids() from public, anon;
revoke all on function public.visit_list(uuid, text, text) from public, anon;
revoke all on function public.visit_overview(uuid) from public, anon;
revoke all on function public.visit_candidates(text) from public, anon;
grant execute on function public.visit_person_ids() to authenticated;
grant execute on function public.visit_list(uuid, text, text) to authenticated;
grant execute on function public.visit_overview(uuid) to authenticated;
grant execute on function public.visit_candidates(text) to authenticated;
