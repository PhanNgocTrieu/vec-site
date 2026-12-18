-- Baseline of the admin restructuring (spec-structure.md, decided 2026-12-18).
--
-- Replaces every earlier migration: one schema with only the kept features (members,
-- departments and cell groups, events, funds and the ledger, expense requests, admin users),
-- and permissions per role as in spec-structure.md section 4:
--   * Head Unit (pastoral_team), Core Team Leader, Core Team (deacon): everything except
--     Settings.
--   * Staff (leader, staff): read members, groups, events and funds; send expense requests.
--   * System admin (responsibility): everything, including Settings → Users.
-- Every table has RLS. Writes to member and finance data go to audit.log.
--
-- Sections: 1. extensions; 2. schema (generated with `supabase db dump`, then kept as is);
-- 3. reference data; 4. storage for receipts (finance-files).

-- 1. Extensions -------------------------------------------------------------------------
create extension if not exists citext with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- 2. Schema -----------------------------------------------------------------------------
-- SQL functions are created before some tables they read: check bodies at call time.
set check_function_bodies = false;
-- Supabase grants everything on new objects in public to anon, authenticated and
-- service_role. Turn that off while the schema is created, so only the GRANTs below apply
-- (the dump lists the privileges each object really has); it is turned back on after.
alter default privileges for role postgres in schema public
    revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
    revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
    revoke all on functions from anon, authenticated, service_role;

CREATE SCHEMA IF NOT EXISTS "audit";

ALTER SCHEMA "audit" OWNER TO "postgres";

COMMENT ON SCHEMA "audit" IS 'Append-only audit log. Written only by audit.log_change().';

CREATE SCHEMA IF NOT EXISTS "public";

ALTER SCHEMA "public" OWNER TO "pg_database_owner";

COMMENT ON SCHEMA "public" IS 'standard public schema';

CREATE OR REPLACE FUNCTION "audit"."can_read_table"("p_table_name" "text") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    select (select public.has_permission('audit.view'))
        and coalesce(
            (select public.has_permission(tp.permission_code)
             from audit.table_permissions tp where tp.table_name = p_table_name),
            true);
$$;

ALTER FUNCTION "audit"."can_read_table"("p_table_name" "text") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "audit"."log_change"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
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

ALTER FUNCTION "audit"."log_change"() OWNER TO "postgres";

COMMENT ON FUNCTION "audit"."log_change"() IS 'AFTER INSERT/UPDATE/DELETE row trigger. Args: key column names (default id).';

CREATE OR REPLACE FUNCTION "audit"."prevent_change"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    if tg_op in ('DELETE', 'UPDATE')
       and current_setting('audit.erasing', true) = 'on'
       and current_user not in ('authenticated', 'anon', 'service_role') then
        return case when tg_op = 'DELETE' then old else new end;
    end if;
    raise exception 'The audit log cannot be changed or deleted'
        using errcode = '42501';
end;
$$;

ALTER FUNCTION "audit"."prevent_change"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."activate_current_user"() RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    result text;
begin
    update public.profiles
    set status = 'active', activated_at = now()
    where id = (select auth.uid()) and status = 'invited';

    select status into result from public.profiles where id = (select auth.uid());
    return result;
end;
$$;

ALTER FUNCTION "public"."activate_current_user"() OWNER TO "postgres";

COMMENT ON FUNCTION "public"."activate_current_user"() IS 'invited → active for the signed-in user; returns their status (null without a profile).';

CREATE OR REPLACE FUNCTION "public"."active_user_manager_count"() RETURNS bigint
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    select count(*) from public.profiles p
    where p.status = 'active' and public.holds_user_management(p.id);
$$;

ALTER FUNCTION "public"."active_user_manager_count"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."attach_expense_request_file"("p_id" "uuid", "p_path" "text", "p_version" integer) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    target public.expense_requests%rowtype;
begin
    select * into target from public.expense_requests r where r.id = p_id for update;
    if not found or target.requested_by is distinct from auth.uid() then
        raise exception 'Request not found' using errcode = 'P0002';
    end if;
    if target.status <> 'pending' then
        raise exception 'This request is no longer pending' using errcode = '55000';
    end if;
    if target.version <> p_version then
        raise exception 'This request changed: reload it' using errcode = '40001';
    end if;
    if not exists (select 1 from storage.objects o
                   where o.bucket_id = 'finance-files' and o.name = p_path) then
        raise exception 'Upload the file first' using errcode = '22023';
    end if;
    perform set_config('finance.internal', 'on', true);
    update public.expense_requests set attachment_path = p_path where id = p_id;
    perform set_config('finance.internal', 'off', true);
end;
$$;

ALTER FUNCTION "public"."attach_expense_request_file"("p_id" "uuid", "p_path" "text", "p_version" integer) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."cancel_expense_request"("p_id" "uuid", "p_version" integer) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    target public.expense_requests%rowtype;
begin
    select * into target from public.expense_requests r where r.id = p_id for update;
    if not found or target.requested_by is distinct from auth.uid() then
        raise exception 'Request not found' using errcode = 'P0002';
    end if;
    if target.status <> 'pending' then
        raise exception 'Only a pending request can be cancelled' using errcode = '55000';
    end if;
    if target.version <> p_version then
        raise exception 'This request changed: reload it' using errcode = '40001';
    end if;
    perform set_config('finance.internal', 'on', true);
    update public.expense_requests set status = 'cancelled' where id = p_id;
    perform set_config('finance.internal', 'off', true);
end;
$$;

ALTER FUNCTION "public"."cancel_expense_request"("p_id" "uuid", "p_version" integer) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."change_group_role"("p_group_id" "uuid", "p_person_id" "uuid", "p_role" "text", "p_on" "date" DEFAULT CURRENT_DATE) RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare
    current_role_now text;
begin
    if not (select public.has_permission('groups.manage')) then
        raise exception 'You cannot change the members of this group' using errcode = '42501';
    end if;
    select m.role into current_role_now
    from public.group_members m
    where m.group_id = p_group_id and m.person_id = p_person_id and m.ended_on is null;

    if current_role_now is not distinct from p_role then
        return;
    end if;
    if current_role_now is not null then
        if exists (
            select 1 from public.group_members m
            where m.group_id = p_group_id and m.person_id = p_person_id
              and m.ended_on is null and m.started_on > p_on
        ) then
            raise exception 'The change date is before the current role started'
                using errcode = '22007';
        end if;
        update public.group_members
        set ended_on = p_on
        where group_id = p_group_id and person_id = p_person_id and ended_on is null;
    end if;
    if p_role is not null then
        insert into public.group_members (group_id, person_id, role, started_on)
        values (p_group_id, p_person_id, p_role, p_on);
    end if;
end;
$$;

ALTER FUNCTION "public"."change_group_role"("p_group_id" "uuid", "p_person_id" "uuid", "p_role" "text", "p_on" "date") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."contact_attempt"("p_submission_id" "uuid", "p_source_hash" "text") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
    if p_submission_id is null or p_source_hash is null or p_source_hash = '' then
        raise exception 'submission id and source are required' using errcode = '22023';
    end if;

    -- Count and insert under one lock, so two submissions at the same time cannot both slip
    -- under a limit. One lock for the whole table: the site's 50-a-day limit is shared, and
    -- traffic is tiny.
    perform pg_advisory_xact_lock(hashtextextended('public.contact_rate_limit', 0));

    delete from public.contact_rate_limit where created_at < now() - interval '24 hours';

    if exists (select 1 from public.contact_rate_limit where submission_id = p_submission_id) then
        return 'duplicate';
    end if;

    if (select count(*) from public.contact_rate_limit
        where source_hash = p_source_hash and created_at >= now() - interval '1 hour') >= 5
       or (select count(*) from public.contact_rate_limit) >= 50 then
        return 'limited';
    end if;

    insert into public.contact_rate_limit (submission_id, source_hash)
    values (p_submission_id, p_source_hash);
    return 'ok';
end;
$$;

ALTER FUNCTION "public"."contact_attempt"("p_submission_id" "uuid", "p_source_hash" "text") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."contact_mark_sent"("p_submission_id" "uuid") RETURNS "void"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    update public.contact_rate_limit set sent = true where submission_id = p_submission_id;
$$;

ALTER FUNCTION "public"."contact_mark_sent"("p_submission_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."ensure_user_manager_remains"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    lost_manager boolean := false;
begin
    if tg_table_name = 'profiles' then
        -- The old row was an active manager by position, or by a responsibility.
        lost_manager := old.status = 'active' and (
            exists (
                select 1 from public.position_permissions pp
                where pp.position_code = old.position_code and pp.permission_code = 'users.manage'
            )
            or exists (
                select 1 from public.user_responsibilities ur
                join public.responsibility_permissions rp on rp.responsibility_code = ur.responsibility_code
                where ur.user_id = old.id and rp.permission_code = 'users.manage'
            )
            -- On profile delete, its responsibilities are already gone (cascade): count them via the
            -- deleted row's position only; a responsibility-based manager is caught on that table.
        ) and not public.holds_user_management(old.id);
    elsif tg_table_name = 'user_responsibilities' then
        lost_manager := exists (
            select 1 from public.responsibility_permissions rp
            where rp.responsibility_code = old.responsibility_code and rp.permission_code = 'users.manage'
        ) and exists (
            select 1 from public.profiles p where p.id = old.user_id and p.status = 'active'
        ) and not public.holds_user_management(old.user_id);
        -- Profile deleted along with the responsibility (cascade): the user is gone.
        if not exists (select 1 from public.profiles p where p.id = old.user_id) then
            lost_manager := exists (
                select 1 from public.responsibility_permissions rp
                where rp.responsibility_code = old.responsibility_code and rp.permission_code = 'users.manage'
            );
        end if;
    end if;

    if lost_manager and public.active_user_manager_count() = 0 then
        raise exception 'At least one active user must keep the right to manage users'
            using errcode = 'VEC01',
                  hint = 'Give another active user Pastoral Team or System admin first.';
    end if;

    return null;
end;
$$;

ALTER FUNCTION "public"."ensure_user_manager_remains"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."events_before_write"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $_$
begin
    if tg_op = 'UPDATE' and public.removing_user() then
        -- remove_user(): ON DELETE SET NULL clears who did it; nothing else changes.
        return new;
    end if;
    if tg_op = 'INSERT' then
        new.version := 1;
        new.created_by := coalesce(new.created_by, auth.uid());
        new.created_at := now();
    else
        new.version := old.version + 1;
        new.created_by := old.created_by;
        new.created_at := old.created_at;
    end if;
    new.updated_at := now();
    return new;
end;
$_$;

ALTER FUNCTION "public"."events_before_write"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."expense_requests_before_write"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    if tg_op = 'UPDATE' and public.removing_user() then
        -- remove_user(): ON DELETE SET NULL clears who did it; nothing else changes.
        return new;
    end if;
    if not public.finance_internal() then
        raise exception 'Use the expense request functions' using errcode = '42501';
    end if;
    if tg_op = 'INSERT' then
        new.version := 1;
        new.created_at := now();
    else
        new.version := old.version + 1;
        new.requested_by := old.requested_by;
        new.created_at := old.created_at;
    end if;
    new.updated_at := now();
    return new;
end;
$$;

ALTER FUNCTION "public"."expense_requests_before_write"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."finance_actor_names"("p_ids" "uuid"[]) RETURNS TABLE("id" "uuid", "full_name" "text")
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
    if not ((select public.has_permission('finance.view'))
            or (select public.has_permission('expense_requests.create'))) then
        raise exception 'You cannot see these names' using errcode = '42501';
    end if;
    return query
    select p.id, p.full_name from public.profiles p
    where p.id = any (p_ids)
      and (exists (select 1 from public.expense_requests r
                   where p.id in (r.requested_by, r.reviewed_by, r.paid_by))
           or exists (select 1 from public.finance_transactions t
                      where p.id in (t.created_by, t.voided_by)));
end;
$$;

ALTER FUNCTION "public"."finance_actor_names"("p_ids" "uuid"[]) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."finance_before_write"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    if tg_op = 'UPDATE' and public.removing_user() then
        -- remove_user(): ON DELETE SET NULL clears who did it; nothing else changes.
        return new;
    end if;
    if tg_op = 'INSERT' then
        new.version := 1;
        new.created_by := coalesce(new.created_by, auth.uid());
        new.created_at := now();
    else
        new.version := old.version + 1;
        new.created_by := old.created_by;
        new.created_at := old.created_at;
    end if;
    new.updated_at := now();
    return new;
end;
$$;

ALTER FUNCTION "public"."finance_before_write"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."finance_donor_names"("p_ids" "uuid"[]) RETURNS TABLE("id" "uuid", "full_name" "text")
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
    if not (select public.has_permission('finance.view')) then
        raise exception 'You cannot see donors' using errcode = '42501';
    end if;
    -- Only people who are donors on the ledger: this is not a way to read the member list.
    return query
    select p.id, p.full_name from public.people p
    where p.id = any (p_ids)
      and exists (select 1 from public.finance_transactions t where t.donor_person_id = p.id);
end;
$$;

ALTER FUNCTION "public"."finance_donor_names"("p_ids" "uuid"[]) OWNER TO "postgres";

COMMENT ON FUNCTION "public"."finance_donor_names"("p_ids" "uuid"[]) IS 'Names of donors on the ledger, for finance viewers (006 US5).';

CREATE OR REPLACE FUNCTION "public"."finance_group_options"() RETURNS TABLE("id" "uuid", "kind" "text", "name_en" "text", "name_vi" "text")
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
    if not ((select public.has_permission('finance.manage_funds'))
            or (select public.has_permission('expense_requests.create'))) then
        raise exception 'You cannot list groups here' using errcode = '42501';
    end if;
    return query
    select g.id, g.kind, g.name_en, g.name_vi from public.groups g
    where g.archived_at is null
    order by g.kind, g.name_en;
end;
$$;

ALTER FUNCTION "public"."finance_group_options"() OWNER TO "postgres";

COMMENT ON FUNCTION "public"."finance_group_options"() IS 'Names of groups in use, for the finance forms (006 D14, D18).';

CREATE OR REPLACE FUNCTION "public"."finance_internal"() RETURNS boolean
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
    select coalesce(current_setting('finance.internal', true), '') = 'on';
$$;

ALTER FUNCTION "public"."finance_internal"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."finance_no_delete"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    raise exception 'Finance records are never deleted: void or archive them instead'
        using errcode = '55000';
end;
$$;

ALTER FUNCTION "public"."finance_no_delete"() OWNER TO "postgres";

COMMENT ON FUNCTION "public"."finance_no_delete"() IS 'Refuses DELETE on finance tables, whoever asks (006 plan D4).';

CREATE OR REPLACE FUNCTION "public"."finance_report"("p_from" "date", "p_to" "date") RETURNS "jsonb"
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO ''
    AS $$
declare
    first_day date := date_trunc('month', p_from)::date;
    end_day date := (date_trunc('month', p_to) + interval '1 month')::date;
begin
    if not (select public.has_permission('finance.view')) then
        raise exception 'You cannot see finance reports' using errcode = '42501';
    end if;
    if first_day >= end_day then
        raise exception 'The period ends before it starts' using errcode = '22023';
    end if;

    return jsonb_build_object(
        'from', first_day,
        'to', (end_day - 1),
        'funds', coalesce((
            select jsonb_agg(row_to_json(f) order by f.sort_order, f.name_en, f.name_vi)
            from (
                select fu.id as fund_id, fu.name_en, fu.name_vi, fu.sort_order,
                       fu.archived_at is not null as archived,
                       coalesce(sum(public.finance_signed_amount(t.kind, t.amount))
                           filter (where t.occurred_on < first_day), 0) as opening_balance,
                       coalesce(sum(t.amount) filter (where t.occurred_on >= first_day
                           and t.kind = 'opening'), 0) as opening_entries,
                       coalesce(sum(t.amount) filter (where t.occurred_on >= first_day
                           and t.kind = 'income'), 0) as income,
                       coalesce(sum(t.amount) filter (where t.occurred_on >= first_day
                           and t.kind = 'expense'), 0) as expense,
                       coalesce(sum(t.amount) filter (where t.occurred_on >= first_day
                           and t.kind = 'transfer_in'), 0) as transfer_in,
                       coalesce(sum(t.amount) filter (where t.occurred_on >= first_day
                           and t.kind = 'transfer_out'), 0) as transfer_out,
                       coalesce(sum(public.finance_signed_amount(t.kind, t.amount)), 0)
                           as closing_balance
                from public.funds fu
                left join public.finance_transactions t
                    on t.fund_id = fu.id and t.voided_at is null and t.occurred_on < end_day
                group by fu.id
                having fu.archived_at is null or count(t.id) > 0
            ) f), '[]'::jsonb),
        'categories', coalesce((
            select jsonb_agg(row_to_json(c) order by c.direction, c.sort_order, c.name_en)
            from (
                select t.kind as direction, t.category_id, cat.name_en, cat.name_vi,
                       coalesce(cat.sort_order, 2147483647) as sort_order,
                       sum(t.amount) as total
                from public.finance_transactions t
                left join public.finance_categories cat on cat.id = t.category_id
                where t.voided_at is null and t.kind in ('income', 'expense')
                  and t.occurred_on >= first_day and t.occurred_on < end_day
                group by t.kind, t.category_id, cat.name_en, cat.name_vi, cat.sort_order
            ) c), '[]'::jsonb),
        'months', coalesce((
            select jsonb_agg(row_to_json(m) order by m.month, m.fund_id)
            from (
                select date_trunc('month', t.occurred_on)::date as month, t.fund_id,
                       coalesce(sum(t.amount) filter (where t.kind = 'income'), 0) as income,
                       coalesce(sum(t.amount) filter (where t.kind = 'expense'), 0) as expense
                from public.finance_transactions t
                where t.voided_at is null
                  and t.occurred_on >= first_day and t.occurred_on < end_day
                group by 1, 2
            ) m), '[]'::jsonb),
        'voided', coalesce((
            select jsonb_agg(row_to_json(v) order by v.occurred_on, v.created_at)
            from (
                select t.id, t.occurred_on, t.kind, t.fund_id, t.amount, t.description,
                       t.void_reason, t.voided_at, t.created_at
                from public.finance_transactions t
                where t.voided_at is not null
                  and t.occurred_on >= first_day and t.occurred_on < end_day
            ) v), '[]'::jsonb)
    );
end;
$$;

ALTER FUNCTION "public"."finance_report"("p_from" "date", "p_to" "date") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."finance_signed_amount"("p_kind" "text", "p_amount" bigint) RETURNS bigint
    LANGUAGE "sql" IMMUTABLE
    SET "search_path" TO ''
    AS $$
    select case when p_kind in ('income', 'opening', 'transfer_in') then p_amount else -p_amount end;
$$;

ALTER FUNCTION "public"."finance_signed_amount"("p_kind" "text", "p_amount" bigint) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."finance_summary"("p_year" integer) RETURNS TABLE("month" "date", "fund_id" "uuid", "name_en" "text", "name_vi" "text", "income" bigint, "expense" bigint, "closing_balance" bigint)
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
    if not (select public.has_permission('finance.view')) then
        raise exception 'You cannot see finance totals' using errcode = '42501';
    end if;
    if p_year not between 2000 and 2200 then
        raise exception 'Choose a year' using errcode = '22023';
    end if;
    return query
    with months as (
        select generate_series(make_date(p_year, 1, 1), make_date(p_year, 12, 1),
                               interval '1 month')::date as month
    ),
    shown as (
        select fu.* from public.funds fu
        where fu.archived_at is null
           or exists (select 1 from public.finance_transactions t
                      where t.fund_id = fu.id and t.voided_at is null
                        and t.occurred_on < make_date(p_year + 1, 1, 1))
    )
    select m.month, fu.id, fu.name_en, fu.name_vi,
           coalesce((select sum(t.amount) from public.finance_transactions t
                     where t.fund_id = fu.id and t.voided_at is null and t.kind = 'income'
                       and date_trunc('month', t.occurred_on) = m.month), 0)::bigint,
           coalesce((select sum(t.amount) from public.finance_transactions t
                     where t.fund_id = fu.id and t.voided_at is null and t.kind = 'expense'
                       and date_trunc('month', t.occurred_on) = m.month), 0)::bigint,
           coalesce((select sum(public.finance_signed_amount(t.kind, t.amount))
                     from public.finance_transactions t
                     where t.fund_id = fu.id and t.voided_at is null
                       and t.occurred_on < (m.month + interval '1 month')), 0)::bigint
    from months m cross join shown fu
    order by m.month, fu.sort_order, fu.name_en, fu.name_vi;
end;
$$;

ALTER FUNCTION "public"."finance_summary"("p_year" integer) OWNER TO "postgres";

COMMENT ON FUNCTION "public"."finance_summary"("p_year" integer) IS 'Finance totals by fund and month, without any detail (finance.view).';

CREATE OR REPLACE FUNCTION "public"."finance_transactions_guard"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    category_direction text;
begin
    if tg_op = 'UPDATE' and public.removing_user() then
        -- remove_user(): ON DELETE SET NULL clears who did it; nothing else changes.
        return new;
    end if;
    if tg_op = 'UPDATE' then
        if old.voided_at is not null then
            raise exception 'A voided transaction cannot change' using errcode = '55000';
        end if;
        if not public.finance_internal() then
            if new.kind is distinct from old.kind then
                raise exception 'The kind of a transaction cannot change' using errcode = '22023';
            end if;
            if old.transfer_id is not null then
                raise exception 'Transfers change only by voiding them' using errcode = '55000';
            end if;
            if new.voided_at is distinct from old.voided_at
               or new.voided_by is distinct from old.voided_by
               or new.void_reason is distinct from old.void_reason then
                raise exception 'Void a transaction with void_transaction()' using errcode = '42501';
            end if;
        end if;
    else
        if not public.finance_internal() then
            if new.transfer_id is not null then
                raise exception 'Record transfers with record_transfer()' using errcode = '42501';
            end if;
            if new.voided_at is not null then
                raise exception 'A new transaction cannot be voided' using errcode = '22023';
            end if;
        end if;
    end if;

    -- New references must be in use (archived ones stay valid on old rows).
    if tg_op = 'INSERT' or new.fund_id is distinct from old.fund_id then
        if exists (select 1 from public.funds f where f.id = new.fund_id and f.archived_at is not null) then
            raise exception 'This fund is archived' using errcode = '22023';
        end if;
    end if;
    if tg_op = 'INSERT' or new.account_id is distinct from old.account_id then
        if exists (select 1 from public.money_accounts a
                   where a.id = new.account_id and a.archived_at is not null) then
            raise exception 'This money account is archived' using errcode = '22023';
        end if;
    end if;
    if new.category_id is not null
       and (tg_op = 'INSERT' or new.category_id is distinct from old.category_id
            or new.kind is distinct from old.kind) then
        select c.direction into category_direction
        from public.finance_categories c
        where c.id = new.category_id and c.archived_at is null;
        if category_direction is null then
            raise exception 'This category is archived' using errcode = '22023';
        end if;
        if category_direction <> new.kind then
            raise exception 'An % category cannot be used on an % transaction',
                category_direction, new.kind using errcode = '22023';
        end if;
    end if;
    return new;
end;
$$;

ALTER FUNCTION "public"."finance_transactions_guard"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."group_roster"("p_group_id" "uuid" DEFAULT NULL::"uuid") RETURNS TABLE("group_id" "uuid", "person_id" "uuid", "full_name" "text", "role" "text", "started_on" "date", "ended_on" "date")
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
#variable_conflict use_column
begin
    if not ((select public.has_permission('groups.view'))
            or (select public.has_permission('groups.manage'))) then
        raise exception 'You cannot see groups' using errcode = '42501';
    end if;
    return query
        select m.group_id, m.person_id, p.full_name, m.role, m.started_on, m.ended_on
        from public.group_members m
        join public.people p on p.id = m.person_id
        where p_group_id is null or m.group_id = p_group_id;
end;
$$;

ALTER FUNCTION "public"."group_roster"("p_group_id" "uuid") OWNER TO "postgres";

COMMENT ON FUNCTION "public"."group_roster"("p_group_id" "uuid") IS 'Members of one group (or every group when null): names, roles and dates only, no contact details. For groups.view or groups.manage.';

CREATE OR REPLACE FUNCTION "public"."guard_group_archive"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    if new.archived_at is not null and old.archived_at is null and exists (
        select 1 from public.group_members m where m.group_id = new.id and m.ended_on is null
    ) then
        raise exception 'Remove the current members before archiving this group'
            using errcode = '23514';
    end if;
    return new;
end;
$$;

ALTER FUNCTION "public"."guard_group_archive"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."guard_group_members"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    if new.ended_on is null and exists (
        select 1 from public.groups g where g.id = new.group_id and g.archived_at is not null
    ) then
        raise exception 'This group is archived and takes no new members'
            using errcode = '23514';
    end if;
    return new;
end;
$$;

ALTER FUNCTION "public"."guard_group_members"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."guard_person_profile"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    if current_user not in ('authenticated', 'anon') then
        return new;
    end if;
    if (tg_op = 'INSERT' and new.profile_id is not null)
       or (tg_op = 'UPDATE' and new.profile_id is distinct from old.profile_id) then
        if not (select public.has_permission('users.manage')) then
            raise exception 'Linking a person to an admin account needs users.manage'
                using errcode = '42501';
        end if;
    end if;
    return new;
end;
$$;

ALTER FUNCTION "public"."guard_person_profile"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."guard_profile_update"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    if current_user not in ('authenticated', 'anon') then
        return new;
    end if;

    if new.id is distinct from old.id or new.email is distinct from old.email then
        raise exception 'Profile id and email cannot be changed'
            using errcode = '42501';
    end if;

    if old.id = (select auth.uid()) and not (select public.has_permission('users.manage')) then
        if (to_jsonb(new) - array['full_name', 'locale', 'avatar_path', 'updated_at'])
           is distinct from (to_jsonb(old) - array['full_name', 'locale', 'avatar_path', 'updated_at']) then
            raise exception 'You can only change your own name, language and photo'
                using errcode = '42501';
        end if;
    end if;

    return new;
end;
$$;

ALTER FUNCTION "public"."guard_profile_update"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."has_permission"("permission" "text") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    select exists (
        select 1 from public.my_permissions() as perm where perm = permission
    );
$$;

ALTER FUNCTION "public"."has_permission"("permission" "text") OWNER TO "postgres";

COMMENT ON FUNCTION "public"."has_permission"("permission" "text") IS 'True when the signed-in, active user holds the permission. For RLS policies and server checks.';

CREATE OR REPLACE FUNCTION "public"."holds_user_management"("target_user_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    select exists (
        select 1
        from public.profiles p
        join public.position_permissions pp on pp.position_code = p.position_code
        where p.id = target_user_id and p.status = 'active' and pp.permission_code = 'users.manage'
        union all
        select 1
        from public.profiles p
        join public.user_responsibilities ur on ur.user_id = p.id
        join public.responsibility_permissions rp on rp.responsibility_code = ur.responsibility_code
        where p.id = target_user_id and p.status = 'active' and rp.permission_code = 'users.manage'
    );
$$;

ALTER FUNCTION "public"."holds_user_management"("target_user_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."immutable_unaccent"("value" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE STRICT PARALLEL SAFE
    SET "search_path" TO ''
    AS $$
    select lower(extensions.unaccent('extensions.unaccent'::regdictionary, normalize(value, NFC)));
$$;

ALTER FUNCTION "public"."immutable_unaccent"("value" "text") OWNER TO "postgres";

COMMENT ON FUNCTION "public"."immutable_unaccent"("value" "text") IS 'Lower-case text without accents (NFC first). For search: "Nguyễn Đạt" → "nguyen dat".';

CREATE OR REPLACE FUNCTION "public"."link_person_account"("p_person_id" "uuid", "p_profile_id" "uuid" DEFAULT NULL::"uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
    if not ((select public.has_permission('users.manage'))
            and (select public.has_permission('members.view'))) then
        raise exception 'You cannot link admin accounts to people' using errcode = '42501';
    end if;
    if not exists (select 1 from public.people p where p.id = p_person_id) then
        raise exception 'Person not found' using errcode = 'P0002';
    end if;
    if p_profile_id is not null
       and not exists (select 1 from public.profiles a where a.id = p_profile_id) then
        raise exception 'Account not found' using errcode = 'P0002';
    end if;

    update public.people p set profile_id = p_profile_id
    where p.id = p_person_id and p.profile_id is distinct from p_profile_id;
end;
$$;

ALTER FUNCTION "public"."link_person_account"("p_person_id" "uuid", "p_profile_id" "uuid") OWNER TO "postgres";

COMMENT ON FUNCTION "public"."link_person_account"("p_person_id" "uuid", "p_profile_id" "uuid") IS 'Link an admin account to a person record, or unlink it when no account is given (users.manage and members.view; 004 US2, plan D14).';

CREATE OR REPLACE FUNCTION "public"."my_permissions"() RETURNS SETOF "text"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    with me as (
        select p.id, p.position_code
        from public.profiles p
        where p.id = (select auth.uid())
          and p.status = 'active'
    )
    select pp.permission_code
    from me
    join public.position_permissions pp on pp.position_code = me.position_code
    union
    select rp.permission_code
    from me
    join public.user_responsibilities ur on ur.user_id = me.id
    join public.responsibility_permissions rp on rp.responsibility_code = ur.responsibility_code;
$$;

ALTER FUNCTION "public"."my_permissions"() OWNER TO "postgres";

COMMENT ON FUNCTION "public"."my_permissions"() IS 'Permissions of the signed-in user (position ∪ responsibilities); empty unless the profile is active.';

CREATE OR REPLACE FUNCTION "public"."my_person"() RETURNS TABLE("id" "uuid", "full_name" "text", "other_name" "text", "gender" "text", "birth_date" "date", "phone" "text", "email" "text", "address" "text", "version" integer)
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    select p.id, p.full_name, p.other_name, p.gender, p.birth_date, p.phone,
           p.email::text, p.address, p.version
    from public.people p
    where p.id = public.my_person_id();
$$;

ALTER FUNCTION "public"."my_person"() OWNER TO "postgres";

COMMENT ON FUNCTION "public"."my_person"() IS 'Basic details of the signed-in user''s own person record (plan D29), or no row.';

CREATE OR REPLACE FUNCTION "public"."my_person_id"() RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    select p.id from public.people p where p.profile_id = (select auth.uid());
$$;

ALTER FUNCTION "public"."my_person_id"() OWNER TO "postgres";

COMMENT ON FUNCTION "public"."my_person_id"() IS 'The person record linked to the signed-in account, or null.';

CREATE OR REPLACE FUNCTION "public"."normalize_phone"("value" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE STRICT PARALLEL SAFE
    SET "search_path" TO ''
    AS $_$
    select case
        when digits ~ '^84[0-9]{9}$' then '0' || substr(digits, 3)
        else nullif(digits, '')
    end
    from (select regexp_replace(value, '[^0-9]', '', 'g') as digits) d;
$_$;

ALTER FUNCTION "public"."normalize_phone"("value" "text") OWNER TO "postgres";

COMMENT ON FUNCTION "public"."normalize_phone"("value" "text") IS 'Phone digits only, +84/84 prefix turned into 0. Null when there is no digit.';

CREATE OR REPLACE FUNCTION "public"."pay_expense_request"("p_id" "uuid", "p_fund_id" "uuid", "p_account_id" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_note" "text", "p_version" integer, "p_category_id" "uuid" DEFAULT NULL::"uuid") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    target public.expense_requests%rowtype;
    tx_id uuid;
begin
    if not (select public.has_permission('finance.record')) then
        raise exception 'You cannot pay expense requests' using errcode = '42501';
    end if;
    select * into target from public.expense_requests r where r.id = p_id for update;
    if not found then
        raise exception 'Request not found' using errcode = 'P0002';
    end if;
    if target.status = 'paid' then
        raise exception 'This request is already paid' using errcode = '55000';
    end if;
    if target.status <> 'approved' then
        raise exception 'Only an approved request can be paid' using errcode = '55000';
    end if;
    if target.version <> p_version then
        raise exception 'This request changed: reload it' using errcode = '40001';
    end if;
    insert into public.finance_transactions
        (occurred_on, kind, fund_id, account_id, amount, description, category_id)
    values (p_occurred_on, 'expense', p_fund_id, p_account_id, p_amount,
            coalesce(nullif(btrim(p_note), ''), target.purpose), p_category_id)
    returning id into tx_id;
    perform set_config('finance.internal', 'on', true);
    update public.expense_requests
    set status = 'paid', transaction_id = tx_id, paid_by = auth.uid(), paid_at = now()
    where id = p_id;
    perform set_config('finance.internal', 'off', true);
    return tx_id;
end;
$$;

ALTER FUNCTION "public"."pay_expense_request"("p_id" "uuid", "p_fund_id" "uuid", "p_account_id" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_note" "text", "p_version" integer, "p_category_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."pending_finance_work_count"() RETURNS integer
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    select (case when public.has_permission('expense_requests.review') then
                (select count(*) from public.expense_requests r
                 where r.status = 'pending' and r.requested_by is distinct from auth.uid())
            else 0 end
          + case when public.has_permission('finance.record') then
                (select count(*) from public.expense_requests r where r.status = 'approved')
            else 0 end)::int;
$$;

ALTER FUNCTION "public"."pending_finance_work_count"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."people_before_write"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    new.search_text := public.immutable_unaccent(concat_ws(' ',
        new.full_name, new.other_name, new.email::text, public.normalize_phone(new.phone)));
    if tg_op = 'UPDATE' then
        new.version := old.version + 1;
    else
        new.version := 1;
    end if;
    return new;
end;
$$;

ALTER FUNCTION "public"."people_before_write"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."person_lookup"("query" "text", "max_results" integer DEFAULT 10) RETURNS TABLE("id" "uuid", "full_name" "text")
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO ''
    AS $$
#variable_conflict use_column
declare
    terms text[] := public.search_terms(query);
begin
    if not (select public.has_permission('members.view')) then
        raise exception 'You cannot look up people' using errcode = '42501';
    end if;
    if cardinality(terms) = 0 then
        return;
    end if;
    return query
        select p.id, p.full_name
        from public.people p
        where (select bool_and(p.search_text like '%' || term || '%') from unnest(terms) as term)
        order by p.activity <> 'active', public.immutable_unaccent(p.full_name), p.id
        limit least(greatest(coalesce(max_results, 10), 1), 50);
end;
$$;

ALTER FUNCTION "public"."person_lookup"("query" "text", "max_results" integer) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."possible_duplicates"("full_name" "text", "phone" "text" DEFAULT NULL::"text", "email" "text" DEFAULT NULL::"text", "exclude_id" "uuid" DEFAULT NULL::"uuid") RETURNS TABLE("id" "uuid", "full_name" "text", "matches" "text"[])
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
    select d.id, d.full_name, d.matches
    from public.possible_duplicates_many(
        jsonb_build_array(jsonb_build_object(
            'full_name', possible_duplicates.full_name,
            'phone', possible_duplicates.phone,
            'email', possible_duplicates.email)),
        possible_duplicates.exclude_id) d;
$$;

ALTER FUNCTION "public"."possible_duplicates"("full_name" "text", "phone" "text", "email" "text", "exclude_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."possible_duplicates_many"("candidates" "jsonb", "exclude_id" "uuid" DEFAULT NULL::"uuid") RETURNS TABLE("candidate" integer, "id" "uuid", "full_name" "text", "matches" "text"[])
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO ''
    AS $$
#variable_conflict use_column
begin
    if not (select public.has_permission('members.manage')) then
        raise exception 'You cannot check for duplicates' using errcode = '42501';
    end if;
    if jsonb_typeof(candidates) is distinct from 'array' or jsonb_array_length(candidates) > 2000 then
        raise exception 'Give at most 2000 candidates as a JSON array' using errcode = '22023';
    end if;
    return query
        with c as (
            select (ord - 1)::int as candidate,
                nullif(regexp_replace(btrim(public.immutable_unaccent(x ->> 'full_name')), '\s+', ' ', 'g'), '') as name_key,
                public.normalize_phone(x ->> 'phone') as phone_key,
                nullif(lower(btrim(x ->> 'email')), '') as email_key
            from jsonb_array_elements(candidates) with ordinality as e (x, ord)
        ),
        hits as (
            select c.candidate, p.id, 'name' as match
            from c join public.people p
                on c.name_key is not null
               and regexp_replace(public.immutable_unaccent(p.full_name), '\s+', ' ', 'g') = c.name_key
            union all
            select c.candidate, p.id, 'phone'
            from c join public.people p
                on c.phone_key is not null and public.normalize_phone(p.phone) = c.phone_key
            union all
            select c.candidate, p.id, 'email'
            from c join public.people p
                on c.email_key is not null and lower(p.email::text) = c.email_key
        )
        select hits.candidate, p.id, p.full_name,
            array_agg(distinct hits.match order by hits.match)
        from hits
        join public.people p on p.id = hits.id
        where exclude_id is null or p.id <> exclude_id
        group by hits.candidate, p.id, p.full_name
        order by hits.candidate, p.full_name;
end;
$$;

ALTER FUNCTION "public"."possible_duplicates_many"("candidates" "jsonb", "exclude_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."record_transfer"("p_from_fund" "uuid", "p_from_account" "uuid", "p_to_fund" "uuid", "p_to_account" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_description" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    pair uuid := gen_random_uuid();
begin
    if not (select public.has_permission('finance.record')) then
        raise exception 'You cannot record transfers' using errcode = '42501';
    end if;
    if p_from_fund = p_to_fund and p_from_account = p_to_account then
        raise exception 'Choose a different fund or money account to move to'
            using errcode = '22023';
    end if;
    perform set_config('finance.internal', 'on', true);
    insert into public.finance_transactions
        (occurred_on, kind, fund_id, account_id, amount, description, transfer_id)
    values
        (p_occurred_on, 'transfer_out', p_from_fund, p_from_account, p_amount,
         nullif(btrim(p_description), ''), pair),
        (p_occurred_on, 'transfer_in', p_to_fund, p_to_account, p_amount,
         nullif(btrim(p_description), ''), pair);
    perform set_config('finance.internal', 'off', true);
    return pair;
end;
$$;

ALTER FUNCTION "public"."record_transfer"("p_from_fund" "uuid", "p_from_account" "uuid", "p_to_fund" "uuid", "p_to_account" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_description" "text") OWNER TO "postgres";

COMMENT ON FUNCTION "public"."record_transfer"("p_from_fund" "uuid", "p_from_account" "uuid", "p_to_fund" "uuid", "p_to_account" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_description" "text") IS 'A transfer between funds and/or money accounts: a matching pair of rows (006 US4).';

CREATE OR REPLACE FUNCTION "public"."review_expense_request"("p_id" "uuid", "p_approve" boolean, "p_reason" "text", "p_version" integer) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    target public.expense_requests%rowtype;
begin
    if not (select public.has_permission('expense_requests.review')) then
        raise exception 'You cannot review expense requests' using errcode = '42501';
    end if;
    select * into target from public.expense_requests r where r.id = p_id for update;
    if not found then
        raise exception 'Request not found' using errcode = 'P0002';
    end if;
    if target.requested_by = auth.uid() then
        raise exception 'Someone else must review your request' using errcode = '42501';
    end if;
    if target.status <> 'pending' then
        raise exception 'This request is no longer pending' using errcode = '55000';
    end if;
    if target.version <> p_version then
        raise exception 'This request changed: reload it' using errcode = '40001';
    end if;
    if not p_approve and nullif(btrim(p_reason), '') is null then
        raise exception 'Give a reason' using errcode = '22023';
    end if;
    perform set_config('finance.internal', 'on', true);
    update public.expense_requests
    set status = case when p_approve then 'approved' else 'rejected' end,
        reviewed_by = auth.uid(), reviewed_at = now(),
        reject_reason = case when p_approve then null else btrim(p_reason) end
    where id = p_id;
    perform set_config('finance.internal', 'off', true);
end;
$$;

ALTER FUNCTION "public"."review_expense_request"("p_id" "uuid", "p_approve" boolean, "p_reason" "text", "p_version" integer) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."search_people"("query" "text" DEFAULT NULL::"text", "faith" "text" DEFAULT NULL::"text", "activity" "text" DEFAULT NULL::"text", "group_id" "uuid" DEFAULT NULL::"uuid", "gender" "text" DEFAULT NULL::"text", "unconfirmed" boolean DEFAULT false, "include_inactive" boolean DEFAULT false, "page" integer DEFAULT 1, "page_size" integer DEFAULT 25) RETURNS TABLE("id" "uuid", "full_name" "text", "other_name" "text", "gender" "text", "birth_date" "date", "phone" "text", "email" "text", "faith" "text", "activity" "text", "consent_on" "date", "groups" "jsonb", "total_count" bigint)
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
    with terms as (
        select coalesce(array_agg('%' || term || '%'), '{}') as patterns
        from unnest(public.search_terms(search_people.query)) as term
    ),
    size as (
        select least(greatest(coalesce(search_people.page_size, 25), 1), 100) as n
    ),
    matched as (
        select p.*, count(*) over () as total
        from public.people p, terms
        where p.search_text like all (terms.patterns)
          and (search_people.faith is null or p.faith = search_people.faith)
          and (case
                 when search_people.activity is not null then p.activity = search_people.activity
                 when search_people.include_inactive then true
                 else p.activity = 'active'
               end)
          and (search_people.gender is null or p.gender = search_people.gender)
          and (not coalesce(search_people.unconfirmed, false) or p.consent_on is null)
          and (search_people.group_id is null or exists (
                select 1 from public.group_members m
                where m.person_id = p.id and m.group_id = search_people.group_id
                  and m.ended_on is null))
        order by public.immutable_unaccent(p.full_name), p.id
        limit (select n from size)
        offset (greatest(coalesce(search_people.page, 1), 1) - 1) * (select n from size)
    )
    select m.id, m.full_name, m.other_name, m.gender, m.birth_date, m.phone, m.email::text,
        m.faith, m.activity, m.consent_on,
        coalesce((
            select jsonb_agg(jsonb_build_object(
                    'id', g.id, 'name_en', g.name_en, 'name_vi', g.name_vi, 'role', gm.role)
                order by g.kind, g.name_en)
            from public.group_members gm
            join public.groups g on g.id = gm.group_id
            where gm.person_id = m.id and gm.ended_on is null
        ), '[]'::jsonb),
        m.total
    from matched m
    order by public.immutable_unaccent(m.full_name), m.id;
$$;

ALTER FUNCTION "public"."search_people"("query" "text", "faith" "text", "activity" "text", "group_id" "uuid", "gender" "text", "unconfirmed" boolean, "include_inactive" boolean, "page" integer, "page_size" integer) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."search_terms"("query" "text") RETURNS "text"[]
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    SET "search_path" TO ''
    AS $$
    select coalesce(array_agg(
        replace(replace(replace(
            regexp_replace(term, '^\+84', '0'),
            '\', '\\'), '%', '\%'), '_', '\_')
        order by ord), '{}')
    from regexp_split_to_table(public.immutable_unaccent(coalesce(query, '')), '\s+')
        with ordinality as t (term, ord)
    where term <> '';
$$;

ALTER FUNCTION "public"."search_terms"("query" "text") OWNER TO "postgres";

COMMENT ON FUNCTION "public"."search_terms"("query" "text") IS 'Split a search box value into accent-free LIKE terms (wildcards escaped).';

CREATE OR REPLACE FUNCTION "public"."set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    new.updated_at := now();
    return new;
end;
$$;

ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";

COMMENT ON FUNCTION "public"."set_updated_at"() IS 'Trigger function: sets updated_at to now() on update. Attach with a BEFORE UPDATE trigger.';

CREATE OR REPLACE FUNCTION "public"."submit_expense_request"("p_purpose" "text", "p_amount_estimate" bigint, "p_group_id" "uuid" DEFAULT NULL::"uuid") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    new_id uuid;
begin
    if not (select public.has_permission('expense_requests.create')) then
        raise exception 'You cannot send expense requests' using errcode = '42501';
    end if;
    if nullif(btrim(p_purpose), '') is null then
        raise exception 'Say what the money is for' using errcode = '22023';
    end if;
    perform set_config('finance.internal', 'on', true);
    insert into public.expense_requests (requested_by, group_id, purpose, amount_estimate)
    values (auth.uid(), p_group_id, btrim(p_purpose), p_amount_estimate)
    returning id into new_id;
    perform set_config('finance.internal', 'off', true);
    return new_id;
end;
$$;

ALTER FUNCTION "public"."submit_expense_request"("p_purpose" "text", "p_amount_estimate" bigint, "p_group_id" "uuid") OWNER TO "postgres";

COMMENT ON FUNCTION "public"."submit_expense_request"("p_purpose" "text", "p_amount_estimate" bigint, "p_group_id" "uuid") IS 'Send an expense request (006 US7).';

CREATE OR REPLACE FUNCTION "public"."unlinked_accounts"() RETURNS TABLE("id" "uuid", "full_name" "text", "status" "text")
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
    if not (select public.has_permission('users.manage')) then
        raise exception 'You cannot list accounts' using errcode = '42501';
    end if;
    return query
        select a.id, a.full_name, a.status
        from public.profiles a
        where not exists (select 1 from public.people p where p.profile_id = a.id)
        order by a.full_name, a.id;
end;
$$;

ALTER FUNCTION "public"."unlinked_accounts"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."update_my_person"("p_values" "jsonb", "p_version" integer) RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $_$
declare
    me uuid := public.my_person_id();
    target public.people%rowtype;
    candidate public.people%rowtype;
    field text;
    value jsonb;
    new_value text;
    new_values jsonb := '{}'::jsonb;
    result int;
begin
    if not exists (
        select 1 from public.profiles pr
        where pr.id = (select auth.uid()) and pr.status = 'active'
    ) then
        raise exception 'Only active users edit their details' using errcode = '42501';
    end if;
    if me is null then
        raise exception 'Your account is not linked to a person record' using errcode = 'P0002';
    end if;
    if p_values is null or jsonb_typeof(p_values) <> 'object' then
        raise exception 'Values must be an object' using errcode = '22023';
    end if;

    select * into target from public.people p where p.id = me for update;
    if p_version is null or p_version <> target.version then
        raise exception 'The record changed since the form was opened' using errcode = '40001';
    end if;

    for field, value in select * from jsonb_each(p_values) loop
        if field not in ('full_name', 'other_name', 'gender', 'birth_date', 'phone', 'email',
                         'address') then
            raise exception 'Field % cannot be changed here', field using errcode = '22023';
        end if;
        if jsonb_typeof(value) not in ('string', 'null') then
            raise exception 'Field % must be text', field using errcode = '22023';
        end if;
        new_value := nullif(btrim(value #>> '{}'), '');
        if new_value is distinct from to_jsonb(target) ->> field then
            new_values := new_values || jsonb_build_object(field, new_value);
        end if;
    end loop;
    if new_values = '{}'::jsonb then
        return target.version;
    end if;

    -- Same checks as the people table, so the error is clear.
    candidate := jsonb_populate_record(target, new_values);
    if candidate.full_name is null
       or char_length(btrim(candidate.full_name)) not between 2 and 120
       or char_length(candidate.other_name) > 120
       or candidate.gender not in ('male', 'female')
       or candidate.birth_date <= date '1900-01-01'
       or candidate.birth_date > current_date
       or char_length(candidate.phone) > 30
       or candidate.email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
       or char_length(candidate.address) > 300 then
        raise exception 'A value does not fit the record' using errcode = '23514';
    end if;

    update public.people p set
        full_name = candidate.full_name,
        other_name = candidate.other_name,
        gender = candidate.gender,
        birth_date = candidate.birth_date,
        phone = candidate.phone,
        email = candidate.email,
        address = candidate.address
    where p.id = me
    returning p.version into result;
    return result;
end;
$_$;

ALTER FUNCTION "public"."update_my_person"("p_values" "jsonb", "p_version" integer) OWNER TO "postgres";

COMMENT ON FUNCTION "public"."update_my_person"("p_values" "jsonb", "p_version" integer) IS 'The signed-in user edits the basic details of their own person record (004 US14, plan D29): name, other name, gender, birth date, phone, email, address. Returns the new version; 40001 when the form is stale.';

CREATE OR REPLACE FUNCTION "public"."removing_user"() RETURNS boolean
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
    select coalesce(current_setting('users.removing', true), '') = 'on';
$$;

ALTER FUNCTION "public"."removing_user"() OWNER TO "postgres";

COMMENT ON FUNCTION "public"."removing_user"() IS 'True inside remove_user(): triggers let ON DELETE SET NULL clear who-columns.';

CREATE OR REPLACE FUNCTION "public"."remove_user"("p_user_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
    if not (select public.has_permission('users.manage')) then
        raise exception 'You cannot remove users' using errcode = '42501';
    end if;
    if p_user_id = (select auth.uid()) then
        raise exception 'You cannot remove yourself' using errcode = '42501';
    end if;
    if not exists (select 1 from public.profiles p where p.id = p_user_id) then
        raise exception 'User not found' using errcode = 'P0002';
    end if;
    -- Deleting the Auth account deletes the profile, its responsibilities, sessions and
    -- refresh tokens (cascade); records they made keep a NULL author ("a former user").
    -- The audit log keeps the profile row and who removed it. The last user manager
    -- cannot be removed (ensure_user_manager_remains, at commit).
    perform set_config('users.removing', 'on', true);
    delete from auth.users u where u.id = p_user_id;
    perform set_config('users.removing', 'off', true);
end;
$$;

ALTER FUNCTION "public"."remove_user"("p_user_id" "uuid") OWNER TO "postgres";

COMMENT ON FUNCTION "public"."remove_user"("p_user_id" "uuid") IS 'Removes a user from the admin (users.manage): deletes the Auth account. To come back they are invited again.';

CREATE OR REPLACE FUNCTION "public"."sync_profile_email"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
    -- A confirmed email change (Personal information) moves the sign-in address; the
    -- profile keeps a copy of it (profiles.email). Audit: profiles has its own trigger.
    update public.profiles p set email = new.email
    where p.id = new.id and p.email is distinct from new.email;
    return null;
end;
$$;

ALTER FUNCTION "public"."sync_profile_email"() OWNER TO "postgres";

COMMENT ON FUNCTION "public"."sync_profile_email"() IS 'AFTER UPDATE OF email ON auth.users: copies the confirmed new email to the profile.';

CREATE OR REPLACE FUNCTION "public"."update_user_access"("target_user_id" "uuid", "new_full_name" "text", "new_position_code" "text", "new_responsibility_codes" "text"[]) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    responsibility_codes text[] := coalesce(new_responsibility_codes, '{}');
begin
    if not public.has_permission('users.manage') then
        raise exception 'You cannot manage users' using errcode = '42501';
    end if;
    if not exists (select 1 from public.profiles p where p.id = target_user_id) then
        raise exception 'User not found' using errcode = 'P0002';
    end if;
    if new_full_name is null or btrim(new_full_name) = '' or char_length(btrim(new_full_name)) > 120 then
        raise exception 'Full name is required (at most 120 characters)' using errcode = '22023';
    end if;

    -- Unchanged rows are not rewritten, so the audit log shows only real changes.
    update public.profiles
    set full_name = btrim(new_full_name), position_code = new_position_code
    where id = target_user_id
      and (full_name, position_code) is distinct from (btrim(new_full_name), new_position_code);

    insert into public.user_responsibilities (user_id, responsibility_code)
    select target_user_id, code from unnest(responsibility_codes) as code
    on conflict do nothing;
    delete from public.user_responsibilities
    where user_id = target_user_id and responsibility_code <> all (responsibility_codes);
end;
$$;

ALTER FUNCTION "public"."update_user_access"("target_user_id" "uuid", "new_full_name" "text", "new_position_code" "text", "new_responsibility_codes" "text"[]) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."void_transaction"("p_id" "uuid", "p_reason" "text", "p_version" integer) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    target public.finance_transactions%rowtype;
begin
    if not (select public.has_permission('finance.record')) then
        raise exception 'You cannot void transactions' using errcode = '42501';
    end if;
    if nullif(btrim(p_reason), '') is null then
        raise exception 'Give a reason' using errcode = '22023';
    end if;
    select * into target from public.finance_transactions t where t.id = p_id for update;
    if not found then
        raise exception 'Transaction not found' using errcode = 'P0002';
    end if;
    if target.voided_at is not null then
        raise exception 'Already voided' using errcode = '55000';
    end if;
    if target.version <> p_version then
        raise exception 'Someone changed this transaction: reload it' using errcode = '40001';
    end if;
    perform set_config('finance.internal', 'on', true);
    update public.finance_transactions t
    set voided_at = now(), voided_by = auth.uid(), void_reason = btrim(p_reason)
    where t.voided_at is null
      and (t.id = p_id
           or (target.transfer_id is not null and t.transfer_id = target.transfer_id));
    -- A paid expense request is waiting to be paid again.
    update public.expense_requests r
    set status = 'approved', transaction_id = null, paid_by = null, paid_at = null
    where r.transaction_id = target.id;
    perform set_config('finance.internal', 'off', true);
end;
$$;

ALTER FUNCTION "public"."void_transaction"("p_id" "uuid", "p_reason" "text", "p_version" integer) OWNER TO "postgres";

COMMENT ON FUNCTION "public"."void_transaction"("p_id" "uuid", "p_reason" "text", "p_version" integer) IS 'Void a transaction with a reason; a transfer is voided as a pair (006 US4).';

SET default_tablespace = '';

SET default_table_access_method = "heap";

CREATE TABLE IF NOT EXISTS "audit"."log" (
    "id" bigint NOT NULL,
    "occurred_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "actor_id" "uuid",
    "action" "text" NOT NULL,
    "table_name" "text" NOT NULL,
    "record_id" "text" NOT NULL,
    "old_data" "jsonb",
    "new_data" "jsonb",
    CONSTRAINT "log_action_check" CHECK (("action" = ANY (ARRAY['insert'::"text", 'update'::"text", 'delete'::"text", 'erase'::"text"])))
);

ALTER TABLE "audit"."log" OWNER TO "postgres";

COMMENT ON COLUMN "audit"."log"."actor_id" IS 'auth.uid() of the user who made the change; null for system changes (migrations, seed, service role).';

COMMENT ON COLUMN "audit"."log"."record_id" IS 'Primary key of the changed row; composite keys are joined with ":".';

ALTER TABLE "audit"."log" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "audit"."log_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE IF NOT EXISTS "audit"."table_permissions" (
    "table_name" "text" NOT NULL,
    "permission_code" "text" NOT NULL
);

ALTER TABLE "audit"."table_permissions" OWNER TO "postgres";

COMMENT ON TABLE "audit"."table_permissions" IS 'Extra permission needed to read audit rows of a table. Changed by migrations only.';

CREATE TABLE IF NOT EXISTS "public"."contact_rate_limit" (
    "id" bigint NOT NULL,
    "submission_id" "uuid" NOT NULL,
    "source_hash" "text" NOT NULL,
    "sent" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "contact_rate_limit_source_hash_check" CHECK ((("length"("source_hash") >= 1) AND ("length"("source_hash") <= 128)))
);

ALTER TABLE "public"."contact_rate_limit" OWNER TO "postgres";

COMMENT ON TABLE "public"."contact_rate_limit" IS 'Anti-spam counter for the contact form: hashed source, no message content. Rows older than 24 hours are deleted by contact_attempt().';

ALTER TABLE "public"."contact_rate_limit" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."contact_rate_limit_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE IF NOT EXISTS "public"."events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "slug" "text" NOT NULL,
    "title_en" "text",
    "title_vi" "text",
    "description_en" "text",
    "description_vi" "text",
    "location" "text",
    "starts_at" timestamp with time zone NOT NULL,
    "ends_at" timestamp with time zone,
    "is_public" boolean DEFAULT false NOT NULL,
    "published_at" timestamp with time zone,
    "cancelled_at" timestamp with time zone,
    "group_id" "uuid",
    "version" integer DEFAULT 1 NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "events_dates" CHECK ((("ends_at" IS NULL) OR ("ends_at" >= "starts_at"))),
    CONSTRAINT "events_description_en_check" CHECK (("char_length"("description_en") <= 5000)),
    CONSTRAINT "events_description_vi_check" CHECK (("char_length"("description_vi") <= 5000)),
    CONSTRAINT "events_has_a_title" CHECK ((COALESCE(NULLIF("btrim"("title_en"), ''::"text"), NULLIF("btrim"("title_vi"), ''::"text")) IS NOT NULL)),
    CONSTRAINT "events_location_check" CHECK (("char_length"("location") <= 200)),
    CONSTRAINT "events_public_has_no_group" CHECK ((NOT ("is_public" AND ("group_id" IS NOT NULL)))),
    CONSTRAINT "events_slug_check" CHECK ((("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::"text") AND ("char_length"("slug") <= 80))),
    CONSTRAINT "events_title_en_check" CHECK (("char_length"("title_en") <= 150)),
    CONSTRAINT "events_title_vi_check" CHECK (("char_length"("title_vi") <= 150))
);

ALTER TABLE "public"."events" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."expense_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "requested_by" "uuid",
    "group_id" "uuid",
    "purpose" "text" NOT NULL,
    "amount_estimate" bigint NOT NULL,
    "attachment_path" "text",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "reviewed_by" "uuid",
    "reviewed_at" timestamp with time zone,
    "reject_reason" "text",
    "transaction_id" "uuid",
    "paid_by" "uuid",
    "paid_at" timestamp with time zone,
    "version" integer DEFAULT 1 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "expense_requests_amount_estimate_check" CHECK ((("amount_estimate" > 0) AND ("amount_estimate" <= '100000000000'::bigint))),
    CONSTRAINT "expense_requests_attachment" CHECK ((("attachment_path" IS NULL) OR (("attachment_path" ~ '^expense-requests/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png)$'::"text") AND ("split_part"("attachment_path", '/'::"text", 2) = ("id")::"text")))),
    CONSTRAINT "expense_requests_not_own" CHECK (("reviewed_by" <> "requested_by")),
    CONSTRAINT "expense_requests_purpose_check" CHECK ((("char_length"("btrim"("purpose")) >= 1) AND ("char_length"("btrim"("purpose")) <= 500))),
    CONSTRAINT "expense_requests_reject_reason_check" CHECK (("char_length"("reject_reason") <= 500)),
    CONSTRAINT "expense_requests_status" CHECK (((("status" = ANY (ARRAY['pending'::"text", 'cancelled'::"text"])) AND ("reviewed_at" IS NULL) AND ("transaction_id" IS NULL) AND ("paid_at" IS NULL)) OR (("status" = 'approved'::"text") AND ("reviewed_at" IS NOT NULL) AND ("reject_reason" IS NULL) AND ("transaction_id" IS NULL) AND ("paid_at" IS NULL)) OR (("status" = 'rejected'::"text") AND ("reviewed_at" IS NOT NULL) AND (NULLIF("btrim"("reject_reason"), ''::"text") IS NOT NULL) AND ("transaction_id" IS NULL)) OR (("status" = 'paid'::"text") AND ("reviewed_at" IS NOT NULL) AND ("reject_reason" IS NULL) AND ("transaction_id" IS NOT NULL) AND ("paid_at" IS NOT NULL)))),
    CONSTRAINT "expense_requests_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text", 'cancelled'::"text", 'paid'::"text"])))
);

ALTER TABLE "public"."expense_requests" OWNER TO "postgres";

COMMENT ON TABLE "public"."expense_requests" IS 'Requests to buy what a ministry or small group needs (006 US7).';

CREATE TABLE IF NOT EXISTS "public"."finance_categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "direction" "text" NOT NULL,
    "name_en" "text",
    "name_vi" "text",
    "sort_order" integer DEFAULT 0 NOT NULL,
    "archived_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "finance_categories_direction_check" CHECK (("direction" = ANY (ARRAY['income'::"text", 'expense'::"text"]))),
    CONSTRAINT "finance_categories_has_a_name" CHECK ((COALESCE(NULLIF("btrim"("name_en"), ''::"text"), NULLIF("btrim"("name_vi"), ''::"text")) IS NOT NULL)),
    CONSTRAINT "finance_categories_name_en_check" CHECK (("char_length"("name_en") <= 80)),
    CONSTRAINT "finance_categories_name_vi_check" CHECK (("char_length"("name_vi") <= 80))
);

ALTER TABLE "public"."finance_categories" OWNER TO "postgres";

COMMENT ON TABLE "public"."finance_categories" IS 'Income and expense categories for reports; managed by the Treasurer (006 US1).';

CREATE TABLE IF NOT EXISTS "public"."finance_transactions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "occurred_on" "date" NOT NULL,
    "kind" "text" NOT NULL,
    "fund_id" "uuid" NOT NULL,
    "account_id" "uuid" NOT NULL,
    "amount" bigint NOT NULL,
    "description" "text",
    "category_id" "uuid",
    "donor_person_id" "uuid",
    "transfer_id" "uuid",
    "voided_at" timestamp with time zone,
    "voided_by" "uuid",
    "void_reason" "text",
    "version" integer DEFAULT 1 NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "attachment_path" "text",
    CONSTRAINT "finance_transactions_amount_check" CHECK ((("amount" > 0) AND ("amount" <= '100000000000'::bigint))),
    CONSTRAINT "finance_transactions_attachment_folder" CHECK ((("attachment_path" IS NULL) OR ("split_part"("attachment_path", '/'::"text", 2) = ("id")::"text"))),
    CONSTRAINT "finance_transactions_attachment_path_check" CHECK (("attachment_path" ~ '^transactions/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png)$'::"text")),
    CONSTRAINT "finance_transactions_category" CHECK ((("category_id" IS NULL) OR ("kind" = ANY (ARRAY['income'::"text", 'expense'::"text"])))),
    CONSTRAINT "finance_transactions_description_check" CHECK (("char_length"("description") <= 500)),
    CONSTRAINT "finance_transactions_donor" CHECK ((("donor_person_id" IS NULL) OR ("kind" = 'income'::"text"))),
    CONSTRAINT "finance_transactions_kind_check" CHECK (("kind" = ANY (ARRAY['income'::"text", 'expense'::"text", 'opening'::"text", 'transfer_out'::"text", 'transfer_in'::"text"]))),
    CONSTRAINT "finance_transactions_transfer" CHECK ((("kind" = ANY (ARRAY['transfer_out'::"text", 'transfer_in'::"text"])) = ("transfer_id" IS NOT NULL))),
    CONSTRAINT "finance_transactions_void" CHECK (((("voided_at" IS NULL) AND ("voided_by" IS NULL) AND ("void_reason" IS NULL)) OR (("voided_at" IS NOT NULL) AND (NULLIF("btrim"("void_reason"), ''::"text") IS NOT NULL)))),
    CONSTRAINT "finance_transactions_void_reason_check" CHECK (("char_length"("void_reason") <= 500))
);

ALTER TABLE "public"."finance_transactions" OWNER TO "postgres";

COMMENT ON TABLE "public"."finance_transactions" IS 'The ledger: one row per income, expense, opening balance or half of a transfer. Never deleted; voided rows stay and do not count (006 US4).';

CREATE TABLE IF NOT EXISTS "public"."funds" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name_en" "text",
    "name_vi" "text",
    "description_en" "text",
    "description_vi" "text",
    "receives_offerings" boolean DEFAULT false NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "archived_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "funds_description_en_check" CHECK (("char_length"("description_en") <= 500)),
    CONSTRAINT "funds_description_vi_check" CHECK (("char_length"("description_vi") <= 500)),
    CONSTRAINT "funds_has_a_name" CHECK ((COALESCE(NULLIF("btrim"("name_en"), ''::"text"), NULLIF("btrim"("name_vi"), ''::"text")) IS NOT NULL)),
    CONSTRAINT "funds_name_en_check" CHECK (("char_length"("name_en") <= 80)),
    CONSTRAINT "funds_name_vi_check" CHECK (("char_length"("name_vi") <= 80))
);

ALTER TABLE "public"."funds" OWNER TO "postgres";

COMMENT ON TABLE "public"."funds" IS 'Funds: configuration, never deleted, archived instead (006 US1).';

CREATE TABLE IF NOT EXISTS "public"."group_members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "person_id" "uuid" NOT NULL,
    "role" "text" NOT NULL,
    "started_on" "date" DEFAULT CURRENT_DATE NOT NULL,
    "ended_on" "date",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "group_members_dates" CHECK ((("ended_on" IS NULL) OR ("ended_on" >= "started_on"))),
    CONSTRAINT "group_members_role_check" CHECK (("role" = ANY (ARRAY['lead'::"text", 'deputy'::"text", 'member'::"text"])))
);

ALTER TABLE "public"."group_members" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."groups" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "kind" "text" NOT NULL,
    "name_en" "text",
    "name_vi" "text",
    "description" "text",
    "archived_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "meeting_weekday" smallint,
    "meeting_start" time without time zone,
    "meeting_end" time without time zone,
    CONSTRAINT "groups_description_check" CHECK (("char_length"("description") <= 1000)),
    CONSTRAINT "groups_has_a_name" CHECK ((COALESCE(NULLIF("btrim"("name_en"), ''::"text"), NULLIF("btrim"("name_vi"), ''::"text")) IS NOT NULL)),
    CONSTRAINT "groups_kind_check" CHECK (("kind" = ANY (ARRAY['ministry'::"text", 'small_group'::"text"]))),
    CONSTRAINT "groups_meeting_time" CHECK (((("meeting_weekday" IS NULL) AND ("meeting_start" IS NULL) AND ("meeting_end" IS NULL)) OR (("meeting_weekday" IS NOT NULL) AND ("meeting_start" IS NOT NULL) AND ("meeting_end" IS NOT NULL) AND ("meeting_end" > "meeting_start")))),
    CONSTRAINT "groups_meeting_weekday" CHECK ((("meeting_weekday" >= 1) AND ("meeting_weekday" <= 7))),
    CONSTRAINT "groups_name_en_check" CHECK (("char_length"("name_en") <= 80)),
    CONSTRAINT "groups_name_vi_check" CHECK (("char_length"("name_vi") <= 80))
);

ALTER TABLE "public"."groups" OWNER TO "postgres";

COMMENT ON COLUMN "public"."groups"."meeting_weekday" IS 'Departments: the day they meet, ISO (1 = Monday … 7 = Sunday). Null: not set.';

CREATE TABLE IF NOT EXISTS "public"."money_accounts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "kind" "text" NOT NULL,
    "name" "text" NOT NULL,
    "bank_name" "text",
    "account_last4" "text",
    "sort_order" integer DEFAULT 0 NOT NULL,
    "archived_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "money_accounts_account_last4_check" CHECK (("account_last4" ~ '^[0-9]{4}$'::"text")),
    CONSTRAINT "money_accounts_bank_details" CHECK (((("kind" = 'bank'::"text") AND (NULLIF("btrim"("bank_name"), ''::"text") IS NOT NULL) AND ("account_last4" IS NOT NULL)) OR (("kind" = 'cash'::"text") AND ("bank_name" IS NULL) AND ("account_last4" IS NULL)))),
    CONSTRAINT "money_accounts_bank_name_check" CHECK (("char_length"("bank_name") <= 80)),
    CONSTRAINT "money_accounts_kind_check" CHECK (("kind" = ANY (ARRAY['cash'::"text", 'bank'::"text"]))),
    CONSTRAINT "money_accounts_name_check" CHECK ((("char_length"("btrim"("name")) >= 1) AND ("char_length"("btrim"("name")) <= 80)))
);

ALTER TABLE "public"."money_accounts" OWNER TO "postgres";

COMMENT ON TABLE "public"."money_accounts" IS 'Where money is: cash or a bank account (bank name and last four digits only).';

CREATE TABLE IF NOT EXISTS "public"."people" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "full_name" "text" NOT NULL,
    "other_name" "text",
    "gender" "text",
    "birth_date" "date",
    "phone" "text",
    "email" "extensions"."citext",
    "address" "text",
    "faith" "text" NOT NULL,
    "activity" "text" DEFAULT 'active'::"text" NOT NULL,
    "note" "text",
    "consent_on" "date",
    "profile_id" "uuid",
    "search_text" "text" DEFAULT ''::"text" NOT NULL,
    "version" integer DEFAULT 1 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "people_activity_check" CHECK (("activity" = ANY (ARRAY['active'::"text", 'moved_away'::"text", 'deceased'::"text"]))),
    CONSTRAINT "people_address_check" CHECK (("char_length"("address") <= 300)),
    CONSTRAINT "people_birth_date_check" CHECK (("birth_date" > '1900-01-01'::"date")),
    CONSTRAINT "people_email_check" CHECK (("email" OPERATOR("extensions".~) '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'::"extensions"."citext")),
    CONSTRAINT "people_faith_check" CHECK (("faith" = ANY (ARRAY['believer'::"text", 'non_believer'::"text"]))),
    CONSTRAINT "people_full_name_check" CHECK ((("char_length"("btrim"("full_name")) >= 2) AND ("char_length"("btrim"("full_name")) <= 120))),
    CONSTRAINT "people_gender_check" CHECK (("gender" = ANY (ARRAY['male'::"text", 'female'::"text"]))),
    CONSTRAINT "people_note_check" CHECK (("char_length"("note") <= 2000)),
    CONSTRAINT "people_other_name_check" CHECK (("char_length"("other_name") <= 120)),
    CONSTRAINT "people_phone_check" CHECK (("char_length"("phone") <= 30))
);

ALTER TABLE "public"."people" OWNER TO "postgres";

COMMENT ON COLUMN "public"."people"."search_text" IS 'Accent-free, lower-case name, other name, email and phone digits. Set by trigger.';

CREATE TABLE IF NOT EXISTS "public"."permissions" (
    "code" "text" NOT NULL,
    "description" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "permissions_code_check" CHECK (("code" ~ '^[a-z][a-z_]*\.[a-z][a-z_]*$'::"text"))
);

ALTER TABLE "public"."permissions" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."position_permissions" (
    "position_code" "text" NOT NULL,
    "permission_code" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE "public"."position_permissions" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."positions" (
    "code" "text" NOT NULL,
    "name_en" "text" NOT NULL,
    "name_vi" "text" NOT NULL,
    "sort_order" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "positions_code_check" CHECK (("code" ~ '^[a-z][a-z_]*$'::"text"))
);

ALTER TABLE "public"."positions" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "full_name" "text" NOT NULL,
    "email" "extensions"."citext" NOT NULL,
    "position_code" "text" NOT NULL,
    "locale" "text" DEFAULT 'en'::"text" NOT NULL,
    "status" "text" DEFAULT 'invited'::"text" NOT NULL,
    "invited_by" "uuid",
    "invited_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "activated_at" timestamp with time zone,
    "avatar_path" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "profiles_avatar_path_check" CHECK ((("avatar_path" IS NULL) OR ("avatar_path" ~ (('^'::"text" || ("id")::"text") || '/[0-9a-f-]{36}\.jpg$'::"text")))),
    CONSTRAINT "profiles_full_name_check" CHECK (("length"(TRIM(BOTH FROM "full_name")) > 0)),
    CONSTRAINT "profiles_locale_check" CHECK (("locale" = ANY (ARRAY['en'::"text", 'vi'::"text"]))),
    CONSTRAINT "profiles_status_check" CHECK (("status" = ANY (ARRAY['invited'::"text", 'active'::"text"])))
);

ALTER TABLE "public"."profiles" OWNER TO "postgres";

COMMENT ON COLUMN "public"."profiles"."email" IS 'Copied from auth.users.email.';

COMMENT ON COLUMN "public"."profiles"."avatar_path" IS 'My photo in the avatars bucket: <profile id>/<uuid>.jpg. Set by the user themselves.';

COMMENT ON COLUMN "public"."profiles"."status" IS 'invited → active (first sign-in). Removing a user deletes the account (remove_user()). Only active users have permissions.';

CREATE TABLE IF NOT EXISTS "public"."responsibilities" (
    "code" "text" NOT NULL,
    "name_en" "text" NOT NULL,
    "name_vi" "text" NOT NULL,
    "sort_order" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "responsibilities_code_check" CHECK (("code" ~ '^[a-z][a-z_]*$'::"text"))
);

ALTER TABLE "public"."responsibilities" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."responsibility_permissions" (
    "responsibility_code" "text" NOT NULL,
    "permission_code" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE "public"."responsibility_permissions" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."user_responsibilities" (
    "user_id" "uuid" NOT NULL,
    "responsibility_code" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE "public"."user_responsibilities" OWNER TO "postgres";

ALTER TABLE ONLY "audit"."log"
    ADD CONSTRAINT "log_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "audit"."table_permissions"
    ADD CONSTRAINT "table_permissions_pkey" PRIMARY KEY ("table_name");

ALTER TABLE ONLY "public"."contact_rate_limit"
    ADD CONSTRAINT "contact_rate_limit_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."contact_rate_limit"
    ADD CONSTRAINT "contact_rate_limit_submission_id_key" UNIQUE ("submission_id");

ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_slug_key" UNIQUE ("slug");

ALTER TABLE ONLY "public"."expense_requests"
    ADD CONSTRAINT "expense_requests_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."finance_categories"
    ADD CONSTRAINT "finance_categories_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."finance_transactions"
    ADD CONSTRAINT "finance_transactions_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."funds"
    ADD CONSTRAINT "funds_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."group_members"
    ADD CONSTRAINT "group_members_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."groups"
    ADD CONSTRAINT "groups_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."money_accounts"
    ADD CONSTRAINT "money_accounts_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."people"
    ADD CONSTRAINT "people_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."people"
    ADD CONSTRAINT "people_profile_id_key" UNIQUE ("profile_id");

ALTER TABLE ONLY "public"."permissions"
    ADD CONSTRAINT "permissions_pkey" PRIMARY KEY ("code");

ALTER TABLE ONLY "public"."position_permissions"
    ADD CONSTRAINT "position_permissions_pkey" PRIMARY KEY ("position_code", "permission_code");

ALTER TABLE ONLY "public"."positions"
    ADD CONSTRAINT "positions_pkey" PRIMARY KEY ("code");

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_email_key" UNIQUE ("email");

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."responsibilities"
    ADD CONSTRAINT "responsibilities_pkey" PRIMARY KEY ("code");

ALTER TABLE ONLY "public"."responsibility_permissions"
    ADD CONSTRAINT "responsibility_permissions_pkey" PRIMARY KEY ("responsibility_code", "permission_code");

ALTER TABLE ONLY "public"."user_responsibilities"
    ADD CONSTRAINT "user_responsibilities_pkey" PRIMARY KEY ("user_id", "responsibility_code");

CREATE INDEX "log_actor_id_idx" ON "audit"."log" USING "btree" ("actor_id");

CREATE INDEX "log_occurred_at_idx" ON "audit"."log" USING "btree" ("occurred_at" DESC);

CREATE INDEX "log_table_name_idx" ON "audit"."log" USING "btree" ("table_name");

CREATE INDEX "contact_rate_limit_created_idx" ON "public"."contact_rate_limit" USING "btree" ("created_at");

CREATE INDEX "contact_rate_limit_source_idx" ON "public"."contact_rate_limit" USING "btree" ("source_hash", "created_at");

CREATE INDEX "events_group_idx" ON "public"."events" USING "btree" ("group_id");

CREATE INDEX "events_starts_idx" ON "public"."events" USING "btree" ("starts_at");

CREATE INDEX "expense_requests_group_idx" ON "public"."expense_requests" USING "btree" ("group_id");

CREATE INDEX "expense_requests_paid_by_idx" ON "public"."expense_requests" USING "btree" ("paid_by");

CREATE INDEX "expense_requests_requested_by_idx" ON "public"."expense_requests" USING "btree" ("requested_by");

CREATE INDEX "expense_requests_reviewed_by_idx" ON "public"."expense_requests" USING "btree" ("reviewed_by");

CREATE INDEX "expense_requests_status_idx" ON "public"."expense_requests" USING "btree" ("status", "created_at");

CREATE UNIQUE INDEX "expense_requests_transaction_idx" ON "public"."expense_requests" USING "btree" ("transaction_id");

CREATE INDEX "finance_transactions_account_idx" ON "public"."finance_transactions" USING "btree" ("account_id", "occurred_on");

CREATE INDEX "finance_transactions_category_idx" ON "public"."finance_transactions" USING "btree" ("category_id");

CREATE INDEX "finance_transactions_created_by_idx" ON "public"."finance_transactions" USING "btree" ("created_by");

CREATE INDEX "finance_transactions_date_idx" ON "public"."finance_transactions" USING "btree" ("occurred_on");

CREATE INDEX "finance_transactions_donor_idx" ON "public"."finance_transactions" USING "btree" ("donor_person_id");

CREATE INDEX "finance_transactions_fund_idx" ON "public"."finance_transactions" USING "btree" ("fund_id", "occurred_on");

CREATE INDEX "finance_transactions_transfer_idx" ON "public"."finance_transactions" USING "btree" ("transfer_id");

CREATE INDEX "finance_transactions_voided_by_idx" ON "public"."finance_transactions" USING "btree" ("voided_by");

CREATE UNIQUE INDEX "funds_one_offering_fund" ON "public"."funds" USING "btree" ("receives_offerings") WHERE ("receives_offerings" AND ("archived_at" IS NULL));

CREATE UNIQUE INDEX "group_members_current_idx" ON "public"."group_members" USING "btree" ("group_id", "person_id") WHERE ("ended_on" IS NULL);

CREATE INDEX "group_members_person_idx" ON "public"."group_members" USING "btree" ("person_id") WHERE ("ended_on" IS NULL);

CREATE INDEX "people_activity_idx" ON "public"."people" USING "btree" ("activity");

CREATE INDEX "people_email_idx" ON "public"."people" USING "btree" ("email");

CREATE INDEX "people_full_name_idx" ON "public"."people" USING "btree" ("public"."immutable_unaccent"("full_name"));

CREATE INDEX "people_phone_idx" ON "public"."people" USING "btree" ("public"."normalize_phone"("phone"));

CREATE INDEX "people_search_text_idx" ON "public"."people" USING "gin" ("search_text" "extensions"."gin_trgm_ops");

CREATE INDEX "position_permissions_permission_idx" ON "public"."position_permissions" USING "btree" ("permission_code");

CREATE INDEX "profiles_invited_by_idx" ON "public"."profiles" USING "btree" ("invited_by");

CREATE INDEX "profiles_position_code_idx" ON "public"."profiles" USING "btree" ("position_code");

CREATE INDEX "responsibility_permissions_permission_idx" ON "public"."responsibility_permissions" USING "btree" ("permission_code");

CREATE INDEX "user_responsibilities_code_idx" ON "public"."user_responsibilities" USING "btree" ("responsibility_code");

CREATE OR REPLACE TRIGGER "prevent_truncate" BEFORE TRUNCATE ON "audit"."log" FOR EACH STATEMENT EXECUTE FUNCTION "audit"."prevent_change"();

CREATE OR REPLACE TRIGGER "prevent_update_delete" BEFORE DELETE OR UPDATE ON "audit"."log" FOR EACH ROW EXECUTE FUNCTION "audit"."prevent_change"();

CREATE OR REPLACE TRIGGER "sync_profile_email" AFTER UPDATE OF "email" ON "auth"."users" FOR EACH ROW EXECUTE FUNCTION "public"."sync_profile_email"();

CREATE OR REPLACE TRIGGER "audit" AFTER INSERT OR DELETE OR UPDATE ON "public"."expense_requests" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"();

CREATE OR REPLACE TRIGGER "audit" AFTER INSERT OR DELETE OR UPDATE ON "public"."finance_categories" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"();

CREATE OR REPLACE TRIGGER "audit" AFTER INSERT OR DELETE OR UPDATE ON "public"."finance_transactions" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"();

CREATE OR REPLACE TRIGGER "audit" AFTER INSERT OR DELETE OR UPDATE ON "public"."funds" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"();

CREATE OR REPLACE TRIGGER "audit" AFTER INSERT OR DELETE OR UPDATE ON "public"."group_members" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"();

CREATE OR REPLACE TRIGGER "audit" AFTER INSERT OR DELETE OR UPDATE ON "public"."groups" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"();

CREATE OR REPLACE TRIGGER "audit" AFTER INSERT OR DELETE OR UPDATE ON "public"."money_accounts" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"();

CREATE OR REPLACE TRIGGER "audit" AFTER INSERT OR DELETE OR UPDATE ON "public"."people" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"();

CREATE OR REPLACE TRIGGER "audit" AFTER INSERT OR DELETE OR UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"();

CREATE OR REPLACE TRIGGER "audit" AFTER INSERT OR DELETE OR UPDATE ON "public"."user_responsibilities" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"('user_id', 'responsibility_code');

CREATE OR REPLACE TRIGGER "audit_events" AFTER INSERT OR DELETE OR UPDATE ON "public"."events" FOR EACH ROW EXECUTE FUNCTION "audit"."log_change"();

CREATE CONSTRAINT TRIGGER "ensure_user_manager_remains" AFTER DELETE OR UPDATE ON "public"."profiles" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "public"."ensure_user_manager_remains"();

CREATE CONSTRAINT TRIGGER "ensure_user_manager_remains" AFTER DELETE OR UPDATE ON "public"."user_responsibilities" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "public"."ensure_user_manager_remains"();

CREATE OR REPLACE TRIGGER "events_before_write" BEFORE INSERT OR UPDATE ON "public"."events" FOR EACH ROW EXECUTE FUNCTION "public"."events_before_write"();

CREATE OR REPLACE TRIGGER "expense_requests_before_write" BEFORE INSERT OR UPDATE ON "public"."expense_requests" FOR EACH ROW EXECUTE FUNCTION "public"."expense_requests_before_write"();

CREATE OR REPLACE TRIGGER "finance_before_write" BEFORE INSERT OR UPDATE ON "public"."finance_transactions" FOR EACH ROW EXECUTE FUNCTION "public"."finance_before_write"();

CREATE OR REPLACE TRIGGER "finance_no_delete" BEFORE DELETE ON "public"."expense_requests" FOR EACH ROW EXECUTE FUNCTION "public"."finance_no_delete"();

CREATE OR REPLACE TRIGGER "finance_no_delete" BEFORE DELETE ON "public"."finance_categories" FOR EACH ROW EXECUTE FUNCTION "public"."finance_no_delete"();

CREATE OR REPLACE TRIGGER "finance_no_delete" BEFORE DELETE ON "public"."finance_transactions" FOR EACH ROW EXECUTE FUNCTION "public"."finance_no_delete"();

CREATE OR REPLACE TRIGGER "finance_no_delete" BEFORE DELETE ON "public"."funds" FOR EACH ROW EXECUTE FUNCTION "public"."finance_no_delete"();

CREATE OR REPLACE TRIGGER "finance_no_delete" BEFORE DELETE ON "public"."money_accounts" FOR EACH ROW EXECUTE FUNCTION "public"."finance_no_delete"();

CREATE OR REPLACE TRIGGER "finance_transactions_guard" BEFORE INSERT OR UPDATE ON "public"."finance_transactions" FOR EACH ROW EXECUTE FUNCTION "public"."finance_transactions_guard"();

CREATE OR REPLACE TRIGGER "guard_group_archive" BEFORE UPDATE ON "public"."groups" FOR EACH ROW EXECUTE FUNCTION "public"."guard_group_archive"();

CREATE OR REPLACE TRIGGER "guard_group_members" BEFORE INSERT OR UPDATE ON "public"."group_members" FOR EACH ROW EXECUTE FUNCTION "public"."guard_group_members"();

CREATE OR REPLACE TRIGGER "guard_person_profile" BEFORE INSERT OR UPDATE ON "public"."people" FOR EACH ROW EXECUTE FUNCTION "public"."guard_person_profile"();

CREATE OR REPLACE TRIGGER "guard_profile_update" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."guard_profile_update"();

CREATE OR REPLACE TRIGGER "people_before_write" BEFORE INSERT OR UPDATE ON "public"."people" FOR EACH ROW EXECUTE FUNCTION "public"."people_before_write"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."finance_categories" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."funds" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."group_members" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."groups" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."money_accounts" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."people" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."permissions" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."position_permissions" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."positions" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."responsibilities" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."responsibility_permissions" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."user_responsibilities" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

ALTER TABLE ONLY "audit"."table_permissions"
    ADD CONSTRAINT "table_permissions_permission_code_fkey" FOREIGN KEY ("permission_code") REFERENCES "public"."permissions"("code") ON DELETE RESTRICT;

ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE RESTRICT;

ALTER TABLE ONLY "public"."expense_requests"
    ADD CONSTRAINT "expense_requests_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE RESTRICT;

ALTER TABLE ONLY "public"."expense_requests"
    ADD CONSTRAINT "expense_requests_paid_by_fkey" FOREIGN KEY ("paid_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."expense_requests"
    ADD CONSTRAINT "expense_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."expense_requests"
    ADD CONSTRAINT "expense_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."expense_requests"
    ADD CONSTRAINT "expense_requests_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "public"."finance_transactions"("id") ON DELETE RESTRICT;

ALTER TABLE ONLY "public"."finance_transactions"
    ADD CONSTRAINT "finance_transactions_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "public"."money_accounts"("id") ON DELETE RESTRICT;

ALTER TABLE ONLY "public"."finance_transactions"
    ADD CONSTRAINT "finance_transactions_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."finance_categories"("id") ON DELETE RESTRICT;

ALTER TABLE ONLY "public"."finance_transactions"
    ADD CONSTRAINT "finance_transactions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."finance_transactions"
    ADD CONSTRAINT "finance_transactions_donor_person_id_fkey" FOREIGN KEY ("donor_person_id") REFERENCES "public"."people"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."finance_transactions"
    ADD CONSTRAINT "finance_transactions_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "public"."funds"("id") ON DELETE RESTRICT;

ALTER TABLE ONLY "public"."finance_transactions"
    ADD CONSTRAINT "finance_transactions_voided_by_fkey" FOREIGN KEY ("voided_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."group_members"
    ADD CONSTRAINT "group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE RESTRICT;

ALTER TABLE ONLY "public"."group_members"
    ADD CONSTRAINT "group_members_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."people"
    ADD CONSTRAINT "people_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."position_permissions"
    ADD CONSTRAINT "position_permissions_permission_code_fkey" FOREIGN KEY ("permission_code") REFERENCES "public"."permissions"("code");

ALTER TABLE ONLY "public"."position_permissions"
    ADD CONSTRAINT "position_permissions_position_code_fkey" FOREIGN KEY ("position_code") REFERENCES "public"."positions"("code");

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_position_code_fkey" FOREIGN KEY ("position_code") REFERENCES "public"."positions"("code");

ALTER TABLE ONLY "public"."responsibility_permissions"
    ADD CONSTRAINT "responsibility_permissions_permission_code_fkey" FOREIGN KEY ("permission_code") REFERENCES "public"."permissions"("code");

ALTER TABLE ONLY "public"."responsibility_permissions"
    ADD CONSTRAINT "responsibility_permissions_responsibility_code_fkey" FOREIGN KEY ("responsibility_code") REFERENCES "public"."responsibilities"("code");

ALTER TABLE ONLY "public"."user_responsibilities"
    ADD CONSTRAINT "user_responsibilities_responsibility_code_fkey" FOREIGN KEY ("responsibility_code") REFERENCES "public"."responsibilities"("code");

ALTER TABLE ONLY "public"."user_responsibilities"
    ADD CONSTRAINT "user_responsibilities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

CREATE POLICY "Audit viewers read rows they may see" ON "audit"."log" FOR SELECT TO "authenticated" USING ("audit"."can_read_table"("table_name"));

ALTER TABLE "audit"."log" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "audit"."table_permissions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone reads published public events" ON "public"."events" FOR SELECT TO "authenticated", "anon" USING (("is_public" AND ("published_at" IS NOT NULL)));

CREATE POLICY "Category managers add categories" ON "public"."finance_categories" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_permission"('finance.manage_categories'::"text") AS "has_permission"));

CREATE POLICY "Category managers edit categories" ON "public"."finance_categories" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_permission"('finance.manage_categories'::"text") AS "has_permission")) WITH CHECK (( SELECT "public"."has_permission"('finance.manage_categories'::"text") AS "has_permission"));

CREATE POLICY "Direct writes are not transfers" ON "public"."finance_transactions" AS RESTRICTIVE FOR INSERT TO "authenticated" WITH CHECK ((("kind" = ANY (ARRAY['income'::"text", 'expense'::"text", 'opening'::"text"])) OR ( SELECT "public"."finance_internal"() AS "finance_internal")));

CREATE POLICY "Event managers add events" ON "public"."events" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_permission"('events.manage'::"text") AS "has_permission"));

CREATE POLICY "Event managers delete events" ON "public"."events" FOR DELETE TO "authenticated" USING (( SELECT "public"."has_permission"('events.manage'::"text") AS "has_permission"));

CREATE POLICY "Event managers edit events" ON "public"."events" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_permission"('events.manage'::"text") AS "has_permission")) WITH CHECK (( SELECT "public"."has_permission"('events.manage'::"text") AS "has_permission"));

CREATE POLICY "Event viewers read events" ON "public"."events" FOR SELECT TO "authenticated" USING (( SELECT "public"."has_permission"('events.view'::"text") AS "has_permission"));

CREATE POLICY "Finance viewers and category managers read categories" ON "public"."finance_categories" FOR SELECT TO "authenticated" USING ((( SELECT "public"."has_permission"('finance.view'::"text") AS "has_permission") OR ( SELECT "public"."has_permission"('finance.manage_categories'::"text") AS "has_permission")));

CREATE POLICY "Finance viewers and fund managers read funds" ON "public"."funds" FOR SELECT TO "authenticated" USING ((( SELECT "public"."has_permission"('finance.view'::"text") AS "has_permission") OR ( SELECT "public"."has_permission"('finance.manage_funds'::"text") AS "has_permission")));

CREATE POLICY "Finance viewers and fund managers read money accounts" ON "public"."money_accounts" FOR SELECT TO "authenticated" USING ((( SELECT "public"."has_permission"('finance.view'::"text") AS "has_permission") OR ( SELECT "public"."has_permission"('finance.manage_funds'::"text") AS "has_permission")));

CREATE POLICY "Finance viewers read the ledger" ON "public"."finance_transactions" FOR SELECT TO "authenticated" USING (( SELECT "public"."has_permission"('finance.view'::"text") AS "has_permission"));

CREATE POLICY "Fund managers add funds" ON "public"."funds" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_permission"('finance.manage_funds'::"text") AS "has_permission"));

CREATE POLICY "Fund managers add money accounts" ON "public"."money_accounts" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_permission"('finance.manage_funds'::"text") AS "has_permission"));

CREATE POLICY "Fund managers edit funds" ON "public"."funds" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_permission"('finance.manage_funds'::"text") AS "has_permission")) WITH CHECK (( SELECT "public"."has_permission"('finance.manage_funds'::"text") AS "has_permission"));

CREATE POLICY "Fund managers edit money accounts" ON "public"."money_accounts" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_permission"('finance.manage_funds'::"text") AS "has_permission")) WITH CHECK (( SELECT "public"."has_permission"('finance.manage_funds'::"text") AS "has_permission"));

CREATE POLICY "Group managers add group members" ON "public"."group_members" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_permission"('groups.manage'::"text") AS "has_permission"));

CREATE POLICY "Group managers add groups" ON "public"."groups" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_permission"('groups.manage'::"text") AS "has_permission"));

CREATE POLICY "Group managers edit group members" ON "public"."group_members" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_permission"('groups.manage'::"text") AS "has_permission")) WITH CHECK (( SELECT "public"."has_permission"('groups.manage'::"text") AS "has_permission"));

-- Functions → Departments (spec 3.5): a group with any history (members, past members,
-- events, expense requests) cannot be deleted (foreign keys: restrict); archive it instead.
CREATE POLICY "Group managers delete groups" ON "public"."groups" FOR DELETE TO "authenticated" USING (( SELECT "public"."has_permission"('groups.manage'::"text") AS "has_permission"));

CREATE POLICY "Group managers edit groups" ON "public"."groups" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_permission"('groups.manage'::"text") AS "has_permission")) WITH CHECK (( SELECT "public"."has_permission"('groups.manage'::"text") AS "has_permission"));

CREATE POLICY "Group viewers read group members" ON "public"."group_members" FOR SELECT TO "authenticated" USING (( SELECT "public"."has_permission"('groups.view'::"text") AS "has_permission"));

CREATE POLICY "Group viewers read groups" ON "public"."groups" FOR SELECT TO "authenticated" USING (( SELECT "public"."has_permission"('groups.view'::"text") AS "has_permission"));

CREATE POLICY "Member managers add people" ON "public"."people" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_permission"('members.manage'::"text") AS "has_permission"));

CREATE POLICY "Member managers delete people" ON "public"."people" FOR DELETE TO "authenticated" USING (( SELECT "public"."has_permission"('members.manage'::"text") AS "has_permission"));

CREATE POLICY "Member managers edit people" ON "public"."people" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_permission"('members.manage'::"text") AS "has_permission")) WITH CHECK (( SELECT "public"."has_permission"('members.manage'::"text") AS "has_permission"));

CREATE POLICY "Member viewers read people" ON "public"."people" FOR SELECT TO "authenticated" USING (( SELECT "public"."has_permission"('members.view'::"text") AS "has_permission"));

CREATE POLICY "Read own profile or manage users" ON "public"."profiles" FOR SELECT TO "authenticated" USING ((("id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."has_permission"('users.manage'::"text") AS "has_permission")));

CREATE POLICY "Read own responsibilities or manage users" ON "public"."user_responsibilities" FOR SELECT TO "authenticated" USING ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."has_permission"('users.manage'::"text") AS "has_permission")));

CREATE POLICY "Recorders add transactions" ON "public"."finance_transactions" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_permission"('finance.record'::"text") AS "has_permission"));

CREATE POLICY "Recorders edit transactions" ON "public"."finance_transactions" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_permission"('finance.record'::"text") AS "has_permission")) WITH CHECK (( SELECT "public"."has_permission"('finance.record'::"text") AS "has_permission"));

CREATE POLICY "Requesters, reviewers and finance viewers read requests" ON "public"."expense_requests" FOR SELECT TO "authenticated" USING ((("requested_by" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."has_permission"('expense_requests.review'::"text") AS "has_permission") OR ( SELECT "public"."has_permission"('finance.view'::"text") AS "has_permission")));

CREATE POLICY "Signed-in users can read permissions" ON "public"."permissions" FOR SELECT TO "authenticated" USING (true);

CREATE POLICY "Signed-in users can read position permissions" ON "public"."position_permissions" FOR SELECT TO "authenticated" USING (true);

CREATE POLICY "Signed-in users can read positions" ON "public"."positions" FOR SELECT TO "authenticated" USING (true);

CREATE POLICY "Signed-in users can read responsibilities" ON "public"."responsibilities" FOR SELECT TO "authenticated" USING (true);

CREATE POLICY "Signed-in users can read responsibility permissions" ON "public"."responsibility_permissions" FOR SELECT TO "authenticated" USING (true);

CREATE POLICY "Update own profile or manage users" ON "public"."profiles" FOR UPDATE TO "authenticated" USING ((("id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."has_permission"('users.manage'::"text") AS "has_permission"))) WITH CHECK ((("id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."has_permission"('users.manage'::"text") AS "has_permission")));

CREATE POLICY "User managers assign responsibilities" ON "public"."user_responsibilities" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_permission"('users.manage'::"text") AS "has_permission"));

CREATE POLICY "User managers change responsibilities" ON "public"."user_responsibilities" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_permission"('users.manage'::"text") AS "has_permission")) WITH CHECK (( SELECT "public"."has_permission"('users.manage'::"text") AS "has_permission"));

CREATE POLICY "User managers create profiles" ON "public"."profiles" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_permission"('users.manage'::"text") AS "has_permission"));

CREATE POLICY "User managers remove responsibilities" ON "public"."user_responsibilities" FOR DELETE TO "authenticated" USING (( SELECT "public"."has_permission"('users.manage'::"text") AS "has_permission"));

ALTER TABLE "public"."contact_rate_limit" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."events" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."expense_requests" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."finance_categories" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."finance_transactions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."funds" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."group_members" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."groups" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."money_accounts" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."people" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."permissions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."position_permissions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."positions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."responsibilities" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."responsibility_permissions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."user_responsibilities" ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA "audit" TO "authenticated";

GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

REVOKE ALL ON FUNCTION "audit"."can_read_table"("p_table_name" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "audit"."can_read_table"("p_table_name" "text") TO "authenticated";

REVOKE ALL ON FUNCTION "audit"."log_change"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "audit"."prevent_change"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "public"."activate_current_user"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."activate_current_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."activate_current_user"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."active_user_manager_count"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."active_user_manager_count"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."attach_expense_request_file"("p_id" "uuid", "p_path" "text", "p_version" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."attach_expense_request_file"("p_id" "uuid", "p_path" "text", "p_version" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."attach_expense_request_file"("p_id" "uuid", "p_path" "text", "p_version" integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."cancel_expense_request"("p_id" "uuid", "p_version" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."cancel_expense_request"("p_id" "uuid", "p_version" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."cancel_expense_request"("p_id" "uuid", "p_version" integer) TO "service_role";

GRANT ALL ON FUNCTION "public"."change_group_role"("p_group_id" "uuid", "p_person_id" "uuid", "p_role" "text", "p_on" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."change_group_role"("p_group_id" "uuid", "p_person_id" "uuid", "p_role" "text", "p_on" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."change_group_role"("p_group_id" "uuid", "p_person_id" "uuid", "p_role" "text", "p_on" "date") TO "service_role";

REVOKE ALL ON FUNCTION "public"."contact_attempt"("p_submission_id" "uuid", "p_source_hash" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."contact_attempt"("p_submission_id" "uuid", "p_source_hash" "text") TO "service_role";

REVOKE ALL ON FUNCTION "public"."contact_mark_sent"("p_submission_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."contact_mark_sent"("p_submission_id" "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."ensure_user_manager_remains"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."ensure_user_manager_remains"() TO "service_role";

GRANT ALL ON FUNCTION "public"."events_before_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."events_before_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."events_before_write"() TO "service_role";

GRANT ALL ON FUNCTION "public"."expense_requests_before_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."expense_requests_before_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."expense_requests_before_write"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."finance_actor_names"("p_ids" "uuid"[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."finance_actor_names"("p_ids" "uuid"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."finance_actor_names"("p_ids" "uuid"[]) TO "service_role";

GRANT ALL ON FUNCTION "public"."finance_before_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."finance_before_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."finance_before_write"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."finance_donor_names"("p_ids" "uuid"[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."finance_donor_names"("p_ids" "uuid"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."finance_donor_names"("p_ids" "uuid"[]) TO "service_role";

REVOKE ALL ON FUNCTION "public"."finance_group_options"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."finance_group_options"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."finance_group_options"() TO "service_role";

GRANT ALL ON FUNCTION "public"."finance_internal"() TO "anon";
GRANT ALL ON FUNCTION "public"."finance_internal"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."finance_internal"() TO "service_role";

GRANT ALL ON FUNCTION "public"."finance_no_delete"() TO "anon";
GRANT ALL ON FUNCTION "public"."finance_no_delete"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."finance_no_delete"() TO "service_role";

GRANT ALL ON FUNCTION "public"."finance_report"("p_from" "date", "p_to" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."finance_report"("p_from" "date", "p_to" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."finance_report"("p_from" "date", "p_to" "date") TO "service_role";

REVOKE ALL ON FUNCTION "public"."finance_signed_amount"("p_kind" "text", "p_amount" bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."finance_signed_amount"("p_kind" "text", "p_amount" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."finance_signed_amount"("p_kind" "text", "p_amount" bigint) TO "service_role";

REVOKE ALL ON FUNCTION "public"."finance_summary"("p_year" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."finance_summary"("p_year" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."finance_summary"("p_year" integer) TO "service_role";

GRANT ALL ON FUNCTION "public"."finance_transactions_guard"() TO "anon";
GRANT ALL ON FUNCTION "public"."finance_transactions_guard"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."finance_transactions_guard"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."group_roster"("p_group_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."group_roster"("p_group_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."group_roster"("p_group_id" "uuid") TO "service_role";

GRANT ALL ON FUNCTION "public"."guard_group_archive"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_group_archive"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_group_archive"() TO "service_role";

GRANT ALL ON FUNCTION "public"."guard_group_members"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_group_members"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_group_members"() TO "service_role";

GRANT ALL ON FUNCTION "public"."guard_person_profile"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_person_profile"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_person_profile"() TO "service_role";

GRANT ALL ON FUNCTION "public"."guard_profile_update"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_profile_update"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_profile_update"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."has_permission"("permission" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."has_permission"("permission" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."has_permission"("permission" "text") TO "service_role";

REVOKE ALL ON FUNCTION "public"."holds_user_management"("target_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."holds_user_management"("target_user_id" "uuid") TO "service_role";

GRANT ALL ON FUNCTION "public"."immutable_unaccent"("value" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."immutable_unaccent"("value" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."immutable_unaccent"("value" "text") TO "service_role";

REVOKE ALL ON FUNCTION "public"."link_person_account"("p_person_id" "uuid", "p_profile_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."link_person_account"("p_person_id" "uuid", "p_profile_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."link_person_account"("p_person_id" "uuid", "p_profile_id" "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."my_permissions"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."my_permissions"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."my_permissions"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."my_person"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."my_person"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."my_person"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."my_person_id"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."my_person_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."my_person_id"() TO "service_role";

GRANT ALL ON FUNCTION "public"."normalize_phone"("value" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."normalize_phone"("value" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."normalize_phone"("value" "text") TO "service_role";

REVOKE ALL ON FUNCTION "public"."pay_expense_request"("p_id" "uuid", "p_fund_id" "uuid", "p_account_id" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_note" "text", "p_version" integer, "p_category_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."pay_expense_request"("p_id" "uuid", "p_fund_id" "uuid", "p_account_id" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_note" "text", "p_version" integer, "p_category_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."pay_expense_request"("p_id" "uuid", "p_fund_id" "uuid", "p_account_id" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_note" "text", "p_version" integer, "p_category_id" "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."pending_finance_work_count"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."pending_finance_work_count"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."pending_finance_work_count"() TO "service_role";

GRANT ALL ON FUNCTION "public"."people_before_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."people_before_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."people_before_write"() TO "service_role";

GRANT ALL ON FUNCTION "public"."person_lookup"("query" "text", "max_results" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."person_lookup"("query" "text", "max_results" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."person_lookup"("query" "text", "max_results" integer) TO "service_role";

GRANT ALL ON FUNCTION "public"."possible_duplicates"("full_name" "text", "phone" "text", "email" "text", "exclude_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."possible_duplicates"("full_name" "text", "phone" "text", "email" "text", "exclude_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."possible_duplicates"("full_name" "text", "phone" "text", "email" "text", "exclude_id" "uuid") TO "service_role";

GRANT ALL ON FUNCTION "public"."possible_duplicates_many"("candidates" "jsonb", "exclude_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."possible_duplicates_many"("candidates" "jsonb", "exclude_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."possible_duplicates_many"("candidates" "jsonb", "exclude_id" "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."record_transfer"("p_from_fund" "uuid", "p_from_account" "uuid", "p_to_fund" "uuid", "p_to_account" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_description" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."record_transfer"("p_from_fund" "uuid", "p_from_account" "uuid", "p_to_fund" "uuid", "p_to_account" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_description" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."record_transfer"("p_from_fund" "uuid", "p_from_account" "uuid", "p_to_fund" "uuid", "p_to_account" "uuid", "p_amount" bigint, "p_occurred_on" "date", "p_description" "text") TO "service_role";

REVOKE ALL ON FUNCTION "public"."review_expense_request"("p_id" "uuid", "p_approve" boolean, "p_reason" "text", "p_version" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."review_expense_request"("p_id" "uuid", "p_approve" boolean, "p_reason" "text", "p_version" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."review_expense_request"("p_id" "uuid", "p_approve" boolean, "p_reason" "text", "p_version" integer) TO "service_role";

GRANT ALL ON FUNCTION "public"."search_people"("query" "text", "faith" "text", "activity" "text", "group_id" "uuid", "gender" "text", "unconfirmed" boolean, "include_inactive" boolean, "page" integer, "page_size" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."search_people"("query" "text", "faith" "text", "activity" "text", "group_id" "uuid", "gender" "text", "unconfirmed" boolean, "include_inactive" boolean, "page" integer, "page_size" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."search_people"("query" "text", "faith" "text", "activity" "text", "group_id" "uuid", "gender" "text", "unconfirmed" boolean, "include_inactive" boolean, "page" integer, "page_size" integer) TO "service_role";

GRANT ALL ON FUNCTION "public"."search_terms"("query" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."search_terms"("query" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."search_terms"("query" "text") TO "service_role";

GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."submit_expense_request"("p_purpose" "text", "p_amount_estimate" bigint, "p_group_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."submit_expense_request"("p_purpose" "text", "p_amount_estimate" bigint, "p_group_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."submit_expense_request"("p_purpose" "text", "p_amount_estimate" bigint, "p_group_id" "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."unlinked_accounts"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."unlinked_accounts"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."unlinked_accounts"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."update_my_person"("p_values" "jsonb", "p_version" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."update_my_person"("p_values" "jsonb", "p_version" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_my_person"("p_values" "jsonb", "p_version" integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."remove_user"("p_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."remove_user"("p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."remove_user"("p_user_id" "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."removing_user"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."removing_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."removing_user"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."sync_profile_email"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."sync_profile_email"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."update_user_access"("target_user_id" "uuid", "new_full_name" "text", "new_position_code" "text", "new_responsibility_codes" "text"[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."update_user_access"("target_user_id" "uuid", "new_full_name" "text", "new_position_code" "text", "new_responsibility_codes" "text"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_user_access"("target_user_id" "uuid", "new_full_name" "text", "new_position_code" "text", "new_responsibility_codes" "text"[]) TO "service_role";

REVOKE ALL ON FUNCTION "public"."void_transaction"("p_id" "uuid", "p_reason" "text", "p_version" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."void_transaction"("p_id" "uuid", "p_reason" "text", "p_version" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."void_transaction"("p_id" "uuid", "p_reason" "text", "p_version" integer) TO "service_role";

GRANT SELECT ON TABLE "audit"."log" TO "authenticated";

GRANT ALL ON TABLE "public"."contact_rate_limit" TO "service_role";

GRANT ALL ON SEQUENCE "public"."contact_rate_limit_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."contact_rate_limit_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."contact_rate_limit_id_seq" TO "service_role";

GRANT ALL ON TABLE "public"."events" TO "service_role";
GRANT SELECT,DELETE ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("id") ON TABLE "public"."events" TO "anon";

GRANT SELECT("slug") ON TABLE "public"."events" TO "anon";
GRANT INSERT("slug"),UPDATE("slug") ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("title_en") ON TABLE "public"."events" TO "anon";
GRANT INSERT("title_en"),UPDATE("title_en") ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("title_vi") ON TABLE "public"."events" TO "anon";
GRANT INSERT("title_vi"),UPDATE("title_vi") ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("description_en") ON TABLE "public"."events" TO "anon";
GRANT INSERT("description_en"),UPDATE("description_en") ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("description_vi") ON TABLE "public"."events" TO "anon";
GRANT INSERT("description_vi"),UPDATE("description_vi") ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("location") ON TABLE "public"."events" TO "anon";
GRANT INSERT("location"),UPDATE("location") ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("starts_at") ON TABLE "public"."events" TO "anon";
GRANT INSERT("starts_at"),UPDATE("starts_at") ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("ends_at") ON TABLE "public"."events" TO "anon";
GRANT INSERT("ends_at"),UPDATE("ends_at") ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("is_public") ON TABLE "public"."events" TO "anon";
GRANT INSERT("is_public"),UPDATE("is_public") ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("published_at") ON TABLE "public"."events" TO "anon";
GRANT INSERT("published_at"),UPDATE("published_at") ON TABLE "public"."events" TO "authenticated";

GRANT SELECT("cancelled_at") ON TABLE "public"."events" TO "anon";
GRANT UPDATE("cancelled_at") ON TABLE "public"."events" TO "authenticated";

GRANT INSERT("group_id"),UPDATE("group_id") ON TABLE "public"."events" TO "authenticated";

GRANT ALL ON TABLE "public"."expense_requests" TO "service_role";
GRANT SELECT ON TABLE "public"."expense_requests" TO "authenticated";

GRANT ALL ON TABLE "public"."finance_categories" TO "service_role";
GRANT SELECT ON TABLE "public"."finance_categories" TO "authenticated";

GRANT INSERT("direction") ON TABLE "public"."finance_categories" TO "authenticated";

GRANT INSERT("name_en"),UPDATE("name_en") ON TABLE "public"."finance_categories" TO "authenticated";

GRANT INSERT("name_vi"),UPDATE("name_vi") ON TABLE "public"."finance_categories" TO "authenticated";

GRANT INSERT("sort_order"),UPDATE("sort_order") ON TABLE "public"."finance_categories" TO "authenticated";

GRANT UPDATE("archived_at") ON TABLE "public"."finance_categories" TO "authenticated";

GRANT ALL ON TABLE "public"."finance_transactions" TO "service_role";
GRANT SELECT ON TABLE "public"."finance_transactions" TO "authenticated";

GRANT INSERT("occurred_on"),UPDATE("occurred_on") ON TABLE "public"."finance_transactions" TO "authenticated";

GRANT INSERT("kind") ON TABLE "public"."finance_transactions" TO "authenticated";

GRANT INSERT("fund_id"),UPDATE("fund_id") ON TABLE "public"."finance_transactions" TO "authenticated";

GRANT INSERT("account_id"),UPDATE("account_id") ON TABLE "public"."finance_transactions" TO "authenticated";

GRANT INSERT("amount"),UPDATE("amount") ON TABLE "public"."finance_transactions" TO "authenticated";

GRANT INSERT("description"),UPDATE("description") ON TABLE "public"."finance_transactions" TO "authenticated";

GRANT INSERT("category_id"),UPDATE("category_id") ON TABLE "public"."finance_transactions" TO "authenticated";

GRANT INSERT("donor_person_id"),UPDATE("donor_person_id") ON TABLE "public"."finance_transactions" TO "authenticated";

GRANT UPDATE("attachment_path") ON TABLE "public"."finance_transactions" TO "authenticated";

GRANT ALL ON TABLE "public"."funds" TO "service_role";
GRANT SELECT ON TABLE "public"."funds" TO "authenticated";

GRANT INSERT("name_en"),UPDATE("name_en") ON TABLE "public"."funds" TO "authenticated";

GRANT INSERT("name_vi"),UPDATE("name_vi") ON TABLE "public"."funds" TO "authenticated";

GRANT INSERT("description_en"),UPDATE("description_en") ON TABLE "public"."funds" TO "authenticated";

GRANT INSERT("description_vi"),UPDATE("description_vi") ON TABLE "public"."funds" TO "authenticated";

GRANT INSERT("receives_offerings"),UPDATE("receives_offerings") ON TABLE "public"."funds" TO "authenticated";

GRANT INSERT("sort_order"),UPDATE("sort_order") ON TABLE "public"."funds" TO "authenticated";

GRANT UPDATE("archived_at") ON TABLE "public"."funds" TO "authenticated";

GRANT ALL ON TABLE "public"."group_members" TO "service_role";
GRANT SELECT,INSERT,UPDATE ON TABLE "public"."group_members" TO "authenticated";

GRANT ALL ON TABLE "public"."groups" TO "service_role";
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE "public"."groups" TO "authenticated";

GRANT ALL ON TABLE "public"."money_accounts" TO "service_role";
GRANT SELECT ON TABLE "public"."money_accounts" TO "authenticated";

GRANT INSERT("kind") ON TABLE "public"."money_accounts" TO "authenticated";

GRANT INSERT("name"),UPDATE("name") ON TABLE "public"."money_accounts" TO "authenticated";

GRANT INSERT("bank_name"),UPDATE("bank_name") ON TABLE "public"."money_accounts" TO "authenticated";

GRANT INSERT("account_last4"),UPDATE("account_last4") ON TABLE "public"."money_accounts" TO "authenticated";

GRANT INSERT("sort_order"),UPDATE("sort_order") ON TABLE "public"."money_accounts" TO "authenticated";

GRANT UPDATE("archived_at") ON TABLE "public"."money_accounts" TO "authenticated";

GRANT ALL ON TABLE "public"."people" TO "service_role";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."people" TO "authenticated";

GRANT ALL ON TABLE "public"."permissions" TO "service_role";
GRANT SELECT ON TABLE "public"."permissions" TO "authenticated";

GRANT ALL ON TABLE "public"."position_permissions" TO "service_role";
GRANT SELECT ON TABLE "public"."position_permissions" TO "authenticated";

GRANT ALL ON TABLE "public"."positions" TO "service_role";
GRANT SELECT ON TABLE "public"."positions" TO "authenticated";

GRANT ALL ON TABLE "public"."profiles" TO "service_role";
GRANT SELECT,INSERT,UPDATE ON TABLE "public"."profiles" TO "authenticated";

GRANT ALL ON TABLE "public"."responsibilities" TO "service_role";
GRANT SELECT ON TABLE "public"."responsibilities" TO "authenticated";

GRANT ALL ON TABLE "public"."responsibility_permissions" TO "service_role";
GRANT SELECT ON TABLE "public"."responsibility_permissions" TO "authenticated";

GRANT ALL ON TABLE "public"."user_responsibilities" TO "service_role";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."user_responsibilities" TO "authenticated";


-- Supabase's defaults again, for the objects later migrations create.
alter default privileges for role postgres in schema public
    grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
    grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
    grant all on functions to anon, authenticated, service_role;

-- 3. Reference data ---------------------------------------------------------------------
insert into public.positions (code, name_en, name_vi, sort_order) values
    ('pastoral_team', 'Head Unit', 'Head Unit', 10),
    ('core_team_leader', 'Core Team Leader', 'Core Team Leader', 15),
    ('deacon', 'Deacon / Core Team', 'Chấp sự / Core Team', 20),
    ('leader', 'Group lead / deputy', 'Trưởng/Phó nhóm', 30),
    ('staff', 'Personnel', 'Nhân sự', 40);

insert into public.responsibilities (code, name_en, name_vi, sort_order) values
    ('system_admin', 'System admin', 'Quản trị hệ thống', 10);

insert into public.permissions (code, description) values
    ('admin.access', 'Open the admin area'),
    ('users.manage', 'Invite, edit and remove admin users (Settings)'),
    ('members.view', 'See every member record'),
    ('members.manage', 'Add, edit and delete member records'),
    ('groups.view', 'See departments, cell groups and their members'),
    ('groups.manage', 'Add, edit and archive departments and cell groups, and their members'),
    ('events.view', 'See every event'),
    ('events.manage', 'Add, edit, publish and delete events'),
    ('finance.view', 'See funds, the ledger and finance reports'),
    ('finance.record', 'Record, edit and void income and expenses'),
    ('finance.manage_funds', 'Add and edit funds and money accounts'),
    ('finance.manage_categories', 'Add and edit income and expense categories'),
    ('expense_requests.create', 'Send expense requests (Invoice)'),
    ('expense_requests.review', 'Approve, reject and pay expense requests');

-- Head Unit, Core Team Leader, Core Team: everything except Settings.
insert into public.position_permissions (position_code, permission_code)
select pos, perm
  from unnest(array['pastoral_team', 'core_team_leader', 'deacon']) as pos,
       unnest(array['admin.access', 'members.view', 'members.manage', 'groups.view',
                    'groups.manage', 'events.view', 'events.manage', 'finance.view',
                    'finance.record', 'finance.manage_funds', 'finance.manage_categories',
                    'expense_requests.create', 'expense_requests.review']) as perm;
-- Staff (department and cell group leaders, personnel): read Management, send requests.
insert into public.position_permissions (position_code, permission_code)
select pos, perm
  from unnest(array['leader', 'staff']) as pos,
       unnest(array['admin.access', 'members.view', 'groups.view', 'events.view',
                    'finance.view', 'expense_requests.create']) as perm;
-- System admin: every permission.
insert into public.responsibility_permissions (responsibility_code, permission_code)
select 'system_admin', code from public.permissions;

insert into audit.table_permissions (table_name, permission_code) values
    ('public.people', 'members.view'),
    ('public.finance_transactions', 'finance.view');

-- The church's departments (spec-structure.md 3.2); more are added in the admin area.
insert into public.groups (kind, name_en, name_vi) values
    ('ministry', 'Worship Team', 'Ban Thờ Phượng'),
    ('ministry', 'Media Team', 'Ban Truyền Thông'),
    ('ministry', 'Translation Team', 'Ban Thông Dịch'),
    ('ministry', 'Treasury Team', 'Ban Thủ Quỹ');

-- 4. Storage: receipts of transactions and files of expense requests ---------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('finance-files', 'finance-files', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png']);

create policy "Finance viewers read transaction files"
    on storage.objects for select to authenticated
    using (bucket_id = 'finance-files'
           and (storage.foldername(name))[1] = 'transactions'
           and (select public.has_permission('finance.view')));
create policy "Recorders add transaction files"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'finance-files'
                and (storage.foldername(name))[1] = 'transactions'
                and (select public.has_permission('finance.record')));
create policy "Requesters, reviewers and finance viewers read request files"
    on storage.objects for select to authenticated
    using (bucket_id = 'finance-files'
           and (storage.foldername(name))[1] = 'expense-requests'
           and ((select public.has_permission('finance.view'))
                or (select public.has_permission('expense_requests.review'))
                or exists (select 1 from public.expense_requests r
                           where r.id::text = (storage.foldername(objects.name))[2]
                             and r.requested_by = (select auth.uid()))));
create policy "Requesters add files to their pending requests"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'finance-files'
                and (storage.foldername(name))[1] = 'expense-requests'
                and exists (select 1 from public.expense_requests r
                            where r.id::text = (storage.foldername(objects.name))[2]
                              and r.requested_by = (select auth.uid())
                              and r.status = 'pending'));

-- 5. Storage: photos of admin users (Personal information, spec 3.7) -------------------
-- Private: every admin user sees them (header, user list) through short signed links.
-- Each user adds and deletes only files in their own folder (<profile id>/); the browser
-- shrinks the photo to a small JPEG first. A user manager deletes the photos of a user
-- they remove. Files are never replaced (a new photo is a new file).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/jpeg']);

create policy "Admin users see photos"
    on storage.objects for select to authenticated
    using (bucket_id = 'avatars' and (select public.has_permission('admin.access')));
create policy "Admin users add their own photo"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'avatars'
                and (storage.foldername(name))[1] = (select auth.uid())::text
                and (select public.has_permission('admin.access')));
create policy "Admin users delete their own photos"
    on storage.objects for delete to authenticated
    using (bucket_id = 'avatars'
           and (storage.foldername(name))[1] = (select auth.uid())::text
           and (select public.has_permission('admin.access')));
create policy "User managers delete photos of removed users"
    on storage.objects for delete to authenticated
    using (bucket_id = 'avatars' and (select public.has_permission('users.manage')));

-- 6. Roles and the leader team (spec 3.2 Leader Team, 3.5 Roles; decision 20) ------------
-- Organisation information only, apart from admin permissions (those stay on positions
-- and responsibilities in Settings → Users). Members data: members.view reads,
-- members.manage writes; every change is audited.
create table public.church_roles (
    id uuid primary key default gen_random_uuid(),
    name_en text check (char_length(name_en) <= 80),
    name_vi text check (char_length(name_vi) <= 80),
    description_en text check (char_length(description_en) <= 1000),
    description_vi text check (char_length(description_vi) <= 1000),
    sort_order integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint church_roles_has_a_name
        check (coalesce(nullif(btrim(name_en), ''), nullif(btrim(name_vi), '')) is not null)
);
comment on table public.church_roles is
    'Roles in the church (Functions → Roles): information, not admin permissions.';

create table public.leader_assignments (
    id uuid primary key default gen_random_uuid(),
    role_id uuid not null references public.church_roles (id) on delete restrict,
    person_id uuid not null references public.people (id) on delete cascade,
    title text check (char_length(btrim(title)) <= 120),
    group_id uuid references public.groups (id) on delete restrict,
    started_on date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.leader_assignments is
    'The leader team: a member appointed to a role, with a title and the department or cell group they lead.';
create index leader_assignments_role_idx on public.leader_assignments (role_id);
create index leader_assignments_person_idx on public.leader_assignments (person_id);

create trigger set_updated_at before update on public.church_roles
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.leader_assignments
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.church_roles
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.leader_assignments
    for each row execute function audit.log_change();

alter table public.church_roles enable row level security;
alter table public.leader_assignments enable row level security;
revoke all on public.church_roles, public.leader_assignments from public, anon, authenticated;
grant select, insert, update, delete on public.church_roles, public.leader_assignments
    to authenticated;
grant all on public.church_roles, public.leader_assignments to service_role;

create policy "Member viewers read roles" on public.church_roles
    for select to authenticated using ((select public.has_permission('members.view')));
create policy "Member managers add roles" on public.church_roles
    for insert to authenticated with check ((select public.has_permission('members.manage')));
create policy "Member managers edit roles" on public.church_roles
    for update to authenticated
    using ((select public.has_permission('members.manage')))
    with check ((select public.has_permission('members.manage')));
create policy "Member managers delete roles" on public.church_roles
    for delete to authenticated using ((select public.has_permission('members.manage')));

create policy "Member viewers read the leader team" on public.leader_assignments
    for select to authenticated using ((select public.has_permission('members.view')));
create policy "Member managers appoint leaders" on public.leader_assignments
    for insert to authenticated with check ((select public.has_permission('members.manage')));
create policy "Member managers edit appointments" on public.leader_assignments
    for update to authenticated
    using ((select public.has_permission('members.manage')))
    with check ((select public.has_permission('members.manage')));
create policy "Member managers end appointments" on public.leader_assignments
    for delete to authenticated using ((select public.has_permission('members.manage')));

insert into audit.table_permissions (table_name, permission_code) values
    ('public.church_roles', 'members.view'),
    ('public.leader_assignments', 'members.view');

-- The roles of spec-structure.md 3.5; renamed, added or deleted in the admin area.
insert into public.church_roles (name_en, name_vi, description_en, description_vi, sort_order) values
    ('Head Unit', 'Head Unit', 'Senior pastor, and assistant pastors if any.',
     'Mục sư quản nhiệm (có thể có thêm mục sư phụ tá).', 10),
    ('Core Team Leader', 'Trưởng Core Team', 'Leads the core team (deacons).',
     'Lãnh đạo ban nhân sự (Core Team).', 20),
    ('Core Team', 'Core Team', 'Deacons of the core team.', 'Chấp sự trong Core Team.', 30),
    ('Department staff', 'Nhân sự ban ngành', 'Leads a department.', 'Lãnh đạo một ban ngành.', 40),
    ('Cell group staff', 'Nhân sự nhóm nhỏ', 'Leads a cell group.', 'Lãnh đạo một nhóm nhỏ.', 50);

-- 7. Documents (spec 3.2 Documents, decision 21): uploaded files only, in two parts --------
-- (church documents, records), each with a category. documents.view (every position)
-- reads and downloads; documents.manage (Head Unit, Core Team, System admin) uploads,
-- edits the details and deletes. The browser uploads straight to Storage with a signed
-- upload link made by the server; the server checks the file's first bytes before the
-- row is saved. Every change is audited.
insert into public.permissions (code, description) values
    ('documents.view', 'Read and download church documents and records'),
    ('documents.manage', 'Upload, edit and delete church documents and records');
insert into public.position_permissions (position_code, permission_code)
select pos, 'documents.view'
  from unnest(array['pastoral_team', 'core_team_leader', 'deacon', 'leader', 'staff']) as pos;
insert into public.position_permissions (position_code, permission_code)
select pos, 'documents.manage'
  from unnest(array['pastoral_team', 'core_team_leader', 'deacon']) as pos;
insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('system_admin', 'documents.view'),
    ('system_admin', 'documents.manage');

create table public.documents (
    id uuid primary key default gen_random_uuid(),
    part text not null check (part in ('church', 'record')),
    category text not null,
    title text not null check (char_length(btrim(title)) between 1 and 200),
    description text check (char_length(description) <= 1000),
    document_date date,
    group_id uuid references public.groups (id) on delete restrict,
    file_path text not null unique
        check (file_path ~ '^[0-9a-f-]{36}\.(pdf|doc|docx|xls|xlsx|ppt|pptx|jpg|png)$'),
    file_name text not null check (char_length(file_name) between 1 and 255),
    file_size bigint not null check (file_size > 0),
    created_by uuid default auth.uid() references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint documents_category check (
        (part = 'church' and category in ('program', 'appeal', 'letter', 'report', 'other'))
        or (part = 'record' and category in ('meeting_note', 'department_note',
                                             'cell_group_note', 'other')))
);
comment on table public.documents is
    'Church documents and records: uploaded files with a title and a category (spec 3.2).';
create index documents_part_idx on public.documents (part, document_date desc);

create trigger set_updated_at before update on public.documents
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.documents
    for each row execute function audit.log_change();

alter table public.documents enable row level security;
revoke all on public.documents from public, anon, authenticated;
grant select, delete on public.documents to authenticated;
-- created_by is set by its default only.
grant insert (id, part, category, title, description, document_date, group_id, file_path,
              file_name, file_size) on public.documents to authenticated;
grant update (part, category, title, description, document_date, group_id)
    on public.documents to authenticated;
grant all on public.documents to service_role;

create policy "Document readers read documents" on public.documents
    for select to authenticated using ((select public.has_permission('documents.view')));
create policy "Document managers add documents" on public.documents
    for insert to authenticated with check ((select public.has_permission('documents.manage')));
create policy "Document managers edit documents" on public.documents
    for update to authenticated
    using ((select public.has_permission('documents.manage')))
    with check ((select public.has_permission('documents.manage')));
create policy "Document managers delete documents" on public.documents
    for delete to authenticated using ((select public.has_permission('documents.manage')));

insert into audit.table_permissions (table_name, permission_code) values
    ('public.documents', 'documents.view');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 20971520, array[
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg', 'image/png']);

create policy "Document readers read document files"
    on storage.objects for select to authenticated
    using (bucket_id = 'documents' and (select public.has_permission('documents.view')));
create policy "Document managers add document files"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'documents' and (select public.has_permission('documents.manage')));
create policy "Document managers delete document files"
    on storage.objects for delete to authenticated
    using (bucket_id = 'documents' and (select public.has_permission('documents.manage')));

-- 8. Operation content: posts, ministries, sermons, books (spec 3.3, decision 22) -------
-- Bilingual (one column per language, English is the fallback) with a publish time:
-- null = draft, in the future = scheduled, past = published. The public site shows
-- published content later; for now only admin users read it. Every position may manage
-- it (content.manage); every admin user reads it. Images and book files live in the
-- private "content" bucket. Changes are audited.
insert into public.permissions (code, description) values
    ('content.manage', 'Write posts, ministries and resources (sermons, books)');
insert into public.position_permissions (position_code, permission_code)
select pos, 'content.manage'
  from unnest(array['pastoral_team', 'core_team_leader', 'deacon', 'leader', 'staff']) as pos;
insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('system_admin', 'content.manage');

create table public.posts (
    id uuid primary key default gen_random_uuid(),
    kind text not null check (kind in ('announcement', 'poster', 'sermon', 'music')),
    title_en text check (char_length(title_en) <= 200),
    title_vi text check (char_length(title_vi) <= 200),
    body_en text check (char_length(body_en) <= 20000),
    body_vi text check (char_length(body_vi) <= 20000),
    cover_path text unique check (cover_path ~ '^posts/[0-9a-f-]{36}\.(jpg|png|webp)$'),
    publish_at timestamptz,
    created_by uuid default auth.uid() references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint posts_has_a_title
        check (coalesce(nullif(btrim(title_en), ''), nullif(btrim(title_vi), '')) is not null)
);
comment on table public.posts is 'Posts for the public site (announcements, posters, sermons, music).';
create index posts_publish_idx on public.posts (publish_at desc nulls first);

create table public.ministries (
    id uuid primary key default gen_random_uuid(),
    name_en text check (char_length(name_en) <= 120),
    name_vi text check (char_length(name_vi) <= 120),
    description_en text check (char_length(description_en) <= 5000),
    description_vi text check (char_length(description_vi) <= 5000),
    image_path text unique check (image_path ~ '^ministries/[0-9a-f-]{36}\.(jpg|png|webp)$'),
    group_id uuid references public.groups (id) on delete restrict,
    publish_at timestamptz,
    sort_order integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint ministries_has_a_name
        check (coalesce(nullif(btrim(name_en), ''), nullif(btrim(name_vi), '')) is not null)
);
comment on table public.ministries is
    'Ministries of the church for the public site; group_id links the department that runs it (its events).';

create table public.sermons (
    id uuid primary key default gen_random_uuid(),
    title_en text check (char_length(title_en) <= 200),
    title_vi text check (char_length(title_vi) <= 200),
    preacher text check (char_length(btrim(preacher)) <= 120),
    preached_on date,
    video_url text check (video_url ~ '^https://' and char_length(video_url) <= 500),
    audio_url text check (audio_url ~ '^https://' and char_length(audio_url) <= 500),
    summary_en text check (char_length(summary_en) <= 5000),
    summary_vi text check (char_length(summary_vi) <= 5000),
    publish_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint sermons_has_a_title
        check (coalesce(nullif(btrim(title_en), ''), nullif(btrim(title_vi), '')) is not null)
);
comment on table public.sermons is 'Sermons (Resources): links to the video or audio and a summary.';

create table public.books (
    id uuid primary key default gen_random_uuid(),
    title text not null check (char_length(btrim(title)) between 1 and 200),
    author text check (char_length(btrim(author)) <= 120),
    description_en text check (char_length(description_en) <= 5000),
    description_vi text check (char_length(description_vi) <= 5000),
    link_url text check (link_url ~ '^https://' and char_length(link_url) <= 500),
    file_path text unique check (file_path ~ '^books/[0-9a-f-]{36}\.pdf$'),
    file_name text check (char_length(file_name) <= 255),
    publish_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.books is 'Books (Resources): a link or a PDF file.';

do $$
declare t text;
begin
    foreach t in array array['posts', 'ministries', 'sermons', 'books'] loop
        execute format('create trigger set_updated_at before update on public.%I
                        for each row execute function public.set_updated_at()', t);
        execute format('create trigger audit after insert or update or delete on public.%I
                        for each row execute function audit.log_change()', t);
        execute format('alter table public.%I enable row level security', t);
        execute format('revoke all on public.%I from public, anon, authenticated', t);
        execute format('grant select, insert, update, delete on public.%I to authenticated', t);
        execute format('grant all on public.%I to service_role', t);
        execute format('create policy "Admin users read %s" on public.%I for select
                        to authenticated using ((select public.has_permission(''admin.access'')))', t, t);
        execute format('create policy "Content managers add %s" on public.%I for insert
                        to authenticated with check ((select public.has_permission(''content.manage'')))', t, t);
        execute format('create policy "Content managers edit %s" on public.%I for update
                        to authenticated using ((select public.has_permission(''content.manage'')))
                        with check ((select public.has_permission(''content.manage'')))', t, t);
        execute format('create policy "Content managers delete %s" on public.%I for delete
                        to authenticated using ((select public.has_permission(''content.manage'')))', t, t);
    end loop;
end $$;
-- posts.created_by is set by its default only.
revoke insert, update on public.posts from authenticated;
grant insert (id, kind, title_en, title_vi, body_en, body_vi, cover_path, publish_at),
      update (kind, title_en, title_vi, body_en, body_vi, cover_path, publish_at)
    on public.posts to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('content', 'content', false, 20971520,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

create policy "Admin users read content files"
    on storage.objects for select to authenticated
    using (bucket_id = 'content' and (select public.has_permission('admin.access')));
create policy "Content managers add content files"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'content' and (select public.has_permission('content.manage')));
create policy "Content managers delete content files"
    on storage.objects for delete to authenticated
    using (bucket_id = 'content' and (select public.has_permission('content.manage')));
