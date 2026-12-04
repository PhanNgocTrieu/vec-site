-- 001-foundation T025: read the audit log from the app (audit.view).
-- See specs/001-foundation/plan.md sections 3.4 and 3.5.
--
-- The audit schema is not exposed through the API. These functions in public check
-- audit.view, then read audit.log as their owner (security definer). They only read:
-- nobody can change the log (T013). Note (plan 3.5): whoever has audit.view sees the full
-- before/after data of every logged table; 004 and 006 must settle this before logging
-- sensitive tables.

-- Newest first, keyset paging: pass the smallest id of the previous page as before_id.
-- date_from is inclusive, date_to exclusive. Null filters are ignored.
create function public.audit_log_entries(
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
            -- The person a row is about: the profile itself, or the user_id of an assignment.
            u.full_name,
            l.old_data, l.new_data
        from audit.log l
        left join public.profiles a on a.id = l.actor_id
        left join public.profiles u on u.id = case
            when l.table_name = 'public.profiles'
                then (coalesce(l.new_data, l.old_data) ->> 'id')::uuid
            when coalesce(l.new_data, l.old_data) ? 'user_id'
                then (coalesce(l.new_data, l.old_data) ->> 'user_id')::uuid
        end
        where (audit_log_entries.actor is null or l.actor_id = audit_log_entries.actor)
          and (action_name is null or l.action = action_name)
          and (table_filter is null or l.table_name = table_filter)
          and (date_from is null or l.occurred_at >= date_from)
          and (date_to is null or l.occurred_at < date_to)
          and (before_id is null or l.id < before_id)
        order by l.id desc
        limit least(greatest(coalesce(page_size, 50), 1), 200);
end;
$$;

-- The choices for the filters: people who appear as actors, and the logged tables.
create function public.audit_log_actors()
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
        select p.id, p.full_name
        from public.profiles p
        where exists (select 1 from audit.log l where l.actor_id = p.id)
        order by p.full_name;
end;
$$;

create function public.audit_log_tables()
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
    return query select distinct l.table_name from audit.log l order by 1;
end;
$$;

revoke all on function public.audit_log_entries(uuid, text, text, timestamptz, timestamptz, bigint, int) from public, anon;
revoke all on function public.audit_log_actors() from public, anon;
revoke all on function public.audit_log_tables() from public, anon;
grant execute on function public.audit_log_entries(uuid, text, text, timestamptz, timestamptz, bigint, int) to authenticated;
grant execute on function public.audit_log_actors() to authenticated;
grant execute on function public.audit_log_tables() to authenticated;
