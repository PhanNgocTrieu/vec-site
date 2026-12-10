-- 006-finance T008 (plan D14, D18): the group names finance forms offer. Choosing the
-- Treasury group (finance settings) and naming the ministry or small group of an expense
-- request must work for people without groups.view (a Treasurer who is Personnel, any
-- admin user sending a request). Names and kinds of groups in use only: no members.
create function public.finance_group_options()
returns table (id uuid, kind text, name_en text, name_vi text)
language plpgsql
stable
security definer
set search_path = ''
as $$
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
comment on function public.finance_group_options() is
    'Names of groups in use, for the finance forms (006 D14, D18).';
revoke all on function public.finance_group_options() from public, anon;
grant execute on function public.finance_group_options() to authenticated;
