-- Sub-admin (owner, 2026-12-24): a second responsibility that runs the system like a System
-- admin, users included, but never stands above one. Only who holds the new permission
-- users.manage_admins (System admin) may:
--   - give or take away a responsibility that carries it (System admin);
--   - edit, remove or change the responsibilities of an account that holds it.
-- Triggers enforce it, so it covers direct table writes as well as update_user_access() and
-- remove_user(). Requests without a signed-in user (server scripts, Auth) are not limited.
-- The last person who cannot be lost is now the last System admin: a sub-admin alone could
-- never appoint one again.

insert into public.permissions (code, description) values
    ('users.manage_admins', 'Give and take away System admin, edit and remove System admins');

insert into public.responsibilities (code, name_en, name_vi, sort_order) values
    ('sub_admin', 'Sub-admin', 'Quản trị viên phụ', 20);

insert into public.responsibility_permissions (responsibility_code, permission_code)
values ('system_admin', 'users.manage_admins');
insert into public.responsibility_permissions (responsibility_code, permission_code)
select 'sub_admin', code from public.permissions where code <> 'users.manage_admins';

-- 1. Who is protected ----------------------------------------------------------------------

create function public.is_admin_account(p_user_id uuid) returns boolean
    language sql stable security definer
    set search_path = ''
    as $$
    select exists (
        select 1
        from public.user_responsibilities ur
        join public.responsibility_permissions rp on rp.responsibility_code = ur.responsibility_code
        where ur.user_id = p_user_id and rp.permission_code = 'users.manage_admins'
    );
$$;
comment on function public.is_admin_account(uuid) is
    'True when the account holds System admin, active or only invited. For the guard triggers.';
revoke all on function public.is_admin_account(uuid) from public, anon, authenticated;

-- 2. Guards --------------------------------------------------------------------------------

create function public.guard_admin_profile() returns trigger
    language plpgsql security definer
    set search_path = ''
    as $$
begin
    if (select auth.uid()) is not null
       and public.is_admin_account(old.id)
       and not public.has_permission('users.manage_admins')
       -- Own profile: guard_profile_update() limits what changes.
       and not (tg_op = 'UPDATE' and old.id = (select auth.uid()))
       -- remove_user() of whoever invited this System admin: ON DELETE SET NULL.
       and not (tg_op = 'UPDATE' and public.removing_user()
                and (to_jsonb(new) - array['invited_by', 'updated_at'])
                    = (to_jsonb(old) - array['invited_by', 'updated_at'])) then
        raise exception 'Only a System admin changes or removes a System admin'
            using errcode = 'VEC02';
    end if;
    return case when tg_op = 'DELETE' then old else new end;
end;
$$;
revoke all on function public.guard_admin_profile() from public, anon, authenticated;

create trigger guard_admin_profile
    before update or delete on public.profiles
    for each row execute function public.guard_admin_profile();

create function public.guard_admin_responsibility() returns trigger
    language plpgsql security definer
    set search_path = ''
    as $$
declare
    codes text[] := '{}';
    users uuid[] := '{}';
begin
    if (select auth.uid()) is null or public.has_permission('users.manage_admins') then
        return case when tg_op = 'DELETE' then old else new end;
    end if;
    if tg_op <> 'INSERT' then
        codes := codes || old.responsibility_code;
        users := users || old.user_id;
    end if;
    if tg_op <> 'DELETE' then
        codes := codes || new.responsibility_code;
        users := users || new.user_id;
    end if;
    if exists (
        select 1 from public.responsibility_permissions rp
        where rp.responsibility_code = any (codes) and rp.permission_code = 'users.manage_admins'
    ) or exists (
        select 1 from unnest(users) as u (id) where public.is_admin_account(u.id)
    ) then
        raise exception 'Only a System admin gives or takes away System admin'
            using errcode = 'VEC02';
    end if;
    return case when tg_op = 'DELETE' then old else new end;
end;
$$;
revoke all on function public.guard_admin_responsibility() from public, anon, authenticated;

create trigger guard_admin_responsibility
    before insert or update or delete on public.user_responsibilities
    for each row execute function public.guard_admin_responsibility();

-- A sub-admin does not delete a System admin's photo either.
drop policy "User managers delete photos of removed users" on storage.objects;
create policy "User managers delete photos of removed users"
    on storage.objects for delete to authenticated
    using (bucket_id = 'avatars'
           and (select public.has_permission('users.manage'))
           and ((select public.has_permission('users.manage_admins'))
                or not exists (
                    select 1
                    from public.user_responsibilities ur
                    join public.responsibility_permissions rp
                      on rp.responsibility_code = ur.responsibility_code
                    where ur.user_id::text = (storage.foldername(objects.name))[1]
                      and rp.permission_code = 'users.manage_admins')));

-- 3. The last System admin stays (was: the last holder of users.manage) ----------------------

CREATE OR REPLACE FUNCTION "public"."holds_user_management"("target_user_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    select exists (
        select 1
        from public.profiles p
        join public.position_permissions pp on pp.position_code = p.position_code
        where p.id = target_user_id and p.status = 'active' and pp.permission_code = 'users.manage_admins'
        union all
        select 1
        from public.profiles p
        join public.user_responsibilities ur on ur.user_id = p.id
        join public.responsibility_permissions rp on rp.responsibility_code = ur.responsibility_code
        where p.id = target_user_id and p.status = 'active' and rp.permission_code = 'users.manage_admins'
    );
$$;

CREATE OR REPLACE FUNCTION "public"."ensure_user_manager_remains"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    lost_manager boolean := false;
begin
    if tg_table_name = 'profiles' then
        -- The old row was an active manager by position, or by a responsibility.
        lost_manager := old.status = 'active' and (
            exists (
                select 1 from public.position_permissions pp
                where pp.position_code = old.position_code and pp.permission_code = 'users.manage_admins'
            )
            or exists (
                select 1 from public.user_responsibilities ur
                join public.responsibility_permissions rp on rp.responsibility_code = ur.responsibility_code
                where ur.user_id = old.id and rp.permission_code = 'users.manage_admins'
            )
            -- On profile delete, its responsibilities are already gone (cascade): count them via the
            -- deleted row's position only; a responsibility-based manager is caught on that table.
        ) and not public.holds_user_management(old.id);
    elsif tg_table_name = 'user_responsibilities' then
        lost_manager := exists (
            select 1 from public.responsibility_permissions rp
            where rp.responsibility_code = old.responsibility_code and rp.permission_code = 'users.manage_admins'
        ) and exists (
            select 1 from public.profiles p where p.id = old.user_id and p.status = 'active'
        ) and not public.holds_user_management(old.user_id);
        -- Profile deleted along with the responsibility (cascade): the user is gone.
        if not exists (select 1 from public.profiles p where p.id = old.user_id) then
            lost_manager := exists (
                select 1 from public.responsibility_permissions rp
                where rp.responsibility_code = old.responsibility_code and rp.permission_code = 'users.manage_admins'
            );
        end if;
    end if;

    if lost_manager and public.active_user_manager_count() = 0 then
        raise exception 'At least one active System admin must remain'
            using errcode = 'VEC01',
                  hint = 'Give another active user System admin first.';
    end if;

    return null;
end;
$$;
