-- 006-finance T005 (spec US5, US9, US10; plan D6, D12, D16, D18): reports, the summary
-- level, donor names, comments and reviews on monthly reports.
--
--   * finance_report(): the detailed report (finance.view), one source for the page, the
--     Excel file and the print page. Runs as the caller: RLS applies.
--   * finance_summary(): totals only (finance.summary), security definer, because the
--     summary level reads no finance table (D6).
--   * finance_donor_names(): names of donors for finance viewers, who cannot read people.
--   * can_comment_finance(): finance.comment, or the Core Team member the Treasury group
--     (finance_settings.treasury_group_id) reports to on the org chart (D18).

-- ---------------------------------------------------------------------------
-- Reports (D16)
-- ---------------------------------------------------------------------------

-- Signed effect of a ledger row on its fund's balance.
create function public.finance_signed_amount(p_kind text, p_amount bigint)
returns bigint
language sql
immutable
set search_path = ''
as $$
    select case when p_kind in ('income', 'opening', 'transfer_in') then p_amount else -p_amount end;
$$;

-- The detailed report for the months p_from..p_to (any day of each; both included):
--   funds: opening balance, opening entries, income, expense, transfers in and out, closing
--          balance (every fund in use, and archived funds with rows in or before the period);
--   categories: income and expense totals by category (null = no category);
--   months: income and expense per fund and month (for the year view);
--   voided: voided rows of the period, listed apart.
-- Voided rows never count. closing = opening + opening entries + income + transfers in
-- - expense - transfers out.
create function public.finance_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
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
comment on function public.finance_report(date, date) is
    'The detailed finance report for a range of months (006 US9, finance.view).';

-- Totals only (D6): per fund and month of a year, income, expense and the balance at the
-- end of the month. Funds in use, and archived funds with rows up to that year.
create function public.finance_summary(p_year int)
returns table (
    month date,
    fund_id uuid,
    name_en text,
    name_vi text,
    income bigint,
    expense bigint,
    closing_balance bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not (select public.has_permission('finance.summary')) then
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
comment on function public.finance_summary(int) is
    'Finance totals by fund and month, without any detail (006 US9, finance.summary).';

-- ---------------------------------------------------------------------------
-- Donor names (D12)
-- ---------------------------------------------------------------------------
create function public.finance_donor_names(p_ids uuid[])
returns table (id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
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
comment on function public.finance_donor_names(uuid[]) is
    'Names of donors on the ledger, for finance viewers (006 US5).';

-- ---------------------------------------------------------------------------
-- Comments and reviews of monthly reports (D18)
-- ---------------------------------------------------------------------------
create function public.can_comment_finance()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(
        (select public.has_permission('finance.comment'))
        or ((select public.has_permission('groups.manage_reporting')) and exists (
            select 1 from public.finance_settings s
            join public.groups g on g.id = s.treasury_group_id
            where g.archived_at is null
              and g.reports_to_person_id = (select public.my_person_id()))),
        false);
$$;
comment on function public.can_comment_finance() is
    'finance.comment, or the Core Team member the Treasury group reports to (006 US10).';

create table public.finance_report_comments (
    id uuid primary key default gen_random_uuid(),
    month date not null check (extract(day from month) = 1),
    author_id uuid references public.profiles (id) on delete set null default auth.uid(),
    body text not null check (char_length(btrim(body)) between 1 and 2000),
    created_at timestamptz not null default now(),
    edited_at timestamptz
);
comment on table public.finance_report_comments is
    'Questions and answers on a monthly finance report; never deleted (006 US10).';
create index finance_report_comments_month_idx on public.finance_report_comments (month, created_at);
create index finance_report_comments_author_idx on public.finance_report_comments (author_id);

-- A surrogate key, so a review stays (without a name) if its reviewer's account is removed:
-- finance rows are never deleted.
create table public.finance_report_reviews (
    id uuid primary key default gen_random_uuid(),
    month date not null check (extract(day from month) = 1),
    reviewer_id uuid references public.profiles (id) on delete set null default auth.uid(),
    reviewed_at timestamptz not null default now(),
    unique (month, reviewer_id)
);
comment on table public.finance_report_reviews is
    'Who checked a monthly report, and when (006 US10).';
create index finance_report_reviews_reviewer_idx on public.finance_report_reviews (reviewer_id);

-- Authors change the text only; edited_at is set here.
create function public.finance_report_comments_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.id := old.id;
    new.month := old.month;
    new.author_id := old.author_id;
    new.created_at := old.created_at;
    new.edited_at := now();
    return new;
end;
$$;
create trigger before_update before update on public.finance_report_comments
    for each row execute function public.finance_report_comments_before_update();
create trigger finance_no_delete before delete on public.finance_report_comments
    for each row execute function public.finance_no_delete();
create trigger finance_no_delete before delete on public.finance_report_reviews
    for each row execute function public.finance_no_delete();

alter table public.finance_report_comments enable row level security;
alter table public.finance_report_reviews enable row level security;
revoke all on public.finance_report_comments, public.finance_report_reviews from anon, authenticated;

create policy "Commenters and finance viewers read comments"
    on public.finance_report_comments for select to authenticated
    using ((select public.can_comment_finance()) or (select public.has_permission('finance.view')));
create policy "Commenters write comments"
    on public.finance_report_comments for insert to authenticated
    with check ((select public.can_comment_finance()) and author_id = (select auth.uid()));
create policy "Authors edit their comments"
    on public.finance_report_comments for update to authenticated
    using ((select public.can_comment_finance()) and author_id = (select auth.uid()))
    with check (author_id = (select auth.uid()));
grant select on public.finance_report_comments to authenticated;
grant insert (month, body) on public.finance_report_comments to authenticated;
grant update (body) on public.finance_report_comments to authenticated;

create policy "Commenters and finance viewers read reviews"
    on public.finance_report_reviews for select to authenticated
    using ((select public.can_comment_finance()) or (select public.has_permission('finance.view')));
create policy "Commenters mark a month reviewed"
    on public.finance_report_reviews for insert to authenticated
    with check ((select public.can_comment_finance()) and reviewer_id = (select auth.uid()));
grant select on public.finance_report_reviews to authenticated;
grant insert (month) on public.finance_report_reviews to authenticated;

create trigger audit after insert or update or delete on public.finance_report_comments
    for each row execute function audit.log_change();
create trigger audit after insert or update or delete on public.finance_report_reviews
    for each row execute function audit.log_change();
insert into audit.table_permissions (table_name, permission_code) values
    ('public.finance_report_comments', 'finance.view'),
    ('public.finance_report_reviews', 'finance.view');

revoke all on function public.finance_signed_amount(text, bigint),
    public.finance_report(date, date), public.finance_summary(int),
    public.finance_donor_names(uuid[]), public.can_comment_finance()
    from public, anon;
grant execute on function public.finance_signed_amount(text, bigint),
    public.finance_report(date, date), public.finance_summary(int),
    public.finance_donor_names(uuid[]), public.can_comment_finance()
    to authenticated;
