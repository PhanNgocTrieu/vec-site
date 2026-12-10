-- 004-members T015 (spec US2, plan D14): System admin links an admin account to a person
-- record, or unlinks it. Since T034 (plan D31) nobody updates people directly, so the link
-- goes through this function: users.manage (who manages accounts) and members.view (who
-- sees the record). One account links to at most one person (unique people.profile_id).
-- The audit trigger on people logs the change under the caller.

create function public.link_person_account(p_person_id uuid, p_profile_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
comment on function public.link_person_account(uuid, uuid) is
    'Link an admin account to a person record, or unlink it when no account is given (users.manage and '
    'members.view; 004 US2, plan D14).';

-- Accounts that are not linked to a person yet, for the link picker (users.manage).
create function public.unlinked_accounts()
returns table (id uuid, full_name text, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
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

revoke all on function public.link_person_account(uuid, uuid) from public, anon;
revoke all on function public.unlinked_accounts() from public, anon;
grant execute on function public.link_person_account(uuid, uuid) to authenticated;
grant execute on function public.unlinked_accounts() to authenticated;
