-- 006-finance T004 (spec US7; plan D14, D15): expense requests from ministries and small
-- groups. Any admin user asks; Core Team, Core Team Leader or Head Unit approve (never their
-- own); the Treasurer pays and records the expense.
--
--   * status: pending -> approved -> paid, or pending -> rejected / cancelled.
--   * All writes go through the functions below (plan 3.4); requesters see their own
--     requests, reviewers and finance viewers see all.
--   * A quote or receipt goes to finance-files under expense-requests/<request id>/.
--   * Voiding the expense a request was paid with returns the request to approved.

create table public.expense_requests (
    id uuid primary key default gen_random_uuid(),
    requested_by uuid references public.profiles (id) on delete set null,
    group_id uuid references public.groups (id) on delete set null,
    purpose text not null check (char_length(btrim(purpose)) between 1 and 500),
    amount_estimate bigint not null check (amount_estimate > 0 and amount_estimate <= 100000000000),
    attachment_path text,
    status text not null default 'pending'
        check (status in ('pending', 'approved', 'rejected', 'cancelled', 'paid')),
    reviewed_by uuid references public.profiles (id) on delete set null,
    reviewed_at timestamptz,
    reject_reason text check (char_length(reject_reason) <= 500),
    transaction_id uuid references public.finance_transactions (id) on delete restrict,
    paid_by uuid references public.profiles (id) on delete set null,
    paid_at timestamptz,
    version int not null default 1,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    -- Nobody approves their own request (spec US7).
    constraint expense_requests_not_own check (reviewed_by <> requested_by),
    constraint expense_requests_attachment check (
        attachment_path is null or (
            attachment_path ~ '^expense-requests/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png)$'
            and split_part(attachment_path, '/', 2) = id::text)
    ),
    constraint expense_requests_status check (
        (status in ('pending', 'cancelled') and reviewed_at is null and transaction_id is null
            and paid_at is null)
        or (status = 'approved' and reviewed_at is not null and reject_reason is null
            and transaction_id is null and paid_at is null)
        or (status = 'rejected' and reviewed_at is not null
            and nullif(btrim(reject_reason), '') is not null and transaction_id is null)
        or (status = 'paid' and reviewed_at is not null and reject_reason is null
            and transaction_id is not null and paid_at is not null)
    )
);
comment on table public.expense_requests is
    'Requests to buy what a ministry or small group needs (006 US7).';
create index expense_requests_status_idx on public.expense_requests (status, created_at);
create index expense_requests_requested_by_idx on public.expense_requests (requested_by);
create index expense_requests_group_idx on public.expense_requests (group_id);
create index expense_requests_reviewed_by_idx on public.expense_requests (reviewed_by);
create index expense_requests_paid_by_idx on public.expense_requests (paid_by);
create unique index expense_requests_transaction_idx on public.expense_requests (transaction_id);

create function public.expense_requests_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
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
create trigger expense_requests_before_write before insert or update on public.expense_requests
    for each row execute function public.expense_requests_before_write();
create trigger finance_no_delete before delete on public.expense_requests
    for each row execute function public.finance_no_delete();

-- RLS (plan 3.4): read only; every write is a function.
alter table public.expense_requests enable row level security;
revoke all on public.expense_requests from anon, authenticated;
create policy "Requesters, reviewers and finance viewers read requests"
    on public.expense_requests for select to authenticated
    using (requested_by = (select auth.uid())
        or (select public.has_permission('expense_requests.review'))
        or (select public.has_permission('finance.view')));
grant select on public.expense_requests to authenticated;

create trigger audit after insert or update or delete on public.expense_requests
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code) values
    ('public.expense_requests', 'finance.view');

-- Quotes and receipts (plan D15): the requester adds one while the request is pending;
-- requester, reviewers and finance viewers read it.
create policy "Requesters, reviewers and finance viewers read request files"
    on storage.objects for select to authenticated
    using (
        bucket_id = 'finance-files'
        and (storage.foldername(name))[1] = 'expense-requests'
        and ((select public.has_permission('finance.view'))
             or (select public.has_permission('expense_requests.review'))
             or exists (select 1 from public.expense_requests r
                        where r.id::text = (storage.foldername(name))[2]
                          and r.requested_by = (select auth.uid())))
    );
create policy "Requesters add files to their pending requests"
    on storage.objects for insert to authenticated
    with check (
        bucket_id = 'finance-files'
        and (storage.foldername(name))[1] = 'expense-requests'
        and exists (select 1 from public.expense_requests r
                    where r.id::text = (storage.foldername(name))[2]
                      and r.requested_by = (select auth.uid())
                      and r.status = 'pending')
    );

-- ---------------------------------------------------------------------------
-- Functions (plan D7, D14)
-- ---------------------------------------------------------------------------
create function public.submit_expense_request(
    p_purpose text, p_amount_estimate bigint, p_group_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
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
comment on function public.submit_expense_request(text, bigint, uuid) is
    'Send an expense request (006 US7).';

-- Link the quote uploaded to the request's folder (the Storage policy checked the upload).
create function public.attach_expense_request_file(p_id uuid, p_path text, p_version int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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

create function public.cancel_expense_request(p_id uuid, p_version int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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

create function public.review_expense_request(
    p_id uuid, p_approve boolean, p_reason text, p_version int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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

-- The Treasurer pays an approved request: one expense row, linked, in one transaction.
create function public.pay_expense_request(
    p_id uuid, p_fund_id uuid, p_account_id uuid, p_amount bigint, p_occurred_on date,
    p_note text, p_version int, p_category_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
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

-- Work waiting for this user, for the count on the Finance menu (plan D21): requests to
-- review (not their own), approved requests and confirmed counts to record, counts to
-- confirm (not their own).
create function public.pending_finance_work_count()
returns int
language sql
stable
security definer
set search_path = ''
as $$
    select (case when public.has_permission('expense_requests.review') then
                (select count(*) from public.expense_requests r
                 where r.status = 'pending' and r.requested_by is distinct from auth.uid())
            else 0 end
          + case when public.has_permission('finance.record') then
                (select count(*) from public.expense_requests r where r.status = 'approved')
              + (select count(*) from public.offering_counts c where c.status = 'confirmed')
            else 0 end
          + case when public.has_permission('offering_counts.enter') then
                (select count(*) from public.offering_counts c
                 where c.status = 'pending' and c.created_by is distinct from auth.uid())
            else 0 end)::int;
$$;

-- Voiding a paid request's expense returns the request to approved.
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
    -- A paid expense request is waiting to be paid again (D14).
    update public.expense_requests r
    set status = 'approved', transaction_id = null, paid_by = null, paid_at = null
    where r.transaction_id = target.id;
    perform set_config('finance.internal', 'off', true);
end;
$$;

revoke all on function public.submit_expense_request(text, bigint, uuid),
    public.attach_expense_request_file(uuid, text, int),
    public.cancel_expense_request(uuid, int),
    public.review_expense_request(uuid, boolean, text, int),
    public.pay_expense_request(uuid, uuid, uuid, bigint, date, text, int, uuid),
    public.pending_finance_work_count()
    from public, anon;
grant execute on function public.submit_expense_request(text, bigint, uuid),
    public.attach_expense_request_file(uuid, text, int),
    public.cancel_expense_request(uuid, int),
    public.review_expense_request(uuid, boolean, text, int),
    public.pay_expense_request(uuid, uuid, uuid, bigint, date, text, int, uuid),
    public.pending_finance_work_count()
    to authenticated;
