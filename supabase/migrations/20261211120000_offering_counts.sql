-- 006-finance T003 (spec US2, US3; plan D8, D9): offering counts confirmed by two people,
-- then posted to the ledger by the Treasurer.
--
--   * offering_counts: one service; status pending -> confirmed -> posted, or
--     pending -> mismatch -> pending (the person who made it corrects it).
--   * offering_count_lines: one total per fund (no denominations, spec v1.0).
--   * Counters write their own counts while pending or in mismatch (RLS); confirming,
--     reporting a mismatch and posting go through the functions below.
--   * confirmed_by <> created_by is a table constraint: two distinct people, always.
--   * Posting adds one income row per line, dated the service day; voiding any of them
--     voids the whole posting and returns the count to confirmed.
--   * Nothing is deleted (plan D4); a line is changed, never removed.

create table public.offering_counts (
    id uuid primary key default gen_random_uuid(),
    service_date date not null,
    service_name text not null check (char_length(btrim(service_name)) between 1 and 120),
    status text not null default 'pending'
        check (status in ('pending', 'mismatch', 'confirmed', 'posted')),
    note text check (char_length(note) <= 500),
    mismatch_note text check (char_length(mismatch_note) <= 500),
    confirmed_by uuid references public.profiles (id) on delete set null,
    confirmed_at timestamptz,
    posted_by uuid references public.profiles (id) on delete set null,
    posted_at timestamptz,
    version int not null default 1,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    -- Two distinct people (CLAUDE.md finance rules, plan D8).
    constraint offering_counts_two_people check (confirmed_by <> created_by),
    constraint offering_counts_status check (
        (status in ('pending', 'mismatch') and confirmed_at is null and posted_at is null
            and confirmed_by is null and posted_by is null)
        or (status = 'confirmed' and confirmed_at is not null and posted_at is null
            and posted_by is null)
        or (status = 'posted' and confirmed_at is not null and posted_at is not null)
    ),
    constraint offering_counts_mismatch_note check (
        status <> 'mismatch' or nullif(btrim(mismatch_note), '') is not null
    )
);
comment on table public.offering_counts is
    'An offering count after a service, confirmed by a second person (006 US2).';
create index offering_counts_status_idx on public.offering_counts (status, service_date);
create index offering_counts_created_by_idx on public.offering_counts (created_by);
create index offering_counts_confirmed_by_idx on public.offering_counts (confirmed_by);
create index offering_counts_posted_by_idx on public.offering_counts (posted_by);

create table public.offering_count_lines (
    count_id uuid not null references public.offering_counts (id) on delete restrict,
    fund_id uuid not null references public.funds (id) on delete restrict,
    amount bigint not null check (amount > 0 and amount <= 100000000000),
    primary key (count_id, fund_id)
);
comment on table public.offering_count_lines is
    'The total of an offering count for one fund, in VND (006 US2).';
create index offering_count_lines_fund_idx on public.offering_count_lines (fund_id);

-- The ledger rows a count was posted as (US3).
alter table public.finance_transactions
    add column offering_count_id uuid references public.offering_counts (id) on delete restrict;
alter table public.finance_transactions
    add constraint finance_transactions_offering_count check (
        offering_count_id is null or kind = 'income'
    );
create index finance_transactions_offering_count_idx
    on public.finance_transactions (offering_count_id);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create trigger finance_before_write before insert or update on public.offering_counts
    for each row execute function public.finance_before_write();

-- What only the functions change; a count corrected after a mismatch is pending again.
create function public.offering_counts_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if public.finance_internal() then
        return new;
    end if;
    if tg_op = 'INSERT' then
        if new.status <> 'pending' then
            raise exception 'A new count is pending' using errcode = '22023';
        end if;
        return new;
    end if;
    if old.status not in ('pending', 'mismatch') then
        raise exception 'A confirmed count cannot change' using errcode = '55000';
    end if;
    if new.status is distinct from old.status then
        raise exception 'Confirm, report a mismatch or post with the count functions'
            using errcode = '42501';
    end if;
    new.status := 'pending';
    return new;
end;
$$;
create trigger offering_counts_guard before insert or update on public.offering_counts
    for each row execute function public.offering_counts_guard();

-- Lines change only while their count does; changing one touches the count, so its version
-- moves (a confirmation against the old amounts fails) and a mismatch becomes pending.
-- security definer: counters do not see archived funds, but must be told they are archived.
create function public.offering_count_lines_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not public.finance_internal() and not exists (
        select 1 from public.offering_counts c
        where c.id = new.count_id and c.status in ('pending', 'mismatch')
    ) then
        raise exception 'A confirmed count cannot change' using errcode = '55000';
    end if;
    if tg_op = 'UPDATE' and new.count_id is distinct from old.count_id then
        raise exception 'A line stays on its count' using errcode = '22023';
    end if;
    if (tg_op = 'INSERT' or new.fund_id is distinct from old.fund_id)
       and exists (select 1 from public.funds f where f.id = new.fund_id and f.archived_at is not null) then
        raise exception 'This fund is archived' using errcode = '22023';
    end if;
    return new;
end;
$$;
create trigger offering_count_lines_guard before insert or update on public.offering_count_lines
    for each row execute function public.offering_count_lines_guard();

-- security definer: counters may not write updated_at themselves; RLS on the line already
-- checked that this is their own open count.
create function public.offering_count_lines_touch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not public.finance_internal() then
        update public.offering_counts set updated_at = now() where id = new.count_id;
    end if;
    return null;
end;
$$;
create trigger offering_count_lines_touch after insert or update on public.offering_count_lines
    for each row execute function public.offering_count_lines_touch();

create trigger finance_no_delete before delete on public.offering_counts
    for each row execute function public.finance_no_delete();
create trigger finance_no_delete before delete on public.offering_count_lines
    for each row execute function public.finance_no_delete();

-- Ledger rows of a count change only by voiding them (D8); voiding returns the count.
create or replace function public.finance_transactions_guard()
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
            -- Two people confirmed these amounts (D8): only the receipt may be added.
            if old.offering_count_id is not null
               and (to_jsonb(new) - array['attachment_path', 'version', 'updated_at'])
                 is distinct from (to_jsonb(old) - array['attachment_path', 'version', 'updated_at']) then
                raise exception 'Transactions of an offering count change only by voiding them'
                    using errcode = '55000';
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

-- ---------------------------------------------------------------------------
-- RLS (plan 3.4)
-- ---------------------------------------------------------------------------
alter table public.offering_counts enable row level security;
alter table public.offering_count_lines enable row level security;
revoke all on public.offering_counts, public.offering_count_lines from anon, authenticated;

-- Counters see the counts they made or confirmed and those waiting for a second person.
create function public.can_see_offering_count(p_count public.offering_counts)
returns boolean
language sql
stable
set search_path = ''
as $$
    select (select public.has_permission('finance.view'))
        or ((select public.has_permission('offering_counts.enter'))
            and (p_count.status = 'pending'
                 or p_count.created_by = (select auth.uid())
                 or p_count.confirmed_by = (select auth.uid())));
$$;

create policy "Finance viewers and counters read counts"
    on public.offering_counts for select to authenticated
    using (public.can_see_offering_count(offering_counts));
create policy "Counters add counts"
    on public.offering_counts for insert to authenticated
    with check ((select public.has_permission('offering_counts.enter'))
        and created_by = (select auth.uid()));
create policy "Counters correct their own open counts"
    on public.offering_counts for update to authenticated
    using ((select public.has_permission('offering_counts.enter'))
        and created_by = (select auth.uid()) and status in ('pending', 'mismatch'))
    with check (created_by = (select auth.uid()));
grant select on public.offering_counts to authenticated;
grant insert (service_date, service_name, note) on public.offering_counts to authenticated;
grant update (service_date, service_name, note) on public.offering_counts to authenticated;

create policy "Lines follow their count"
    on public.offering_count_lines for select to authenticated
    using (exists (select 1 from public.offering_counts c where c.id = count_id));
create policy "Counters add lines to their own open counts"
    on public.offering_count_lines for insert to authenticated
    with check ((select public.has_permission('offering_counts.enter')) and exists (
        select 1 from public.offering_counts c
        where c.id = count_id and c.created_by = (select auth.uid())
          and c.status in ('pending', 'mismatch')));
create policy "Counters change lines of their own open counts"
    on public.offering_count_lines for update to authenticated
    using ((select public.has_permission('offering_counts.enter')) and exists (
        select 1 from public.offering_counts c
        where c.id = count_id and c.created_by = (select auth.uid())
          and c.status in ('pending', 'mismatch')));
grant select on public.offering_count_lines to authenticated;
grant insert (count_id, fund_id, amount) on public.offering_count_lines to authenticated;
grant update (fund_id, amount) on public.offering_count_lines to authenticated;

-- ---------------------------------------------------------------------------
-- Audit (plan D20)
-- ---------------------------------------------------------------------------
create trigger audit after insert or update or delete on public.offering_counts
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.offering_count_lines
    for each row execute function audit.log_change('count_id', 'fund_id');
insert into audit.table_permissions (table_name, permission_code) values
    ('public.offering_counts', 'finance.view'),
    ('public.offering_count_lines', 'finance.view');

-- ---------------------------------------------------------------------------
-- Confirm, mismatch, post (plan D7, D8)
-- ---------------------------------------------------------------------------

-- The second person confirms. p_version: the version they saw; if the counter changed the
-- amounts since, or someone confirmed first, nothing is written.
create function public.confirm_offering_count(p_id uuid, p_version int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    target public.offering_counts%rowtype;
begin
    if not (select public.has_permission('offering_counts.enter')) then
        raise exception 'You cannot confirm offering counts' using errcode = '42501';
    end if;
    select * into target from public.offering_counts c where c.id = p_id for update;
    if not found then
        raise exception 'Count not found' using errcode = 'P0002';
    end if;
    if target.created_by = auth.uid() then
        raise exception 'A second person must confirm your count' using errcode = '42501';
    end if;
    if target.status <> 'pending' then
        raise exception 'This count is not waiting for confirmation' using errcode = '55000';
    end if;
    if target.version <> p_version then
        raise exception 'The count changed: check the amounts again' using errcode = '40001';
    end if;
    if not exists (select 1 from public.offering_count_lines l where l.count_id = p_id) then
        raise exception 'This count has no amount' using errcode = '22023';
    end if;
    perform set_config('finance.internal', 'on', true);
    update public.offering_counts
    set status = 'confirmed', confirmed_by = auth.uid(), confirmed_at = now()
    where id = p_id;
    perform set_config('finance.internal', 'off', true);
end;
$$;
comment on function public.confirm_offering_count(uuid, int) is
    'A second person confirms an offering count (006 US2).';

-- The second person's count differs: back to the person who made it, with a note.
create function public.mark_count_mismatch(p_id uuid, p_note text, p_version int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    target public.offering_counts%rowtype;
begin
    if not (select public.has_permission('offering_counts.enter')) then
        raise exception 'You cannot check offering counts' using errcode = '42501';
    end if;
    if nullif(btrim(p_note), '') is null then
        raise exception 'Say what does not match' using errcode = '22023';
    end if;
    select * into target from public.offering_counts c where c.id = p_id for update;
    if not found then
        raise exception 'Count not found' using errcode = 'P0002';
    end if;
    if target.created_by = auth.uid() then
        raise exception 'A second person must check your count' using errcode = '42501';
    end if;
    if target.status <> 'pending' then
        raise exception 'This count is not waiting for confirmation' using errcode = '55000';
    end if;
    if target.version <> p_version then
        raise exception 'The count changed: check the amounts again' using errcode = '40001';
    end if;
    perform set_config('finance.internal', 'on', true);
    update public.offering_counts set status = 'mismatch', mismatch_note = btrim(p_note)
    where id = p_id;
    perform set_config('finance.internal', 'off', true);
end;
$$;
comment on function public.mark_count_mismatch(uuid, text, int) is
    'The second person reports a different amount; the count goes back to its maker (006 US2).';

-- The Treasurer posts a confirmed count: one income row per fund, dated the service day,
-- into the money account chosen. Once only; the trigger refuses a closed month.
create function public.post_offering_count(p_id uuid, p_account_id uuid, p_version int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    target public.offering_counts%rowtype;
begin
    if not (select public.has_permission('finance.record')) then
        raise exception 'You cannot post offering counts' using errcode = '42501';
    end if;
    select * into target from public.offering_counts c where c.id = p_id for update;
    if not found then
        raise exception 'Count not found' using errcode = 'P0002';
    end if;
    if target.status = 'posted' then
        raise exception 'This count is already posted' using errcode = '55000';
    end if;
    if target.status <> 'confirmed' then
        raise exception 'Two people must confirm the count first' using errcode = '55000';
    end if;
    if target.version <> p_version then
        raise exception 'Someone changed this count: reload it' using errcode = '40001';
    end if;
    perform set_config('finance.internal', 'on', true);
    insert into public.finance_transactions
        (occurred_on, kind, fund_id, account_id, amount, description, offering_count_id)
    select target.service_date, 'income', l.fund_id, p_account_id, l.amount,
           target.service_name, p_id
    from public.offering_count_lines l
    where l.count_id = p_id;
    update public.offering_counts set status = 'posted', posted_by = auth.uid(), posted_at = now()
    where id = p_id;
    perform set_config('finance.internal', 'off', true);
end;
$$;
comment on function public.post_offering_count(uuid, uuid, int) is
    'Post a confirmed offering count to the ledger, once (006 US3).';

-- Voiding a posted count's transaction voids the whole posting and returns the count.
create or replace function public.void_transaction(p_id uuid, p_reason text, p_version int)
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
    where t.voided_at is null
      and (t.id = p_id
           or (target.transfer_id is not null and t.transfer_id = target.transfer_id)
           or (target.offering_count_id is not null
               and t.offering_count_id = target.offering_count_id));
    -- An offering count's posting is voided whole; the count can be posted again (D8).
    if target.offering_count_id is not null then
        update public.offering_counts c
        set status = 'confirmed', posted_at = null, posted_by = null
        where c.id = target.offering_count_id;
    end if;
    perform set_config('finance.internal', 'off', true);
end;
$$;

revoke all on function public.confirm_offering_count(uuid, int),
    public.mark_count_mismatch(uuid, text, int), public.post_offering_count(uuid, uuid, int),
    public.can_see_offering_count(public.offering_counts)
    from public, anon;
grant execute on function public.confirm_offering_count(uuid, int),
    public.mark_count_mismatch(uuid, text, int), public.post_offering_count(uuid, uuid, int),
    public.can_see_offering_count(public.offering_counts)
    to authenticated;
