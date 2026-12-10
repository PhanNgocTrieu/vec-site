-- 004 T033 (US14, plan D29): every admin user edits the basic details of their own
-- person record, without approval. Nobody gets UPDATE on public.people: this function
-- is the only way in, and only for the record linked to the signed-in account.
--
-- Fields: the basic details of the first change requests (plan D20): name, other name,
-- gender, date of birth, phone, email, address. Faith, activity, note, consent and
-- household stay with the people responsible (requests, plan D31).
-- The audit trigger on public.people records the change with the user as actor.

create function public.update_my_person(p_values jsonb, p_version int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
    me uuid := public.my_person_id();
    target public.people%rowtype;
    candidate public.people%rowtype;
    field text;
    value jsonb;
    new_value text;
    new_values jsonb := '{}'::jsonb;
    result int;
begin
    if not exists (
        select 1 from public.profiles pr
        where pr.id = (select auth.uid()) and pr.status = 'active'
    ) then
        raise exception 'Only active users edit their details' using errcode = '42501';
    end if;
    if me is null then
        raise exception 'Your account is not linked to a person record' using errcode = 'P0002';
    end if;
    if p_values is null or jsonb_typeof(p_values) <> 'object' then
        raise exception 'Values must be an object' using errcode = '22023';
    end if;

    select * into target from public.people p where p.id = me for update;
    if p_version is null or p_version <> target.version then
        raise exception 'The record changed since the form was opened' using errcode = '40001';
    end if;

    for field, value in select * from jsonb_each(p_values) loop
        if field not in ('full_name', 'other_name', 'gender', 'birth_date', 'phone', 'email',
                         'address') then
            raise exception 'Field % cannot be changed here', field using errcode = '22023';
        end if;
        if jsonb_typeof(value) not in ('string', 'null') then
            raise exception 'Field % must be text', field using errcode = '22023';
        end if;
        new_value := nullif(btrim(value #>> '{}'), '');
        if new_value is distinct from to_jsonb(target) ->> field then
            new_values := new_values || jsonb_build_object(field, new_value);
        end if;
    end loop;
    if new_values = '{}'::jsonb then
        return target.version;
    end if;

    -- Same checks as public.people and request_member_change, so the error is clear.
    candidate := jsonb_populate_record(target, new_values);
    if candidate.full_name is null
       or char_length(btrim(candidate.full_name)) not between 2 and 120
       or char_length(candidate.other_name) > 120
       or candidate.gender not in ('male', 'female')
       or candidate.birth_date <= date '1900-01-01'
       or candidate.birth_date > current_date
       or char_length(candidate.phone) > 30
       or candidate.email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
       or char_length(candidate.address) > 300 then
        raise exception 'A value does not fit the record' using errcode = '23514';
    end if;

    update public.people p set
        full_name = candidate.full_name,
        other_name = candidate.other_name,
        gender = candidate.gender,
        birth_date = candidate.birth_date,
        phone = candidate.phone,
        email = candidate.email,
        address = candidate.address
    where p.id = me
    returning p.version into result;
    return result;
end;
$$;
comment on function public.update_my_person(jsonb, int) is
    'The signed-in user edits the basic details of their own person record (004 US14, '
    'plan D29): name, other name, gender, birth date, phone, email, address. Returns the '
    'new version; 40001 when the form is stale.';

-- The signed-in user's own record, for the Personal information form.
create function public.my_person()
returns table (
    id uuid,
    full_name text,
    other_name text,
    gender text,
    birth_date date,
    phone text,
    email text,
    address text,
    version int
)
language sql
stable
security definer
set search_path = ''
as $$
    select p.id, p.full_name, p.other_name, p.gender, p.birth_date, p.phone,
           p.email::text, p.address, p.version
    from public.people p
    where p.id = public.my_person_id();
$$;
comment on function public.my_person() is
    'Basic details of the signed-in user''s own person record (plan D29), or no row.';

revoke all on function public.update_my_person(jsonb, int) from public, anon;
revoke all on function public.my_person() from public, anon;
grant execute on function public.update_my_person(jsonb, int) to authenticated;
grant execute on function public.my_person() to authenticated;
