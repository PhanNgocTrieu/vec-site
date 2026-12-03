-- 001-foundation T014: there must always be at least one active user who can manage users.
-- See specs/001-foundation/spec.md US2 and plan.md section 3.3.
--
-- The check runs at the end of the transaction (deferred), so a hand-over in one transaction
-- (assign the new manager, then remove the old one) works. It runs only when a change takes
-- users.manage away from someone who had it, so other edits are never blocked, even before the
-- first admin exists. Error code VEC01 lets the app show a clear, translated message.

-- Does this user currently hold users.manage, ignoring auth context?
-- (Parameter is not named user_id: that would clash with user_responsibilities.user_id.)
create function public.holds_user_management(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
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

create function public.active_user_manager_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
    select count(*) from public.profiles p
    where p.status = 'active' and public.holds_user_management(p.id);
$$;

create function public.ensure_user_manager_remains()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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

revoke all on function public.holds_user_management(uuid) from public, anon, authenticated;
revoke all on function public.active_user_manager_count() from public, anon, authenticated;
revoke all on function public.ensure_user_manager_remains() from public, anon, authenticated;

create constraint trigger ensure_user_manager_remains
    after update or delete on public.profiles
    deferrable initially deferred
    for each row execute function public.ensure_user_manager_remains();

create constraint trigger ensure_user_manager_remains
    after update or delete on public.user_responsibilities
    deferrable initially deferred
    for each row execute function public.ensure_user_manager_remains();
