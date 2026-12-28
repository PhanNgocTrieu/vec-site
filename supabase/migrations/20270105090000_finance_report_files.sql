-- Finance keeps report files only (spec decision 76, owner 2026-12-28).
--   * New table finance_reports: the church's finance reports as uploaded files, each filed
--     under a month. Every admin user reads (finance.view); Head Unit, Core Team Leader,
--     Core Team, System admin and Sub-admin add, edit and delete (finance.manage).
--   * Private bucket finance-reports: PDF and Excel, 20 MB.
--   * Dropped: funds, money accounts, categories, the ledger (donors, receipts, opening
--     balances) and its totals and reports.
--   * Expense requests stay: paying one only records how much was paid and when.

-- 1. Permissions -------------------------------------------------------------------------------
insert into public.permissions (code, description) values
    ('finance.manage', 'Upload, edit and delete finance report files; mark expense requests as paid');
update public.permissions set description = 'See and download finance report files'
    where code = 'finance.view';
insert into public.position_permissions (position_code, permission_code)
    select position_code, 'finance.manage' from public.position_permissions
    where permission_code = 'finance.record';
insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('system_admin', 'finance.manage'),
    ('sub_admin', 'finance.manage');

-- 2. Finance reports ---------------------------------------------------------------------------
create table public.finance_reports (
    id uuid primary key default gen_random_uuid(),
    -- The month the report is about: its first day.
    month date not null check (
        extract(day from month) = 1 and month between date '2000-01-01' and date '2200-12-01'),
    title text not null check (char_length(btrim(title)) between 1 and 200),
    note text check (char_length(note) <= 1000),
    file_path text not null unique check (file_path ~ '^[0-9a-f-]{36}\.(pdf|xls|xlsx)$'),
    file_name text not null check (char_length(file_name) between 1 and 255),
    file_size bigint not null check (file_size > 0),
    created_by uuid default auth.uid() references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.finance_reports is
    'Finance reports as uploaded files, by month (spec 3.2, decision 76).';
create index finance_reports_month_idx on public.finance_reports (month desc, created_at);
create index finance_reports_created_by_idx on public.finance_reports (created_by);

create trigger set_updated_at before update on public.finance_reports
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.finance_reports
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code)
    values ('public.finance_reports', 'finance.view');

alter table public.finance_reports enable row level security;
revoke all on public.finance_reports from public, anon, authenticated;
grant select, delete on public.finance_reports to authenticated;
grant insert (month, title, note, file_path, file_name, file_size)
    on public.finance_reports to authenticated;
-- The file itself is never swapped: delete the report and upload it again.
grant update (month, title, note) on public.finance_reports to authenticated;

create policy "Finance viewers read report files" on public.finance_reports
    for select to authenticated using ((select public.has_permission('finance.view')));
create policy "Finance managers add report files" on public.finance_reports
    for insert to authenticated with check ((select public.has_permission('finance.manage')));
create policy "Finance managers edit report files" on public.finance_reports
    for update to authenticated
    using ((select public.has_permission('finance.manage')))
    with check ((select public.has_permission('finance.manage')));
create policy "Finance managers delete report files" on public.finance_reports
    for delete to authenticated using ((select public.has_permission('finance.manage')));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
    ('finance-reports', 'finance-reports', false, 20971520,
     array['application/pdf', 'application/vnd.ms-excel',
           'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
create policy "Finance viewers read finance reports" on storage.objects
    for select to authenticated
    using (bucket_id = 'finance-reports' and (select public.has_permission('finance.view')));
create policy "Finance managers add finance reports" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'finance-reports' and (select public.has_permission('finance.manage')));
create policy "Finance managers delete finance reports" on storage.objects
    for delete to authenticated
    using (bucket_id = 'finance-reports' and (select public.has_permission('finance.manage')));

-- 3. Expense requests without the ledger -------------------------------------------------------
alter table public.expense_requests
    add column paid_amount bigint check (paid_amount > 0 and paid_amount <= 100000000000),
    add column paid_on date;
alter table public.expense_requests drop constraint expense_requests_status;

-- Requests already paid keep the amount and the day of their ledger entry.
do $$
begin
    perform set_config('finance.internal', 'on', true);
    update public.expense_requests r
    set paid_amount = t.amount, paid_on = t.occurred_on
    from public.finance_transactions t
    where t.id = r.transaction_id;
    perform set_config('finance.internal', 'off', true);
end;
$$;

alter table public.expense_requests drop column transaction_id;
alter table public.expense_requests add constraint expense_requests_status check (
    (status in ('pending', 'cancelled') and reviewed_at is null
        and paid_at is null and paid_amount is null and paid_on is null)
    or (status = 'approved' and reviewed_at is not null and reject_reason is null
        and paid_at is null and paid_amount is null and paid_on is null)
    or (status = 'rejected' and reviewed_at is not null
        and nullif(btrim(reject_reason), '') is not null
        and paid_at is null and paid_amount is null and paid_on is null)
    or (status = 'paid' and reviewed_at is not null and reject_reason is null
        and paid_at is not null and paid_amount is not null and paid_on is not null));

drop function public.pay_expense_request(uuid, uuid, uuid, bigint, date, text, integer, uuid);
create function public.pay_expense_request(
    p_id uuid, p_amount bigint, p_paid_on date, p_version integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    target public.expense_requests%rowtype;
begin
    if not (select public.has_permission('finance.manage')) then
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
    perform set_config('finance.internal', 'on', true);
    update public.expense_requests
    set status = 'paid', paid_amount = p_amount, paid_on = p_paid_on,
        paid_by = auth.uid(), paid_at = now()
    where id = p_id;
    perform set_config('finance.internal', 'off', true);
end;
$$;
revoke all on function public.pay_expense_request(uuid, bigint, date, integer)
    from public, anon, authenticated;
grant execute on function public.pay_expense_request(uuid, bigint, date, integer) to authenticated;

create or replace function public.pending_finance_work_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
    select (case when public.has_permission('expense_requests.review') then
                (select count(*) from public.expense_requests r
                 where r.status = 'pending' and r.requested_by is distinct from auth.uid())
            else 0 end
          + case when public.has_permission('finance.manage') then
                (select count(*) from public.expense_requests r where r.status = 'approved')
            else 0 end)::int;
$$;

-- Names of the people behind requests and report files, and of nobody else.
create or replace function public.finance_actor_names(p_ids uuid[])
returns table (id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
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
           or exists (select 1 from public.finance_reports f where f.created_by = p.id));
end;
$$;

create or replace function public.finance_group_options()
returns table (id uuid, kind text, name_en text, name_vi text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not (select public.has_permission('expense_requests.create')) then
        raise exception 'You cannot list groups here' using errcode = '42501';
    end if;
    return query
    select g.id, g.kind, g.name_en, g.name_vi from public.groups g
    where g.archived_at is null
    order by g.kind, g.name_en;
end;
$$;

-- 4. Members: donors are gone ------------------------------------------------------------------
create or replace function public.replace_account_person(p_created_id uuid, p_person_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    created public.people%rowtype;
begin
    select * into created from public.people p
    where p.id = p_created_id and p.from_account and p.profile_id is not null
    for update;
    if not found or p_created_id = p_person_id then
        return;
    end if;

    update public.people p set profile_id = null, from_account = false where p.id = created.id;
    update public.people p set
        profile_id = created.profile_id,
        other_name = coalesce(p.other_name, created.other_name),
        gender = coalesce(p.gender, created.gender),
        birth_date = coalesce(p.birth_date, created.birth_date),
        phone = coalesce(p.phone, created.phone),
        email = coalesce(p.email, created.email),
        address = coalesce(p.address, created.address),
        consent_on = coalesce(p.consent_on, created.consent_on)
    where p.id = p_person_id;

    delete from public.people p
    where p.id = created.id
      and not exists (select 1 from public.group_members x where x.person_id = p.id)
      and not exists (select 1 from public.leader_assignments x where x.person_id = p.id)
      and not exists (select 1 from public.person_milestones x where x.person_id = p.id)
      and not exists (select 1 from public.plan_tasks x where x.pic_person_id = p.id)
      and not exists (select 1 from public.plan_subtasks x where x.assignee_id = p.id)
      and not exists (select 1 from public.plan_program_items x where x.pic_person_id = p.id);
end;
$$;

-- 5. Drop the ledger ---------------------------------------------------------------------------
drop policy "Finance viewers read transaction files" on storage.objects;
drop policy "Recorders add transaction files" on storage.objects;

drop function public.void_transaction(uuid, text, integer);
drop function public.finance_summary(integer);
drop function public.finance_report(date, date);
drop function public.finance_donor_names(uuid[]);
drop table public.finance_transactions;
drop table public.finance_categories;
drop table public.money_accounts;
drop table public.funds;
drop function public.finance_transactions_guard();
drop function public.finance_before_write();
drop function public.finance_signed_amount(text, bigint);

delete from audit.table_permissions where table_name = 'public.finance_transactions';
delete from public.position_permissions
    where permission_code in ('finance.record', 'finance.manage_funds', 'finance.manage_categories');
delete from public.responsibility_permissions
    where permission_code in ('finance.record', 'finance.manage_funds', 'finance.manage_categories');
delete from public.permissions
    where code in ('finance.record', 'finance.manage_funds', 'finance.manage_categories');
