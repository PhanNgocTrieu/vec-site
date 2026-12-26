-- Every admin account has a person record (owner, 2026-12-26; spec decision 61).
--
-- 1. A new account is linked to the member with the same email; without one, a record is
--    created from the account (name and email only, people.from_account = true).
-- 2. Later, when a member with the account's email is added (by hand or by the Excel
--    import) or gets that email, the account moves to that member and the record created
--    from the account goes away. Several members with one email (a family): the one with
--    the account's name, else none (a user manager links by hand).
-- 3. The account's name is the member's name: it follows people.full_name and cannot be
--    changed on the profile.
-- 4. An account that loses its person (unlinked) gets a new record of its own.
--
-- All in triggers, so the app, staging:setup and bootstrap:admin follow the same rules.

alter table public.people add column from_account boolean not null default false;
comment on column public.people.from_account is
    'Created from an admin account that matched no member; replaced when the real member is added or linked.';

-- Helpers ----------------------------------------------------------------------------------

-- The one member without an account who has this email. Several: the one with this name.
create function public.person_for_account(p_email extensions.citext, p_full_name text) returns uuid
    language sql stable security definer
    set search_path = ''
    as $$
    with same_email as (
        select p.id,
               public.immutable_unaccent(lower(btrim(p.full_name)))
                   = public.immutable_unaccent(lower(btrim(p_full_name))) as same_name
        from public.people p
        where p.profile_id is null
          and lower(p.email::text) = lower(p_email::text)
    )
    select case
        when count(*) = 1 then (array_agg(id))[1]
        when count(*) filter (where same_name) = 1 then (array_agg(id) filter (where same_name))[1]
    end
    from same_email;
$$;
revoke all on function public.person_for_account(extensions.citext, text) from public, anon, authenticated;

create function public.create_account_person(p_profile_id uuid) returns void
    language sql security definer
    set search_path = ''
    as $$
    insert into public.people (full_name, email, faith, activity, profile_id, from_account)
    select case when char_length(btrim(a.full_name)) between 2 and 120
                then btrim(a.full_name) else left(a.email::text, 120) end,
           a.email, 'believer', 'active', a.id, true
    from public.profiles a
    where a.id = p_profile_id;
$$;
revoke all on function public.create_account_person(uuid) from public, anon, authenticated;

-- Moves an account from the record created for it to the real member: fills what the member
-- has blank, then deletes the created record unless something already refers to it.
create function public.replace_account_person(p_created_id uuid, p_person_id uuid) returns void
    language plpgsql security definer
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
      and not exists (select 1 from public.finance_transactions x where x.donor_person_id = p.id)
      and not exists (select 1 from public.plan_tasks x where x.pic_person_id = p.id)
      and not exists (select 1 from public.plan_subtasks x where x.assignee_id = p.id)
      and not exists (select 1 from public.plan_program_items x where x.pic_person_id = p.id);
end;
$$;
revoke all on function public.replace_account_person(uuid, uuid) from public, anon, authenticated;

-- 1. A new account -------------------------------------------------------------------------

create function public.link_new_account() returns trigger
    language plpgsql security definer
    set search_path = ''
    as $$
declare
    person uuid := public.person_for_account(new.email, new.full_name);
begin
    if person is null then
        perform public.create_account_person(new.id);
    else
        update public.people p set profile_id = new.id where p.id = person;
    end if;
    return null;
end;
$$;
revoke all on function public.link_new_account() from public, anon, authenticated;
create trigger link_new_account
    after insert on public.profiles
    for each row execute function public.link_new_account();

-- 2. The real member arrives ---------------------------------------------------------------

create function public.match_account_by_email() returns trigger
    language plpgsql security definer
    set search_path = ''
    as $$
declare
    account record;
begin
    if tg_op = 'UPDATE' and new.email is not distinct from old.email then
        return null;
    end if;
    select c.id as created_id, a.email, a.full_name into account
    from public.profiles a
    join public.people c on c.profile_id = a.id and c.from_account
    where a.email = new.email;
    if found and public.person_for_account(account.email, account.full_name) = new.id then
        perform public.replace_account_person(account.created_id, new.id);
    end if;
    return null;
end;
$$;
revoke all on function public.match_account_by_email() from public, anon, authenticated;
create trigger match_account_by_email
    after insert or update of email on public.people
    for each row when (new.profile_id is null and new.email is not null)
    execute function public.match_account_by_email();

-- 3. The account's name is the member's ------------------------------------------------------

create function public.account_name_follows_person() returns trigger
    language plpgsql security definer
    set search_path = ''
    as $$
begin
    update public.profiles a set full_name = new.full_name
    where a.id = new.profile_id and a.full_name is distinct from new.full_name;
    return null;
end;
$$;
revoke all on function public.account_name_follows_person() from public, anon, authenticated;
create trigger account_name_follows_person
    after insert or update of full_name, profile_id on public.people
    for each row when (new.profile_id is not null)
    execute function public.account_name_follows_person();

-- Whatever a form or script sends, a linked account keeps the member's name. Runs before
-- the guards (triggers fire in alphabetical order).
create function public.account_keeps_person_name() returns trigger
    language plpgsql security definer
    set search_path = ''
    as $$
begin
    new.full_name := coalesce(
        (select p.full_name from public.people p where p.profile_id = new.id), new.full_name);
    return new;
end;
$$;
revoke all on function public.account_keeps_person_name() from public, anon, authenticated;
create trigger account_keeps_person_name
    before update of full_name on public.profiles
    for each row execute function public.account_keeps_person_name();

-- As in sub_admin, plus: whoever edits members may rename the member a System admin is
-- linked to, and the account's name follows.
create or replace function public.guard_admin_profile() returns trigger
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
                    = (to_jsonb(old) - array['invited_by', 'updated_at']))
       -- The name of the linked member (account_name_follows_person).
       and not (tg_op = 'UPDATE'
                and (to_jsonb(new) - array['full_name', 'updated_at'])
                    = (to_jsonb(old) - array['full_name', 'updated_at'])
                and exists (select 1 from public.people p
                            where p.profile_id = old.id and p.full_name = new.full_name)) then
        raise exception 'Only a System admin changes or removes a System admin'
            using errcode = 'VEC02';
    end if;
    return case when tg_op = 'DELETE' then old else new end;
end;
$$;

-- 4. An unlinked account gets a record of its own --------------------------------------------

-- At commit: by then the account may have another person, or be gone (removed user).
create function public.ensure_account_person() returns trigger
    language plpgsql security definer
    set search_path = ''
    as $$
begin
    if not exists (select 1 from public.people p where p.profile_id = old.profile_id) then
        perform public.create_account_person(old.profile_id);
    end if;
    return null;
end;
$$;
revoke all on function public.ensure_account_person() from public, anon, authenticated;
create constraint trigger ensure_account_person
    after update on public.people
    deferrable initially deferred
    for each row when (old.profile_id is not null and new.profile_id is distinct from old.profile_id)
    execute function public.ensure_account_person();

-- Linking by hand --------------------------------------------------------------------------

-- As before; an account that only has the record created from it counts as free.
create or replace function public.link_person_account(p_person_id uuid, p_profile_id uuid default null)
    returns void
    language plpgsql security definer
    set search_path = ''
    as $$
declare
    created_id uuid;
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

    select p.id into created_id from public.people p
    where p.profile_id = p_profile_id and p.from_account and p.id <> p_person_id;
    if created_id is not null then
        perform public.replace_account_person(created_id, p_person_id);
        return;
    end if;

    update public.people p set profile_id = p_profile_id
    where p.id = p_person_id and p.profile_id is distinct from p_profile_id;
end;
$$;

create or replace function public.unlinked_accounts()
    returns table (id uuid, full_name text, status text)
    language plpgsql stable security definer
    set search_path = ''
    as $$
begin
    if not (select public.has_permission('users.manage')) then
        raise exception 'You cannot list accounts' using errcode = '42501';
    end if;
    return query
        select a.id, a.full_name, a.status
        from public.profiles a
        where not exists (select 1 from public.people p
                          where p.profile_id = a.id and not p.from_account)
        order by a.full_name, a.id;
end;
$$;

-- Existing accounts ------------------------------------------------------------------------

update public.profiles a set full_name = p.full_name
from public.people p
where p.profile_id = a.id and a.full_name is distinct from p.full_name;

do $$
declare
    account record;
    person uuid;
begin
    for account in
        select a.id, a.email, a.full_name from public.profiles a
        where not exists (select 1 from public.people p where p.profile_id = a.id)
        order by a.created_at, a.id
    loop
        person := public.person_for_account(account.email, account.full_name);
        if person is null then
            perform public.create_account_person(account.id);
        else
            update public.people p set profile_id = account.id where p.id = person;
        end if;
    end loop;
end;
$$;
