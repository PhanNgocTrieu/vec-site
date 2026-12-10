-- 006-finance T009 (spec US2: "ghi tên và giờ của cả hai người"; US7, US10): the names of
-- the people who acted on finance records, for the finance pages. Profiles are readable
-- only by their owner and user managers (001), so the pages read names here, as group
-- comments and pastoral notes do (004). Only admin accounts that made, confirmed, posted,
-- requested, reviewed, paid or commented on something in finance: not a user list.
create function public.finance_actor_names(p_ids uuid[])
returns table (id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not ((select public.has_permission('finance.view'))
            or (select public.has_permission('offering_counts.enter'))
            or (select public.has_permission('expense_requests.create'))) then
        raise exception 'You cannot see these names' using errcode = '42501';
    end if;
    return query
    select p.id, p.full_name from public.profiles p
    where p.id = any (p_ids)
      and (exists (select 1 from public.offering_counts c
                   where p.id in (c.created_by, c.confirmed_by, c.posted_by))
           or exists (select 1 from public.expense_requests r
                      where p.id in (r.requested_by, r.reviewed_by, r.paid_by))
           or exists (select 1 from public.finance_transactions t
                      where p.id in (t.created_by, t.voided_by))
           or exists (select 1 from public.finance_report_comments m where m.author_id = p.id)
           or exists (select 1 from public.accounting_period_events e where e.actor_id = p.id));
end;
$$;
comment on function public.finance_actor_names(uuid[]) is
    'Names of the admin users who acted on finance records (006 US2, US7, US10).';
revoke all on function public.finance_actor_names(uuid[]) from public, anon;
grant execute on function public.finance_actor_names(uuid[]) to authenticated;
