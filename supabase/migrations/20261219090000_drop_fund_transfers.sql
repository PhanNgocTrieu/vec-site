-- Drop transfers between funds (owner, 2026-12-19): a move of money from one fund to
-- another is now written in the description of an ordinary expense and income entry.
-- Finance is shown per fund: the overview lists the funds and a fund's page lists that
-- fund's money in and out.
--
-- Existing transfer rows are kept (finance rows are never deleted) and become ordinary
-- entries: transfer_out becomes an expense, transfer_in an income, with "Transfer out" or
-- "Transfer in" in front of the description. Signed amounts do not change, so no balance
-- changes. Then record_transfer(), the transfer kinds, transfer_id and the report columns
-- go.

-- 1. Turn the rows into ordinary entries. The guards stay off only for this update.
alter table public.finance_transactions disable trigger finance_before_write;
alter table public.finance_transactions disable trigger finance_transactions_guard;

update public.finance_transactions
set description = left(
        case kind when 'transfer_out' then 'Transfer out' else 'Transfer in' end
            || coalesce(': ' || description, ''),
        500),
    kind = case kind when 'transfer_out' then 'expense' else 'income' end,
    transfer_id = null
where transfer_id is not null;

alter table public.finance_transactions enable trigger finance_before_write;
alter table public.finance_transactions enable trigger finance_transactions_guard;

-- 2. Remove the feature.
drop policy "Direct writes are not transfers" on public.finance_transactions;
drop function public.record_transfer(uuid, uuid, uuid, uuid, bigint, date, text);

alter table public.finance_transactions drop constraint finance_transactions_transfer;
alter table public.finance_transactions drop constraint finance_transactions_kind_check;
alter table public.finance_transactions drop column transfer_id;
alter table public.finance_transactions
    add constraint finance_transactions_kind_check
    check (kind in ('income', 'expense', 'opening'));

comment on table public.finance_transactions is
    'The fund ledger: one row per income, expense or opening balance. Never deleted; voided rows stay and do not count (006 US4).';

-- 3. Functions that knew about transfers.
CREATE OR REPLACE FUNCTION "public"."finance_signed_amount"("p_kind" "text", "p_amount" bigint) RETURNS bigint
    LANGUAGE "sql" IMMUTABLE
    SET "search_path" TO ''
    AS $$
    select case when p_kind in ('income', 'opening') then p_amount else -p_amount end;
$$;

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
            if new.voided_at is distinct from old.voided_at
               or new.voided_by is distinct from old.voided_by
               or new.void_reason is distinct from old.void_reason then
                raise exception 'Void a transaction with void_transaction()' using errcode = '42501';
            end if;
        end if;
    else
        if not public.finance_internal() then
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
    where t.id = p_id;
    -- A paid expense request is waiting to be paid again.
    update public.expense_requests r
    set status = 'approved', transaction_id = null, paid_by = null, paid_at = null
    where r.transaction_id = target.id;
    perform set_config('finance.internal', 'off', true);
end;
$$;

comment on function public.void_transaction(uuid, text, integer) is
    'Void a transaction with a reason (006 US4).';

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
