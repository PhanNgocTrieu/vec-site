-- 004-members T034 (spec v1.5 US2, US3, US11; plan D31): nobody edits someone else's
-- member record or household directly. The people responsible send a change request
-- (the T024 flow, widened); someone who oversees the person approves it, never their own.
--
--   Send (member_changes.request), member_change_scope(person):
--     group lead or deputy  -> current members of their groups (my_group_role)
--     Core Team (deacon)    -> current members of the groups in managed_group_ids()
--     Head Unit, Core Team Leader (members.manage) -> everyone
--   Review (member_changes.review), member_change_oversight(person):
--     Core Team             -> people currently in a group in managed_group_ids()
--     Head Unit, Core Team Leader (members.manage) -> everyone
--     and never a request the reviewer sent (requested_by <> auth.uid()).
--
-- A request is about one person (every field of the person form except milestones,
-- including household and relation, or a new household to create) or about one household
-- (name, shared address). Secretary and System admin only add people (members.create);
-- members.manage keeps no direct write on people or households.

-- ---------------------------------------------------------------------------
-- Permissions (plan 11.2).
insert into public.permissions (code, description) values
    ('member_changes.request', 'Send change requests for the people you are responsible for'),
    ('members.create', 'Add people: new records and imports');

update public.permissions
set description = 'Send and review change requests for everyone'
where code = 'members.manage';
update public.permissions
set description = 'Approve or reject change requests for the people you oversee'
where code = 'member_changes.review';

insert into public.position_permissions (position_code, permission_code) values
    ('pastoral_team', 'member_changes.request'),
    ('core_team_leader', 'member_changes.request'),
    ('deacon', 'member_changes.request'),
    ('leader', 'member_changes.request'),
    ('deacon', 'member_changes.review');

delete from public.responsibility_permissions
where (responsibility_code, permission_code) in (
    ('system_admin', 'member_changes.review'),
    ('secretary', 'members.manage'),
    ('system_admin', 'members.manage'));

insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('secretary', 'members.create'),
    ('system_admin', 'members.create');

-- ---------------------------------------------------------------------------
-- No direct writes: people are added with members.create and changed only by approving
-- a request (security definer functions below); households likewise.
drop policy "Member managers add people" on public.people;
create policy "Member creators add people"
    on public.people for insert to authenticated
    with check ((select public.has_permission('members.create')));
drop policy "Member managers edit people" on public.people;
revoke update on public.people from authenticated;

drop policy "Member managers add households" on public.households;
drop policy "Member managers edit households" on public.households;
revoke insert, update on public.households from authenticated;

-- Duplicate check when adding people: members.create instead of members.manage. Same
-- function as 20261207150000_members_functions.sql otherwise.
create or replace function public.possible_duplicates_many(candidates jsonb, exclude_id uuid default null)
returns table (candidate int, id uuid, full_name text, household_name text, matches text[])
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
    if not (select public.has_permission('members.create')) then
        raise exception 'You cannot check for duplicates' using errcode = '42501';
    end if;
    if jsonb_typeof(candidates) is distinct from 'array' or jsonb_array_length(candidates) > 2000 then
        raise exception 'Give at most 2000 candidates as a JSON array' using errcode = '22023';
    end if;
    return query
        with c as (
            select (ord - 1)::int as candidate,
                nullif(regexp_replace(btrim(public.immutable_unaccent(x ->> 'full_name')), '\s+', ' ', 'g'), '') as name_key,
                public.normalize_phone(x ->> 'phone') as phone_key,
                nullif(lower(btrim(x ->> 'email')), '') as email_key
            from jsonb_array_elements(candidates) with ordinality as e (x, ord)
        ),
        hits as (
            select c.candidate, p.id, 'name' as match
            from c join public.people p
                on c.name_key is not null
               and regexp_replace(public.immutable_unaccent(p.full_name), '\s+', ' ', 'g') = c.name_key
            union all
            select c.candidate, p.id, 'phone'
            from c join public.people p
                on c.phone_key is not null and public.normalize_phone(p.phone) = c.phone_key
            union all
            select c.candidate, p.id, 'email'
            from c join public.people p
                on c.email_key is not null and lower(p.email::text) = c.email_key
        )
        select hits.candidate, p.id, p.full_name, h.name,
            array_agg(distinct hits.match order by hits.match)
        from hits
        join public.people p on p.id = hits.id
        left join public.households h on h.id = p.household_id
        where exclude_id is null or p.id <> exclude_id
        group by hits.candidate, p.id, p.full_name, h.name
        order by hits.candidate, p.full_name;
end;
$$;

-- ---------------------------------------------------------------------------
-- Households get a version, like people (plan D7), so a reviewer is warned when the
-- name or address changed after a request. Archiving does not count as a change.
alter table public.households add column version int not null default 1;

create function public.households_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if tg_op = 'UPDATE' then
        new.version := case
            when new.name is distinct from old.name or new.address is distinct from old.address
                then old.version + 1
            else old.version end;
    else
        new.version := 1;
    end if;
    return new;
end;
$$;
create trigger households_before_write before insert or update on public.households
    for each row execute function public.households_before_write();

-- ---------------------------------------------------------------------------
-- Requests about a household as well as about a person.
alter table public.member_change_requests
    alter column person_id drop not null,
    add column household_id uuid references public.households (id) on delete cascade,
    drop constraint member_change_requests_changes_check,
    add constraint member_change_requests_target
        check ((person_id is null) <> (household_id is null)),
    -- { "<field>": { "old": ..., "new": ... } }. new_household: { "old": null,
    -- "new": { "name", "address" } }, the household to create and move the person into.
    add constraint member_change_requests_changes check (
        jsonb_typeof(changes) = 'object'
        and changes <> '{}'::jsonb
        and case
            when person_id is not null then
                changes - array['full_name', 'other_name', 'gender', 'birth_date', 'phone',
                                'email', 'address', 'faith', 'activity', 'note', 'consent_on',
                                'household_id', 'household_relation', 'new_household']
                    = '{}'::jsonb
            else changes - array['name', 'address'] = '{}'::jsonb
        end
    );
comment on table public.member_change_requests is
    'Changes asked for on a member record or a household; applied only when someone who '
    'oversees the person approves (004 US11, plan D20, D31).';
create index member_change_requests_household_idx
    on public.member_change_requests (household_id);

-- ---------------------------------------------------------------------------
-- Scopes, checked in one place (plan D31).

-- Whether the signed-in user may send a change request about this person.
create function public.member_change_scope(p_person_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select p_person_id is not null
        and (select public.has_permission('member_changes.request'))
        and (
            (select public.has_permission('members.manage'))
            or exists (
                select 1 from public.group_members m
                where m.person_id = p_person_id
                  and m.ended_on is null
                  and (public.my_group_role(m.group_id) is not null
                       or m.group_id in (select public.managed_group_ids()))
            )
        );
$$;
comment on function public.member_change_scope(uuid) is
    'Whether the signed-in user may send a change request about this person (plan D31).';

-- Whether the signed-in user oversees this person: may review requests about them.
create function public.member_change_oversight(p_person_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select p_person_id is not null
        and (select public.has_permission('member_changes.review'))
        and (
            (select public.has_permission('members.manage'))
            or exists (
                select 1 from public.group_members m
                where m.person_id = p_person_id
                  and m.ended_on is null
                  and m.group_id in (select public.managed_group_ids())
            )
        );
$$;
comment on function public.member_change_oversight(uuid) is
    'Whether the signed-in user may review change requests about this person (plan D31).';

-- A household: in scope when one of its people is; with members.manage, any household
-- (also one left empty).
create function public.household_change_scope(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select p_household_id is not null
        and (select public.has_permission('member_changes.request'))
        and (
            (select public.has_permission('members.manage'))
            or exists (
                select 1 from public.people p
                where p.household_id = p_household_id
                  and public.member_change_scope(p.id)
            )
        );
$$;

create function public.household_change_oversight(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select p_household_id is not null
        and (select public.has_permission('member_changes.review'))
        and (
            (select public.has_permission('members.manage'))
            or exists (
                select 1 from public.people p
                where p.household_id = p_household_id
                  and public.member_change_oversight(p.id)
            )
        );
$$;

-- Whether the signed-in user may approve or reject this request: they oversee its person
-- or household and did not send it.
create function public.can_review_member_change(p_request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.member_change_requests r
        where r.id = p_request_id
          and r.requested_by is distinct from (select auth.uid())
          and case
              when r.person_id is not null then public.member_change_oversight(r.person_id)
              else public.household_change_oversight(r.household_id)
          end
    );
$$;

drop policy "Requesters and reviewers read change requests" on public.member_change_requests;
create policy "Requesters and reviewers read change requests"
    on public.member_change_requests for select to authenticated
    using (
        requested_by = (select auth.uid())
        or (select public.can_review_member_change(id))
    );

-- ---------------------------------------------------------------------------
-- Send a request about a person. p_values: { "<column>": text|null } with what the form
-- holds, plus "new_household": { "name", "address" } to create a household and move the
-- person into it. Unchanged fields are dropped. p_version: the record version the form
-- was opened with; a different current version is refused (40001), so a stale form never
-- asks to undo someone else's change.
drop function public.request_member_change(uuid, jsonb);
create function public.request_member_change(
    p_person_id uuid,
    p_values jsonb,
    p_version int default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    target public.people%rowtype;
    candidate public.people%rowtype;
    field text;
    value jsonb;
    old_value text;
    new_value text;
    new_household jsonb;
    household_name text;
    household_address text;
    diff jsonb := '{}'::jsonb;
    new_values jsonb := '{}'::jsonb;
    request_id uuid;
begin
    if not (select public.has_permission('member_changes.request')) then
        raise exception 'You cannot send change requests' using errcode = '42501';
    end if;
    if not public.member_change_scope(p_person_id) then
        raise exception 'You can only send changes for the people you are responsible for'
            using errcode = '42501';
    end if;
    if p_values is null or jsonb_typeof(p_values) <> 'object' then
        raise exception 'Values must be an object' using errcode = '22023';
    end if;

    select * into target from public.people p where p.id = p_person_id;
    if not found then
        raise exception 'Person not found' using errcode = 'P0002';
    end if;
    if p_version is not null and p_version <> target.version then
        raise exception 'The record changed since the form was opened' using errcode = '40001';
    end if;

    for field, value in select * from jsonb_each(p_values) loop
        if field = 'new_household' then
            if jsonb_typeof(value) = 'null' then
                continue;
            end if;
            if jsonb_typeof(value) <> 'object'
               or value - array['name', 'address'] <> '{}'::jsonb
               or jsonb_typeof(coalesce(value -> 'name', 'null')) not in ('string', 'null')
               or jsonb_typeof(coalesce(value -> 'address', 'null')) not in ('string', 'null') then
                raise exception 'A new household needs a name and an address' using errcode = '22023';
            end if;
            household_name := nullif(btrim(value ->> 'name'), '');
            household_address := nullif(btrim(value ->> 'address'), '');
            if household_name is null or char_length(household_name) > 120
               or char_length(household_address) > 300 then
                raise exception 'A value does not fit the household' using errcode = '23514';
            end if;
            new_household := jsonb_build_object('name', household_name, 'address', household_address);
            continue;
        end if;
        if field not in ('full_name', 'other_name', 'gender', 'birth_date', 'phone', 'email',
                         'address', 'faith', 'activity', 'note', 'consent_on', 'household_id',
                         'household_relation') then
            raise exception 'Field % cannot be changed by request', field
                using errcode = '22023';
        end if;
        if jsonb_typeof(value) not in ('string', 'null') then
            raise exception 'Field % must be text', field using errcode = '22023';
        end if;
        new_value := nullif(btrim(value #>> '{}'), '');
        old_value := to_jsonb(target) ->> field;
        if new_value is distinct from old_value then
            new_values := new_values || jsonb_build_object(field, new_value);
        end if;
    end loop;

    -- Moving into a new household: the person leaves the current one; the relation is
    -- the one given (or kept).
    if new_household is not null then
        new_values := new_values - 'household_id';
        if target.household_id is not null then
            new_values := new_values || jsonb_build_object('household_id', null);
        end if;
    end if;

    -- The new values must fit the record, so approving cannot fail on them later: the
    -- casts here and the same checks as public.people (migration members_core).
    candidate := jsonb_populate_record(target, new_values);
    if candidate.full_name is null
       or char_length(btrim(candidate.full_name)) not between 2 and 120
       or char_length(candidate.other_name) > 120
       or candidate.gender not in ('male', 'female')
       or candidate.birth_date <= date '1900-01-01'
       or candidate.birth_date > current_date
       or char_length(candidate.phone) > 30
       or candidate.email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
       or char_length(candidate.address) > 300
       or candidate.faith is null or candidate.faith not in ('believer', 'non_believer')
       or candidate.activity is null
       or candidate.activity not in ('active', 'moved_away', 'deceased')
       or char_length(candidate.note) > 2000
       or candidate.consent_on > current_date
       or candidate.household_relation not in ('head', 'spouse', 'child', 'parent', 'other')
       or (new_household is null
           and (candidate.household_id is null) <> (candidate.household_relation is null))
       or (new_household is not null and candidate.household_relation is null) then
        raise exception 'A value does not fit the record' using errcode = '23514';
    end if;
    if candidate.household_id is not null
       and candidate.household_id is distinct from target.household_id
       and not exists (select 1 from public.households h where h.id = candidate.household_id) then
        raise exception 'Household not found' using errcode = 'P0002';
    end if;

    for field in select jsonb_object_keys(new_values) loop
        diff := diff || jsonb_build_object(field, jsonb_build_object(
            'old', to_jsonb(target) ->> field, 'new', new_values ->> field));
    end loop;
    if new_household is not null then
        diff := diff || jsonb_build_object('new_household',
            jsonb_build_object('old', null, 'new', new_household));
    end if;
    if diff = '{}'::jsonb then
        raise exception 'Nothing changed' using errcode = '22023';
    end if;

    insert into public.member_change_requests (person_id, requested_by, changes, base_version)
    values (p_person_id, (select auth.uid()), diff, target.version)
    returning id into request_id;
    return request_id;
end;
$$;
comment on function public.request_member_change(uuid, jsonb, int) is
    'Ask for changes to a person''s record (004 US11, plan D31): any field of the person '
    'form, household and relation, or a new household. Changes nothing until approved.';

-- Send a request about a household's name or shared address.
create function public.request_household_change(
    p_household_id uuid,
    p_values jsonb,
    p_version int default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    target public.households%rowtype;
    field text;
    value jsonb;
    old_value text;
    new_value text;
    diff jsonb := '{}'::jsonb;
    request_id uuid;
begin
    if not (select public.has_permission('member_changes.request')) then
        raise exception 'You cannot send change requests' using errcode = '42501';
    end if;
    if not public.household_change_scope(p_household_id) then
        raise exception 'You can only send changes for the households you are responsible for'
            using errcode = '42501';
    end if;
    if p_values is null or jsonb_typeof(p_values) <> 'object' then
        raise exception 'Values must be an object' using errcode = '22023';
    end if;

    select * into target from public.households h where h.id = p_household_id;
    if not found then
        raise exception 'Household not found' using errcode = 'P0002';
    end if;
    if p_version is not null and p_version <> target.version then
        raise exception 'The household changed since the form was opened' using errcode = '40001';
    end if;

    for field, value in select * from jsonb_each(p_values) loop
        if field not in ('name', 'address') then
            raise exception 'Field % cannot be changed by request', field using errcode = '22023';
        end if;
        if jsonb_typeof(value) not in ('string', 'null') then
            raise exception 'Field % must be text', field using errcode = '22023';
        end if;
        new_value := nullif(btrim(value #>> '{}'), '');
        old_value := to_jsonb(target) ->> field;
        if field = 'name' and (new_value is null or char_length(new_value) > 120) then
            raise exception 'A value does not fit the household' using errcode = '23514';
        end if;
        if field = 'address' and char_length(new_value) > 300 then
            raise exception 'A value does not fit the household' using errcode = '23514';
        end if;
        if new_value is distinct from old_value then
            diff := diff || jsonb_build_object(
                field, jsonb_build_object('old', old_value, 'new', new_value));
        end if;
    end loop;
    if diff = '{}'::jsonb then
        raise exception 'Nothing changed' using errcode = '22023';
    end if;

    insert into public.member_change_requests (household_id, requested_by, changes, base_version)
    values (p_household_id, (select auth.uid()), diff, target.version)
    returning id into request_id;
    return request_id;
end;
$$;
comment on function public.request_household_change(uuid, jsonb, int) is
    'Ask for a household''s name or shared address to change (004 US3, plan D31).';

-- ---------------------------------------------------------------------------
-- Approve or reject. Approving applies the new values in the same transaction, once.
create or replace function public.review_member_change(
    p_request_id uuid,
    p_approve boolean,
    p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    req public.member_change_requests%rowtype;
    c jsonb;
    target_household uuid;
    clean_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
    if not (select public.has_permission('member_changes.review')) then
        raise exception 'You cannot review change requests' using errcode = '42501';
    end if;
    if p_approve is null then
        raise exception 'Approve or reject' using errcode = '22023';
    end if;

    select * into req from public.member_change_requests r where r.id = p_request_id for update;
    if not found then
        raise exception 'Request not found' using errcode = 'P0002';
    end if;
    if req.status <> 'pending' then
        raise exception 'This request was already reviewed' using errcode = '55000';
    end if;
    if not public.can_review_member_change(p_request_id) then
        raise exception 'You cannot review this request' using errcode = '42501';
    end if;

    if p_approve and req.person_id is not null then
        c := req.changes;
        if c ? 'new_household' then
            insert into public.households (name, address)
            values (c -> 'new_household' -> 'new' ->> 'name',
                    c -> 'new_household' -> 'new' ->> 'address')
            returning id into target_household;
        end if;
        update public.people p set
            full_name = case when c ? 'full_name' then c -> 'full_name' ->> 'new' else p.full_name end,
            other_name = case when c ? 'other_name' then c -> 'other_name' ->> 'new' else p.other_name end,
            gender = case when c ? 'gender' then c -> 'gender' ->> 'new' else p.gender end,
            birth_date = case when c ? 'birth_date' then (c -> 'birth_date' ->> 'new')::date else p.birth_date end,
            phone = case when c ? 'phone' then c -> 'phone' ->> 'new' else p.phone end,
            email = case when c ? 'email' then (c -> 'email' ->> 'new')::extensions.citext else p.email end,
            address = case when c ? 'address' then c -> 'address' ->> 'new' else p.address end,
            faith = case when c ? 'faith' then c -> 'faith' ->> 'new' else p.faith end,
            activity = case when c ? 'activity' then c -> 'activity' ->> 'new' else p.activity end,
            note = case when c ? 'note' then c -> 'note' ->> 'new' else p.note end,
            consent_on = case when c ? 'consent_on' then (c -> 'consent_on' ->> 'new')::date else p.consent_on end,
            household_id = case
                when target_household is not null then target_household
                when c ? 'household_id' then (c -> 'household_id' ->> 'new')::uuid
                else p.household_id end,
            household_relation = case
                when c ? 'household_relation' then c -> 'household_relation' ->> 'new'
                else p.household_relation end
        where p.id = req.person_id;
    elsif p_approve then
        c := req.changes;
        update public.households h set
            name = case when c ? 'name' then c -> 'name' ->> 'new' else h.name end,
            address = case when c ? 'address' then c -> 'address' ->> 'new' else h.address end
        where h.id = req.household_id;
    elsif clean_reason is null then
        raise exception 'A reason is needed to reject' using errcode = '22023';
    end if;

    update public.member_change_requests r set
        status = case when p_approve then 'approved' else 'rejected' end,
        reviewed_by = (select auth.uid()),
        reviewed_at = now(),
        reason = clean_reason
    where r.id = p_request_id;
end;
$$;
comment on function public.review_member_change(uuid, boolean, text) is
    'Approve (applies the changes, once) or reject with a reason a change request the '
    'signed-in user oversees and did not send (004 US11, plan D31).';

-- ---------------------------------------------------------------------------
-- Pending requests the signed-in user may review, oldest first, with the requester's
-- name, the current version and values, and the names of the households the request
-- mentions (household_names: { "<id>": "<name>" }).
drop function public.pending_member_changes();
create function public.pending_member_changes()
returns table (
    id uuid,
    person_id uuid,
    person_name text,
    household_id uuid,
    household_name text,
    requested_by_name text,
    created_at timestamptz,
    changes jsonb,
    base_version int,
    current_version int,
    current_values jsonb,
    household_names jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not (select public.has_permission('member_changes.review')) then
        raise exception 'You cannot review change requests' using errcode = '42501';
    end if;
    return query
        select r.id, r.person_id, p.full_name, r.household_id, h.name, a.full_name,
               r.created_at, r.changes, r.base_version, coalesce(p.version, h.version),
               case when p.id is not null then jsonb_build_object(
                   'full_name', p.full_name, 'other_name', p.other_name, 'gender', p.gender,
                   'birth_date', p.birth_date, 'phone', p.phone, 'email', p.email,
                   'address', p.address, 'faith', p.faith, 'activity', p.activity,
                   'note', p.note, 'consent_on', p.consent_on,
                   'household_id', p.household_id, 'household_relation', p.household_relation)
               else jsonb_build_object('name', h.name, 'address', h.address) end,
               (select coalesce(jsonb_object_agg(n.id, n.name), '{}'::jsonb)
                from public.households n
                where n.id::text in (
                    r.changes -> 'household_id' ->> 'old',
                    r.changes -> 'household_id' ->> 'new',
                    p.household_id::text))
        from public.member_change_requests r
        left join public.people p on p.id = r.person_id
        left join public.households h on h.id = r.household_id
        left join public.profiles a on a.id = r.requested_by
        where r.status = 'pending'
          and public.can_review_member_change(r.id)
        order by r.created_at, r.id;
end;
$$;

-- Pending count for the menu badge: what the user may review (0 for anyone else).
create or replace function public.pending_member_change_count()
returns int
language sql
stable
security definer
set search_path = ''
as $$
    select case when (select public.has_permission('member_changes.review'))
        then (select count(*)::int from public.member_change_requests r
              where r.status = 'pending' and public.can_review_member_change(r.id))
        else 0 end;
$$;

-- The signed-in user's own requests, newest first: person or household name.
drop function public.my_member_change_requests();
create function public.my_member_change_requests()
returns table (
    id uuid,
    person_id uuid,
    person_name text,
    household_id uuid,
    household_name text,
    changes jsonb,
    status text,
    reason text,
    created_at timestamptz,
    reviewed_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
    select r.id, r.person_id, p.full_name, r.household_id, h.name, r.changes, r.status,
           r.reason, r.created_at, r.reviewed_at
    from public.member_change_requests r
    left join public.people p on p.id = r.person_id
    left join public.households h on h.id = r.household_id
    where r.requested_by = (select auth.uid())
    order by r.created_at desc, r.id
    limit 50;
$$;

revoke all on function public.member_change_scope(uuid) from public, anon;
revoke all on function public.member_change_oversight(uuid) from public, anon;
revoke all on function public.household_change_scope(uuid) from public, anon;
revoke all on function public.household_change_oversight(uuid) from public, anon;
revoke all on function public.can_review_member_change(uuid) from public, anon;
revoke all on function public.request_member_change(uuid, jsonb, int) from public, anon;
revoke all on function public.request_household_change(uuid, jsonb, int) from public, anon;
revoke all on function public.pending_member_changes() from public, anon;
revoke all on function public.my_member_change_requests() from public, anon;
grant execute on function public.member_change_scope(uuid) to authenticated;
grant execute on function public.member_change_oversight(uuid) to authenticated;
grant execute on function public.household_change_scope(uuid) to authenticated;
grant execute on function public.household_change_oversight(uuid) to authenticated;
grant execute on function public.can_review_member_change(uuid) to authenticated;
grant execute on function public.request_member_change(uuid, jsonb, int) to authenticated;
grant execute on function public.request_household_change(uuid, jsonb, int) to authenticated;
grant execute on function public.pending_member_changes() to authenticated;
grant execute on function public.my_member_change_requests() to authenticated;
