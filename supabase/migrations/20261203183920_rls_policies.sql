-- 001-foundation T012: RLS policies for profiles, assignments and titles.
-- See specs/001-foundation/plan.md section 3.4. Lookup tables (positions, responsibilities,
-- permissions and their mappings) already have read-only policies from T008.
-- Policies call has_permission() inside (select ...) so it is evaluated once per query.

-- ---------------------------------------------------------------------------
-- profiles: read your own row, or all rows with users.manage.
-- Create/update other people's rows: users.manage. No deletes through the API
-- (accounts are disabled, not deleted).
-- ---------------------------------------------------------------------------
create policy "Read own profile or manage users"
    on public.profiles for select to authenticated
    using (id = (select auth.uid()) or (select public.has_permission('users.manage')));

create policy "User managers create profiles"
    on public.profiles for insert to authenticated
    with check ((select public.has_permission('users.manage')));

create policy "Update own profile or manage users"
    on public.profiles for update to authenticated
    using (id = (select auth.uid()) or (select public.has_permission('users.manage')))
    with check (id = (select auth.uid()) or (select public.has_permission('users.manage')));

grant select, insert, update on public.profiles to authenticated;

-- Through the API, a user editing their own profile may change only full_name and locale,
-- unless they manage users. Nobody changes id or email through the API (email comes from
-- Supabase Auth). Privileged code (migrations, security definer functions such as
-- activate_current_user, the service role) runs as another database role and is not limited.
create function public.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if current_user not in ('authenticated', 'anon') then
        return new;
    end if;

    if new.id is distinct from old.id or new.email is distinct from old.email then
        raise exception 'Profile id and email cannot be changed'
            using errcode = '42501';
    end if;

    if old.id = (select auth.uid()) and not (select public.has_permission('users.manage')) then
        if (to_jsonb(new) - array['full_name', 'locale', 'updated_at'])
           is distinct from (to_jsonb(old) - array['full_name', 'locale', 'updated_at']) then
            raise exception 'You can only change your own name and language'
                using errcode = '42501';
        end if;
    end if;

    return new;
end;
$$;

create trigger guard_profile_update before update on public.profiles
    for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------------
-- user_responsibilities and user_titles: read your own, or all with users.manage.
-- Assign and remove: users.manage only.
-- ---------------------------------------------------------------------------
create policy "Read own responsibilities or manage users"
    on public.user_responsibilities for select to authenticated
    using (user_id = (select auth.uid()) or (select public.has_permission('users.manage')));

create policy "User managers assign responsibilities"
    on public.user_responsibilities for insert to authenticated
    with check ((select public.has_permission('users.manage')));

create policy "User managers change responsibilities"
    on public.user_responsibilities for update to authenticated
    using ((select public.has_permission('users.manage')))
    with check ((select public.has_permission('users.manage')));

create policy "User managers remove responsibilities"
    on public.user_responsibilities for delete to authenticated
    using ((select public.has_permission('users.manage')));

grant select, insert, update, delete on public.user_responsibilities to authenticated;

create policy "Read own titles or manage users"
    on public.user_titles for select to authenticated
    using (user_id = (select auth.uid()) or (select public.has_permission('users.manage')));

create policy "User managers assign titles"
    on public.user_titles for insert to authenticated
    with check ((select public.has_permission('users.manage')));

create policy "User managers change title assignments"
    on public.user_titles for update to authenticated
    using ((select public.has_permission('users.manage')))
    with check ((select public.has_permission('users.manage')));

create policy "User managers remove titles"
    on public.user_titles for delete to authenticated
    using ((select public.has_permission('users.manage')));

grant select, insert, update, delete on public.user_titles to authenticated;

-- ---------------------------------------------------------------------------
-- titles: every signed-in user reads them (they are display data).
-- Add, rename, hide, delete: titles.manage. Assigned titles cannot be deleted (FK restrict).
-- ---------------------------------------------------------------------------
create policy "Signed-in users read titles"
    on public.titles for select to authenticated
    using (true);

create policy "Title managers add titles"
    on public.titles for insert to authenticated
    with check ((select public.has_permission('titles.manage')));

create policy "Title managers edit titles"
    on public.titles for update to authenticated
    using ((select public.has_permission('titles.manage')))
    with check ((select public.has_permission('titles.manage')));

create policy "Title managers delete unassigned titles"
    on public.titles for delete to authenticated
    using ((select public.has_permission('titles.manage')));

grant select, insert, update, delete on public.titles to authenticated;

-- anon keeps no privileges on any of these tables (revoked in T009).
