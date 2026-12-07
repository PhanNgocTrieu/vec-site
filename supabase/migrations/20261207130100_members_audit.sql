-- 004-members T005: audit log entries follow the reader's permissions (plan D10, section 3.4;
-- roadmap decision 2026-12-07). Rows about member data are shown only to readers who may see
-- member data; rows about pastoral notes only to readers with pastoral_notes.access (a System
-- admin sees none of them, not even how many). Tables not listed carry no personal data and
-- stay visible to anyone with audit.view.

create table audit.table_permissions (
    table_name text primary key,
    permission_code text not null references public.permissions (code) on delete restrict
);
comment on table audit.table_permissions is
    'Extra permission needed to read audit rows of a table. Changed by migrations only.';
alter table audit.table_permissions enable row level security;
-- No policies: nobody reads or writes it through the API.
revoke all on audit.table_permissions from public, anon, authenticated;

insert into audit.table_permissions (table_name, permission_code) values
    ('public.people', 'members.view'),
    ('public.households', 'members.view'),
    ('public.milestones', 'members.view'),
    ('public.group_members', 'members.view'),
    ('public.board_terms', 'members.view'),
    ('public.pastoral_notes', 'pastoral_notes.access');

-- May the signed-in user read audit rows of this table?
create function audit.can_read_table(p_table_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select (select public.has_permission('audit.view'))
        and coalesce(
            (select public.has_permission(tp.permission_code)
             from audit.table_permissions tp where tp.table_name = p_table_name),
            true);
$$;
revoke all on function audit.can_read_table(text) from public, anon;
grant execute on function audit.can_read_table(text) to authenticated;

-- The direct policy on audit.log follows the same rule (the audit schema is not exposed
-- through the API, but keep the table itself as strict as the functions).
drop policy "Audit viewers read the log" on audit.log;
create policy "Audit viewers read rows they may see"
    on audit.log for select to authenticated
    using (audit.can_read_table(table_name));

-- Same signature as 001 T025; adds the permission filter and, for member tables, the name
-- of the person the row is about (from people, if the record still exists).
create or replace function public.audit_log_entries(
    actor uuid default null,
    action_name text default null,
    table_filter text default null,
    date_from timestamptz default null,
    date_to timestamptz default null,
    before_id bigint default null,
    page_size int default 50
)
returns table (
    id bigint,
    occurred_at timestamptz,
    actor_id uuid,
    actor_name text,
    action text,
    table_name text,
    record_id text,
    user_name text,
    old_data jsonb,
    new_data jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not public.has_permission('audit.view') then
        raise exception 'You cannot view the audit log' using errcode = '42501';
    end if;
    return query
        select
            l.id, l.occurred_at, l.actor_id, a.full_name, l.action, l.table_name, l.record_id,
            -- The person a row is about: a profile (001 tables) or a person record (004).
            coalesce(u.full_name, p.full_name),
            l.old_data, l.new_data
        from audit.log l
        left join public.profiles a on a.id = l.actor_id
        left join public.profiles u on u.id = case
            when l.table_name = 'public.profiles'
                then (coalesce(l.new_data, l.old_data) ->> 'id')::uuid
            when coalesce(l.new_data, l.old_data) ? 'user_id'
                then (coalesce(l.new_data, l.old_data) ->> 'user_id')::uuid
        end
        left join public.people p on p.id = case
            when l.table_name = 'public.people'
                then (coalesce(l.new_data, l.old_data) ->> 'id')::uuid
            when coalesce(l.new_data, l.old_data) ? 'person_id'
                then (coalesce(l.new_data, l.old_data) ->> 'person_id')::uuid
        end
        left join audit.table_permissions tp on tp.table_name = l.table_name
        where (tp.permission_code is null or public.has_permission(tp.permission_code))
          and (audit_log_entries.actor is null or l.actor_id = audit_log_entries.actor)
          and (action_name is null or l.action = action_name)
          and (table_filter is null or l.table_name = table_filter)
          and (date_from is null or l.occurred_at >= date_from)
          and (date_to is null or l.occurred_at < date_to)
          and (before_id is null or l.id < before_id)
        order by l.id desc
        limit least(greatest(coalesce(page_size, 50), 1), 200);
end;
$$;

-- The table filter offers only tables the reader may see.
create or replace function public.audit_log_tables()
returns table (table_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not public.has_permission('audit.view') then
        raise exception 'You cannot view the audit log' using errcode = '42501';
    end if;
    return query
        select distinct l.table_name
        from audit.log l
        left join audit.table_permissions tp on tp.table_name = l.table_name
        where tp.permission_code is null or public.has_permission(tp.permission_code)
        order by 1;
end;
$$;

-- The actor filter: only people who made a change the reader may see.
create or replace function public.audit_log_actors()
returns table (actor_id uuid, actor_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not public.has_permission('audit.view') then
        raise exception 'You cannot view the audit log' using errcode = '42501';
    end if;
    return query
        select pr.id, pr.full_name
        from public.profiles pr
        where exists (
            select 1
            from audit.log l
            left join audit.table_permissions tp on tp.table_name = l.table_name
            where l.actor_id = pr.id
              and (tp.permission_code is null or public.has_permission(tp.permission_code))
        )
        order by pr.full_name;
end;
$$;
