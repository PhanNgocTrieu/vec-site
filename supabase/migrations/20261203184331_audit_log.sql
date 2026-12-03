-- 001-foundation T013: append-only audit log, written by a shared trigger.
-- See specs/001-foundation/plan.md sections 3.1 (audit.log), 3.3 (audit.log_change) and 3.4.
-- Later features attach the same trigger to their own tables:
--   create trigger audit after insert or update or delete on public.<table>
--       for each row execute function audit.log_change();            -- table with an id column
--       for each row execute function audit.log_change('a', 'b');    -- composite key columns

create schema audit;
comment on schema audit is 'Append-only audit log. Written only by audit.log_change().';

create table audit.log (
    id bigint generated always as identity primary key,
    occurred_at timestamptz not null default now(),
    actor_id uuid,
    action text not null check (action in ('insert', 'update', 'delete')),
    table_name text not null,
    record_id text not null,
    old_data jsonb,
    new_data jsonb
);

comment on column audit.log.actor_id is 'auth.uid() of the user who made the change; null for system changes (migrations, seed, service role).';
comment on column audit.log.record_id is 'Primary key of the changed row; composite keys are joined with ":".';

create index log_occurred_at_idx on audit.log (occurred_at desc);
create index log_actor_id_idx on audit.log (actor_id);
create index log_table_name_idx on audit.log (table_name);

-- Shared trigger function. Arguments (optional): the key columns of the table; default 'id'.
-- security definer: it writes to audit.log, which no API role may write to directly.
create function audit.log_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    old_row jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
    new_row jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
    key_row jsonb := coalesce(new_row, old_row);
    key_columns text[] := case when tg_nargs > 0 then tg_argv else array['id'] end;
    record_key text;
begin
    -- Nothing changed: do not log.
    if tg_op = 'UPDATE' and old_row = new_row then
        return null;
    end if;

    select string_agg(key_row ->> col, ':' order by ord)
    into record_key
    from unnest(key_columns) with ordinality as k (col, ord);

    insert into audit.log (actor_id, action, table_name, record_id, old_data, new_data)
    values (
        (select auth.uid()),
        lower(tg_op),
        tg_table_schema || '.' || tg_table_name,
        coalesce(record_key, ''),
        old_row,
        new_row
    );

    return null;
end;
$$;

comment on function audit.log_change() is
    'AFTER INSERT/UPDATE/DELETE row trigger. Args: key column names (default id).';

-- Append-only: refuse UPDATE, DELETE and TRUNCATE for everyone, including the table owner.
-- (Only a superuser could disable this trigger.)
create function audit.prevent_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    raise exception 'The audit log cannot be changed or deleted'
        using errcode = '42501';
end;
$$;

create trigger prevent_update_delete before update or delete on audit.log
    for each row execute function audit.prevent_change();
create trigger prevent_truncate before truncate on audit.log
    for each statement execute function audit.prevent_change();

-- Access: read with audit.view; nobody writes through the API.
alter table audit.log enable row level security;

create policy "Audit viewers read the log"
    on audit.log for select to authenticated
    using ((select public.has_permission('audit.view')));

revoke all on schema audit from public, anon;
revoke all on all tables in schema audit from public, anon, authenticated;
revoke all on function audit.log_change() from public, anon, authenticated;
revoke all on function audit.prevent_change() from public, anon, authenticated;
grant usage on schema audit to authenticated;
grant select on audit.log to authenticated;

-- Attach to the 001 tables.
create trigger audit after insert or update or delete on public.profiles
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.titles
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.user_responsibilities
    for each row execute function audit.log_change('user_id', 'responsibility_code');
create trigger audit after insert or update or delete on public.user_titles
    for each row execute function audit.log_change('user_id', 'title_id');
