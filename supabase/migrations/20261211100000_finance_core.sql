-- 006-finance T001 (spec v1.0, plan D1–D7, D9–D11, D19, D20): permissions, funds, money
-- accounts, categories, accounting periods and the ledger.
--
--   * Money is bigint whole dong, always > 0; the direction is in `kind` (D1).
--   * One ledger, finance_transactions (D2): income, expense, opening (opening balance),
--     transfer_out / transfer_in (a pair sharing transfer_id). Balances are sums of rows
--     that are not voided, computed when read (D3).
--   * Nothing financial is ever deleted (D4): no delete policy and a trigger that refuses
--     DELETE even for the secret key. A wrong row is voided with a reason.
--   * A closed month is read only (D5): a trigger refuses insert, update and void when the
--     old or the new date falls in a closed month. close_period() closes in order;
--     reopen_period() needs a reason, kept in accounting_period_events.
--   * Full view (finance.view) reads the tables through RLS; the summary view
--     (finance.summary) gets no table at all, only finance_summary() (T005, D6).
--   * Writes: configuration lists straight to the tables under RLS; multi-row or state
--     changes through security definer functions (D7). Those functions set a
--     transaction-local flag (finance.internal) that lets them change rows the table
--     policies and triggers keep away from direct writes (pairs, voids).
--   * No real fund is inserted here (D10): the Treasurer adds them on the settings page.

-- ---------------------------------------------------------------------------
-- Permissions (plan 3.2)
-- ---------------------------------------------------------------------------
insert into public.permissions (code, description) values
    ('finance.view', 'See every finance record: transactions, donors, reports, exports, finance audit'),
    ('finance.summary', 'See finance totals by fund and month, without single records'),
    ('finance.record', 'Record income and expenses, transfers, voids, post counts, close months'),
    ('finance.manage_funds', 'Add and edit funds and money accounts, choose the treasury ministry'),
    ('finance.manage_categories', 'Add and edit income and expense categories'),
    ('finance.reopen', 'Reopen a closed month, with a reason'),
    ('offering_counts.enter', 'Enter offering counts and confirm counts entered by someone else'),
    ('expense_requests.create', 'Send expense requests and follow your own'),
    ('expense_requests.review', 'Approve or reject expense requests of others'),
    ('finance.comment', 'Comment on and mark monthly finance reports as checked');

insert into public.position_permissions (position_code, permission_code) values
    -- Head Unit
    ('pastoral_team', 'finance.view'),
    ('pastoral_team', 'finance.summary'),
    ('pastoral_team', 'finance.manage_funds'),
    ('pastoral_team', 'finance.reopen'),
    ('pastoral_team', 'expense_requests.create'),
    ('pastoral_team', 'expense_requests.review'),
    ('pastoral_team', 'finance.comment'),
    -- Core Team Leader (as Core Team, plus comments: plan 3.2, decided 2026-12-11)
    ('core_team_leader', 'finance.view'),
    ('core_team_leader', 'finance.summary'),
    ('core_team_leader', 'finance.manage_funds'),
    ('core_team_leader', 'finance.reopen'),
    ('core_team_leader', 'expense_requests.create'),
    ('core_team_leader', 'expense_requests.review'),
    ('core_team_leader', 'finance.comment'),
    -- Core Team
    ('deacon', 'finance.view'),
    ('deacon', 'finance.summary'),
    ('deacon', 'finance.manage_funds'),
    ('deacon', 'finance.reopen'),
    ('deacon', 'expense_requests.create'),
    ('deacon', 'expense_requests.review'),
    -- Group leads and deputies
    ('leader', 'finance.summary'),
    ('leader', 'expense_requests.create'),
    -- Personnel (Staff Team): opens the admin for the first time (decided 2026-12-11).
    ('staff', 'admin.access'),
    ('staff', 'finance.summary'),
    ('staff', 'expense_requests.create');

insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('treasurer', 'finance.view'),
    ('treasurer', 'finance.summary'),
    ('treasurer', 'finance.record'),
    ('treasurer', 'finance.manage_funds'),
    ('treasurer', 'finance.manage_categories'),
    ('treasurer', 'finance.reopen'),
    ('treasurer', 'expense_requests.create'),
    ('treasurer', 'finance.comment'),
    ('offering_counter', 'offering_counts.enter'),
    ('offering_counter', 'finance.summary'),
    ('offering_counter', 'expense_requests.create'),
    ('secretary', 'finance.summary'),
    ('secretary', 'expense_requests.create'),
    ('media', 'finance.summary'),
    ('media', 'expense_requests.create'),
    ('system_admin', 'finance.summary'),
    ('system_admin', 'expense_requests.create');

-- ---------------------------------------------------------------------------
-- Shared trigger functions
-- ---------------------------------------------------------------------------

-- True inside the finance functions below (and later finance migrations), which set it
-- for their own transaction only. Clients cannot set it: set_config is not exposed.
create function public.finance_internal()
returns boolean
language sql
stable
set search_path = ''
as $$
    select coalesce(current_setting('finance.internal', true), '') = 'on';
$$;

create function public.finance_no_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    raise exception 'Finance records are never deleted: void or archive them instead'
        using errcode = '55000';
end;
$$;
comment on function public.finance_no_delete() is
    'Refuses DELETE on finance tables, whoever asks (006 plan D4).';

-- version (plan D19), created_by, updated_at.
create function public.finance_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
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

-- ---------------------------------------------------------------------------
-- Settings, funds, money accounts, categories
-- ---------------------------------------------------------------------------
create table public.finance_settings (
    id boolean primary key default true check (id),
    -- The ministry whose supervising Core Team comments on reports (plan D18).
    treasury_group_id uuid references public.groups (id) on delete set null,
    updated_at timestamptz not null default now()
);
comment on table public.finance_settings is 'One row: finance settings (006 plan D18).';
insert into public.finance_settings (id) values (true);

create table public.funds (
    id uuid primary key default gen_random_uuid(),
    name_en text check (char_length(name_en) <= 80),
    name_vi text check (char_length(name_vi) <= 80),
    description_en text check (char_length(description_en) <= 500),
    description_vi text check (char_length(description_vi) <= 500),
    -- The fund offering counts go to by default (plan D9).
    receives_offerings boolean not null default false,
    sort_order int not null default 0,
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint funds_has_a_name check (
        coalesce(nullif(btrim(name_en), ''), nullif(btrim(name_vi), '')) is not null
    )
);
comment on table public.funds is 'Funds: configuration, never deleted, archived instead (006 US1).';
create unique index funds_one_offering_fund
    on public.funds (receives_offerings) where receives_offerings and archived_at is null;

create table public.money_accounts (
    id uuid primary key default gen_random_uuid(),
    kind text not null check (kind in ('cash', 'bank')),
    name text not null check (char_length(btrim(name)) between 1 and 80),
    bank_name text check (char_length(bank_name) <= 80),
    -- Only the last four digits are ever stored (plan D11).
    account_last4 text check (account_last4 ~ '^[0-9]{4}$'),
    sort_order int not null default 0,
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint money_accounts_bank_details check (
        (kind = 'bank' and nullif(btrim(bank_name), '') is not null and account_last4 is not null)
        or (kind = 'cash' and bank_name is null and account_last4 is null)
    )
);
comment on table public.money_accounts is
    'Where money is: cash or a bank account (bank name and last four digits only).';

create table public.finance_categories (
    id uuid primary key default gen_random_uuid(),
    direction text not null check (direction in ('income', 'expense')),
    name_en text check (char_length(name_en) <= 80),
    name_vi text check (char_length(name_vi) <= 80),
    sort_order int not null default 0,
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint finance_categories_has_a_name check (
        coalesce(nullif(btrim(name_en), ''), nullif(btrim(name_vi), '')) is not null
    )
);
comment on table public.finance_categories is
    'Income and expense categories for reports; managed by the Treasurer (006 US1).';

create trigger set_updated_at before update on public.finance_settings
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.funds
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.money_accounts
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.finance_categories
    for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Accounting periods (plan D5)
-- ---------------------------------------------------------------------------
create table public.accounting_periods (
    month date primary key check (extract(day from month) = 1),
    closed_at timestamptz,
    closed_by uuid references public.profiles (id) on delete set null
);
comment on table public.accounting_periods is
    'A month of the ledger; closed_at set = read only (006 US8). Rows appear on first close.';

create table public.accounting_period_events (
    id uuid primary key default gen_random_uuid(),
    month date not null references public.accounting_periods (month),
    action text not null check (action in ('close', 'reopen')),
    reason text check (char_length(reason) <= 500),
    actor_id uuid references public.profiles (id) on delete set null,
    at timestamptz not null default now(),
    constraint accounting_period_events_reason check (
        action <> 'reopen' or nullif(btrim(reason), '') is not null
    )
);
comment on table public.accounting_period_events is
    'Who closed and reopened which month, and why (006 US8).';
create index accounting_period_events_month_idx on public.accounting_period_events (month, at);

create function public.finance_month_closed(p_day date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.accounting_periods p
        where p.month = date_trunc('month', p_day)::date
          and p.closed_at is not null
    );
$$;
comment on function public.finance_month_closed(date) is
    'Whether the month of this day is closed (006 plan D5).';

-- ---------------------------------------------------------------------------
-- The ledger (plan D2)
-- ---------------------------------------------------------------------------
create table public.finance_transactions (
    id uuid primary key default gen_random_uuid(),
    occurred_on date not null,
    kind text not null
        check (kind in ('income', 'expense', 'opening', 'transfer_out', 'transfer_in')),
    fund_id uuid not null references public.funds (id) on delete restrict,
    account_id uuid not null references public.money_accounts (id) on delete restrict,
    amount bigint not null check (amount > 0 and amount <= 100000000000),
    description text check (char_length(description) <= 500),
    category_id uuid references public.finance_categories (id) on delete restrict,
    -- Named giving (006 US5, plan D12); anonymous once the person is erased (D13).
    donor_person_id uuid references public.people (id) on delete set null,
    transfer_id uuid,
    voided_at timestamptz,
    voided_by uuid references public.profiles (id) on delete set null,
    void_reason text check (char_length(void_reason) <= 500),
    version int not null default 1,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint finance_transactions_transfer check (
        (kind in ('transfer_out', 'transfer_in')) = (transfer_id is not null)
    ),
    constraint finance_transactions_donor check (donor_person_id is null or kind = 'income'),
    constraint finance_transactions_category check (
        category_id is null or kind in ('income', 'expense')
    ),
    constraint finance_transactions_void check (
        (voided_at is null and voided_by is null and void_reason is null)
        or (voided_at is not null and nullif(btrim(void_reason), '') is not null)
    )
);
comment on table public.finance_transactions is
    'The ledger: one row per income, expense, opening balance or half of a transfer. '
    'Never deleted; voided rows stay and do not count (006 US4).';
create index finance_transactions_date_idx on public.finance_transactions (occurred_on);
create index finance_transactions_fund_idx on public.finance_transactions (fund_id, occurred_on);
create index finance_transactions_account_idx
    on public.finance_transactions (account_id, occurred_on);
create index finance_transactions_category_idx on public.finance_transactions (category_id);
create index finance_transactions_donor_idx on public.finance_transactions (donor_person_id);
create index finance_transactions_transfer_idx on public.finance_transactions (transfer_id);
create index finance_transactions_created_by_idx on public.finance_transactions (created_by);
create index finance_transactions_voided_by_idx on public.finance_transactions (voided_by);

create trigger finance_before_write before insert or update on public.finance_transactions
    for each row execute function public.finance_before_write();

-- Closed months, references and what only the finance functions may change (D2, D5).
create function public.finance_transactions_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    category_direction text;
begin
    if tg_op = 'UPDATE' then
        -- Erasing a person (004 erase_person, plan D13) makes their gifts anonymous, even
        -- in a closed month: the only change allowed there.
        if old.donor_person_id is not null and new.donor_person_id is null
           and (to_jsonb(new) - array['donor_person_id', 'version', 'updated_at'])
             = (to_jsonb(old) - array['donor_person_id', 'version', 'updated_at']) then
            return new;
        end if;
        if public.finance_month_closed(old.occurred_on) then
            raise exception 'The month of % is closed: reopen it first', old.occurred_on
                using errcode = '55000';
        end if;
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

    if public.finance_month_closed(new.occurred_on) then
        raise exception 'The month of % is closed: reopen it first', new.occurred_on
            using errcode = '55000';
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
create trigger finance_transactions_guard before insert or update on public.finance_transactions
    for each row execute function public.finance_transactions_guard();

-- Nothing financial is deleted (D4).
create trigger finance_no_delete before delete on public.finance_transactions
    for each row execute function public.finance_no_delete();
create trigger finance_no_delete before delete on public.funds
    for each row execute function public.finance_no_delete();
create trigger finance_no_delete before delete on public.money_accounts
    for each row execute function public.finance_no_delete();
create trigger finance_no_delete before delete on public.finance_categories
    for each row execute function public.finance_no_delete();
create trigger finance_no_delete before delete on public.accounting_periods
    for each row execute function public.finance_no_delete();
create trigger finance_no_delete before delete on public.accounting_period_events
    for each row execute function public.finance_no_delete();
create trigger finance_no_delete before delete on public.finance_settings
    for each row execute function public.finance_no_delete();

-- ---------------------------------------------------------------------------
-- RLS (plan 3.4)
-- ---------------------------------------------------------------------------
alter table public.finance_settings enable row level security;
alter table public.funds enable row level security;
alter table public.money_accounts enable row level security;
alter table public.finance_categories enable row level security;
alter table public.accounting_periods enable row level security;
alter table public.accounting_period_events enable row level security;
alter table public.finance_transactions enable row level security;

revoke all on public.finance_settings, public.funds, public.money_accounts,
    public.finance_categories, public.accounting_periods, public.accounting_period_events,
    public.finance_transactions
    from public, anon, authenticated;

create policy "Finance viewers and fund managers read settings"
    on public.finance_settings for select to authenticated
    using ((select public.has_permission('finance.view'))
        or (select public.has_permission('finance.manage_funds')));
create policy "Fund managers edit settings"
    on public.finance_settings for update to authenticated
    using ((select public.has_permission('finance.manage_funds')))
    with check ((select public.has_permission('finance.manage_funds')));
grant select, update (treasury_group_id) on public.finance_settings to authenticated;

-- Offering counters pick a fund that is in use (006 US2), nothing else.
create policy "Finance viewers, fund managers and counters read funds"
    on public.funds for select to authenticated
    using ((select public.has_permission('finance.view'))
        or (select public.has_permission('finance.manage_funds'))
        or (archived_at is null and (select public.has_permission('offering_counts.enter'))));
create policy "Fund managers add funds"
    on public.funds for insert to authenticated
    with check ((select public.has_permission('finance.manage_funds')));
create policy "Fund managers edit funds"
    on public.funds for update to authenticated
    using ((select public.has_permission('finance.manage_funds')))
    with check ((select public.has_permission('finance.manage_funds')));
grant select on public.funds to authenticated;
grant insert (name_en, name_vi, description_en, description_vi, receives_offerings, sort_order)
    on public.funds to authenticated;
grant update (name_en, name_vi, description_en, description_vi, receives_offerings, sort_order,
              archived_at)
    on public.funds to authenticated;

create policy "Finance viewers and fund managers read money accounts"
    on public.money_accounts for select to authenticated
    using ((select public.has_permission('finance.view'))
        or (select public.has_permission('finance.manage_funds')));
create policy "Fund managers add money accounts"
    on public.money_accounts for insert to authenticated
    with check ((select public.has_permission('finance.manage_funds')));
create policy "Fund managers edit money accounts"
    on public.money_accounts for update to authenticated
    using ((select public.has_permission('finance.manage_funds')))
    with check ((select public.has_permission('finance.manage_funds')));
grant select on public.money_accounts to authenticated;
grant insert (kind, name, bank_name, account_last4, sort_order)
    on public.money_accounts to authenticated;
grant update (name, bank_name, account_last4, sort_order, archived_at)
    on public.money_accounts to authenticated;

create policy "Finance viewers and category managers read categories"
    on public.finance_categories for select to authenticated
    using ((select public.has_permission('finance.view'))
        or (select public.has_permission('finance.manage_categories')));
create policy "Category managers add categories"
    on public.finance_categories for insert to authenticated
    with check ((select public.has_permission('finance.manage_categories')));
create policy "Category managers edit categories"
    on public.finance_categories for update to authenticated
    using ((select public.has_permission('finance.manage_categories')))
    with check ((select public.has_permission('finance.manage_categories')));
grant select on public.finance_categories to authenticated;
grant insert (direction, name_en, name_vi, sort_order) on public.finance_categories to authenticated;
grant update (name_en, name_vi, sort_order, archived_at) on public.finance_categories to authenticated;

create policy "Finance viewers read periods"
    on public.accounting_periods for select to authenticated
    using ((select public.has_permission('finance.view')));
grant select on public.accounting_periods to authenticated;
create policy "Finance viewers read period events"
    on public.accounting_period_events for select to authenticated
    using ((select public.has_permission('finance.view')));
grant select on public.accounting_period_events to authenticated;

create policy "Finance viewers read the ledger"
    on public.finance_transactions for select to authenticated
    using ((select public.has_permission('finance.view')));
create policy "Recorders add transactions"
    on public.finance_transactions for insert to authenticated
    with check ((select public.has_permission('finance.record')));
create policy "Recorders edit transactions"
    on public.finance_transactions for update to authenticated
    using ((select public.has_permission('finance.record')))
    with check ((select public.has_permission('finance.record')));
grant select on public.finance_transactions to authenticated;
grant insert (occurred_on, kind, fund_id, account_id, amount, description, category_id,
              donor_person_id)
    on public.finance_transactions to authenticated;
grant update (occurred_on, fund_id, account_id, amount, description, category_id,
              donor_person_id)
    on public.finance_transactions to authenticated;
-- Direct writes add income, expenses and opening balances only (transfers: record_transfer).
create policy "Direct writes are not transfers"
    on public.finance_transactions as restrictive for insert to authenticated
    with check (kind in ('income', 'expense', 'opening') or (select public.finance_internal()));

-- ---------------------------------------------------------------------------
-- Audit (plan D20): full before/after, shown only to finance.view.
-- ---------------------------------------------------------------------------
create trigger audit after insert or update or delete on public.finance_settings
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.funds
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.money_accounts
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.finance_categories
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.accounting_periods
    for each row execute function audit.log_change('month');
create trigger audit after insert or update or delete on public.finance_transactions
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code) values
    ('public.finance_settings', 'finance.view'),
    ('public.funds', 'finance.view'),
    ('public.money_accounts', 'finance.view'),
    ('public.finance_categories', 'finance.view'),
    ('public.accounting_periods', 'finance.view'),
    ('public.finance_transactions', 'finance.view');

-- ---------------------------------------------------------------------------
-- Transfers and voids (plan D2, D4)
-- ---------------------------------------------------------------------------

-- Move money between two funds, two money accounts, or both, on one day. Returns the
-- transfer_id shared by the pair.
create function public.record_transfer(
    p_from_fund uuid,
    p_from_account uuid,
    p_to_fund uuid,
    p_to_account uuid,
    p_amount bigint,
    p_occurred_on date,
    p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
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
comment on function public.record_transfer(uuid, uuid, uuid, uuid, bigint, date, text) is
    'A transfer between funds and/or money accounts: a matching pair of rows (006 US4).';

-- Void a transaction (and its pair) with a reason. p_version: the version the caller saw
-- (plan D19).
create function public.void_transaction(p_id uuid, p_reason text, p_version int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
    where t.id = p_id
       or (target.transfer_id is not null and t.transfer_id = target.transfer_id);
    perform set_config('finance.internal', 'off', true);
end;
$$;
comment on function public.void_transaction(uuid, text, int) is
    'Void a transaction with a reason; a transfer is voided as a pair (006 US4).';

-- ---------------------------------------------------------------------------
-- Closing and reopening months (plan D5)
-- ---------------------------------------------------------------------------

-- Close a month (any day of it). Months close in order: an earlier month with
-- transactions must be closed first. The page warns about offering counts not posted yet
-- (T003) before calling this.
create function public.close_period(p_month date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    first_day date := date_trunc('month', p_month)::date;
begin
    if not (select public.has_permission('finance.record')) then
        raise exception 'You cannot close months' using errcode = '42501';
    end if;
    if first_day > date_trunc('month', current_date)::date then
        raise exception 'A month that has not started cannot be closed' using errcode = '22023';
    end if;
    if public.finance_month_closed(first_day) then
        raise exception 'This month is already closed' using errcode = '55000';
    end if;
    if exists (
        select 1 from public.finance_transactions t
        where t.occurred_on < first_day
          and not public.finance_month_closed(t.occurred_on)
    ) then
        raise exception 'Close the earlier months first' using errcode = '55000';
    end if;
    insert into public.accounting_periods (month, closed_at, closed_by)
    values (first_day, now(), auth.uid())
    on conflict (month) do update set closed_at = now(), closed_by = auth.uid();
    insert into public.accounting_period_events (month, action, actor_id)
    values (first_day, 'close', auth.uid());
end;
$$;
comment on function public.close_period(date) is
    'Close a month of the ledger, in order (006 US8).';

-- Reopen a closed month with a reason. Later closed months are reopened first, so
-- closed months always form an unbroken run from the start.
create function public.reopen_period(p_month date, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    first_day date := date_trunc('month', p_month)::date;
begin
    if not (select public.has_permission('finance.reopen')) then
        raise exception 'You cannot reopen months' using errcode = '42501';
    end if;
    if nullif(btrim(p_reason), '') is null then
        raise exception 'Give a reason' using errcode = '22023';
    end if;
    if not public.finance_month_closed(first_day) then
        raise exception 'This month is not closed' using errcode = '55000';
    end if;
    if exists (
        select 1 from public.accounting_periods p
        where p.month > first_day and p.closed_at is not null
    ) then
        raise exception 'Reopen the later months first' using errcode = '55000';
    end if;
    update public.accounting_periods set closed_at = null, closed_by = null
    where month = first_day;
    insert into public.accounting_period_events (month, action, reason, actor_id)
    values (first_day, 'reopen', btrim(p_reason), auth.uid());
end;
$$;
comment on function public.reopen_period(date, text) is
    'Reopen a closed month with a reason, latest first (006 US8).';

revoke all on function public.record_transfer(uuid, uuid, uuid, uuid, bigint, date, text),
    public.void_transaction(uuid, text, int), public.close_period(date),
    public.reopen_period(date, text), public.finance_month_closed(date)
    from public, anon;
grant execute on function public.record_transfer(uuid, uuid, uuid, uuid, bigint, date, text),
    public.void_transaction(uuid, text, int), public.close_period(date),
    public.reopen_period(date, text), public.finance_month_closed(date)
    to authenticated;
