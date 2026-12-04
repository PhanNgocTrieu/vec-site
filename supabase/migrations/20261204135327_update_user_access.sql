-- 001-foundation T023: edit a user's name, position, responsibilities and titles in one transaction.
-- See specs/001-foundation/plan.md section 4.2 ("Sửa người dùng") and section 9 (S5.1).
--
-- Through the API every request is its own transaction, so separate requests could leave a
-- half-applied edit, and the "last user manager" check (deferred, VEC01) could not see a
-- hand-over as one change. This function does the whole edit in one transaction.
--
-- security definer, with the permission checked once at the start: when managers edit
-- themselves (for example handing over System admin), row-level checks per statement would
-- stop the edit halfway once their own right is gone. auth.uid() still names the caller, so
-- the audit log records who made the change. Status changes (disable, enable) are not done
-- here: the app updates profiles.status with the caller's session (RLS applies).

create function public.update_user_access(
    target_user_id uuid,
    new_full_name text,
    new_position_code text,
    new_responsibility_codes text[],
    new_title_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    responsibility_codes text[] := coalesce(new_responsibility_codes, '{}');
    title_ids uuid[] := coalesce(new_title_ids, '{}');
begin
    if not public.has_permission('users.manage') then
        raise exception 'You cannot manage users' using errcode = '42501';
    end if;
    if not exists (select 1 from public.profiles p where p.id = target_user_id) then
        raise exception 'User not found' using errcode = 'P0002';
    end if;
    if new_full_name is null or btrim(new_full_name) = '' or char_length(btrim(new_full_name)) > 120 then
        raise exception 'Full name is required (at most 120 characters)' using errcode = '22023';
    end if;
    -- A hidden title stays on people who already hold it, but is not given to anyone new.
    if exists (
        select 1 from public.titles t
        where t.id = any (title_ids) and t.is_hidden
          and not exists (
              select 1 from public.user_titles ut
              where ut.user_id = target_user_id and ut.title_id = t.id
          )
    ) then
        raise exception 'A hidden title cannot be newly assigned' using errcode = '22023';
    end if;

    -- Unchanged rows are not rewritten, so the audit log shows only real changes.
    update public.profiles
    set full_name = btrim(new_full_name), position_code = new_position_code
    where id = target_user_id
      and (full_name, position_code) is distinct from (btrim(new_full_name), new_position_code);

    insert into public.user_responsibilities (user_id, responsibility_code)
    select target_user_id, code from unnest(responsibility_codes) as code
    on conflict do nothing;
    delete from public.user_responsibilities
    where user_id = target_user_id and responsibility_code <> all (responsibility_codes);

    insert into public.user_titles (user_id, title_id)
    select target_user_id, title_id from unnest(title_ids) as title_id
    on conflict do nothing;
    delete from public.user_titles
    where user_id = target_user_id and title_id <> all (title_ids);
end;
$$;

revoke all on function public.update_user_access(uuid, text, text, text[], uuid[]) from public, anon;
grant execute on function public.update_user_access(uuid, text, text, text[], uuid[]) to authenticated;
