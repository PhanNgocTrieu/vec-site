-- 001-foundation T011: permission functions. See specs/001-foundation/plan.md section 3.3.
-- A user's permissions = permissions of their position ∪ permissions of their responsibilities,
-- and only while their profile is active. Titles never grant permissions.
-- RLS policies (T012) and server code (T017) both use these, so there is one source of truth.

-- Permissions of the signed-in user. Empty when not signed in, without a profile,
-- or when the profile is not active (invited or disabled).
create function public.my_permissions()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
    with me as (
        select p.id, p.position_code
        from public.profiles p
        where p.id = (select auth.uid())
          and p.status = 'active'
    )
    select pp.permission_code
    from me
    join public.position_permissions pp on pp.position_code = me.position_code
    union
    select rp.permission_code
    from me
    join public.user_responsibilities ur on ur.user_id = me.id
    join public.responsibility_permissions rp on rp.responsibility_code = ur.responsibility_code;
$$;

comment on function public.my_permissions() is
    'Permissions of the signed-in user (position ∪ responsibilities); empty unless the profile is active.';

-- Used in RLS policies: wrap as (select public.has_permission('x.y')) so it runs once per query.
create function public.has_permission(permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.my_permissions() as perm where perm = permission
    );
$$;

comment on function public.has_permission(text) is
    'True when the signed-in, active user holds the permission. For RLS policies and server checks.';

-- Called by the auth callback after each sign-in: the first sign-in turns an invited
-- profile into an active one. Returns the user's status (null when there is no profile),
-- so the caller can refuse disabled accounts. Users can only ever affect their own row.
create function public.activate_current_user()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    result text;
begin
    update public.profiles
    set status = 'active', activated_at = now()
    where id = (select auth.uid()) and status = 'invited';

    select status into result from public.profiles where id = (select auth.uid());
    return result;
end;
$$;

comment on function public.activate_current_user() is
    'invited → active for the signed-in user; returns their status (null without a profile).';

-- Only signed-in users may call these (through the API or inside policies).
revoke all on function public.my_permissions() from public, anon;
revoke all on function public.has_permission(text) from public, anon;
revoke all on function public.activate_current_user() from public, anon;
grant execute on function public.my_permissions() to authenticated;
grant execute on function public.has_permission(text) to authenticated;
grant execute on function public.activate_current_user() to authenticated;
