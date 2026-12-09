-- 004-members T024: member record change requests (spec US11, plan D20).
-- A group lead suggests changes to the basic details of a member of a group they lead;
-- the shared record does not change until someone with member_changes.review approves.
--
-- Writes go only through functions:
--   request_member_change(person, values)     the lead sends; old values are read here,
--                                              never taken from the client
--   review_member_change(id, approve, reason) approve (applies in the same transaction,
--                                              once) or reject (reason required)
-- Reads: pending_member_changes() for reviewers (with the current values, so the page can
-- warn when the record changed after the request), my_member_change_requests() for the
-- lead (status of what they sent, with the person's name even after the person left the
-- group). Both are security definer because reviewers cannot read other users' profiles
-- and a lead cannot read people outside their groups.
--
-- The audit log names the lead on the request row and the reviewer on the people row
-- (auth.uid() is unchanged inside security definer functions).

create table public.member_change_requests (
    id uuid primary key default gen_random_uuid(),
    person_id uuid not null references public.people (id) on delete cascade,
    requested_by uuid references public.profiles (id) on delete set null,
    -- { "<field>": { "old": text|null, "new": text|null }, ... }; fields of D20 only.
    changes jsonb not null check (
        jsonb_typeof(changes) = 'object'
        and changes <> '{}'::jsonb
        and changes - array['full_name', 'other_name', 'gender', 'birth_date', 'phone',
                            'email', 'address'] = '{}'::jsonb
    ),
    -- people.version when the request was sent (plan D7, D20).
    base_version int not null,
    status text not null default 'pending'
        check (status in ('pending', 'approved', 'rejected')),
    reviewed_by uuid references public.profiles (id) on delete set null,
    reviewed_at timestamptz,
    reason text check (char_length(reason) <= 500),
    created_at timestamptz not null default now(),
    constraint member_change_requests_reviewed check ((status = 'pending') = (reviewed_at is null)),
    constraint member_change_requests_reason check (status <> 'rejected' or reason is not null)
);
comment on table public.member_change_requests is
    'Changes a group lead asked for on a member record; applied only when approved (004 US11).';

create index member_change_requests_pending_idx
    on public.member_change_requests (created_at) where status = 'pending';
create index member_change_requests_person_idx on public.member_change_requests (person_id);
create index member_change_requests_requested_by_idx
    on public.member_change_requests (requested_by, created_at desc);
create index member_change_requests_reviewed_by_idx
    on public.member_change_requests (reviewed_by);

alter table public.member_change_requests enable row level security;

-- Read your own requests, or all of them if you review requests. No write policies: only
-- the functions below write.
create policy "Requesters and reviewers read change requests"
    on public.member_change_requests for select to authenticated
    using (
        requested_by = (select auth.uid())
        or (select public.has_permission('member_changes.review'))
    );
revoke all on public.member_change_requests from public, anon, authenticated;
grant select on public.member_change_requests to authenticated;

create trigger audit after insert or update or delete on public.member_change_requests
    for each row execute function audit.log_change();
-- The rows hold contact details: same readers as the people rows.
insert into audit.table_permissions (table_name, permission_code) values
    ('public.member_change_requests', 'members.view');

-- ---------------------------------------------------------------------------
-- Send a request (group lead). p_values: { "<field>": text|null } with the new values the
-- form holds; fields that do not change are dropped. Returns the request id.
create function public.request_member_change(p_person_id uuid, p_values jsonb)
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
    diff jsonb := '{}'::jsonb;
    new_values jsonb := '{}'::jsonb;
    request_id uuid;
begin
    if not (select public.has_permission('my_groups.access')) then
        raise exception 'You cannot send change requests' using errcode = '42501';
    end if;
    -- Only for a current member of a group the caller leads now (spec US11 edge case:
    -- once the person left the group, the lead cannot send more).
    if not exists (
        select 1 from public.group_members m
        where m.person_id = p_person_id
          and m.ended_on is null
          and public.my_group_role(m.group_id) = 'lead'
    ) then
        raise exception 'You can only send changes for members of a group you lead'
            using errcode = '42501';
    end if;
    if p_values is null or jsonb_typeof(p_values) <> 'object' then
        raise exception 'Values must be an object' using errcode = '22023';
    end if;

    select * into target from public.people p where p.id = p_person_id;
    if not found then
        raise exception 'Person not found' using errcode = 'P0002';
    end if;

    for field, value in select * from jsonb_each(p_values) loop
        if field not in ('full_name', 'other_name', 'gender', 'birth_date', 'phone',
                         'email', 'address') then
            raise exception 'Field % cannot be changed by request', field
                using errcode = '22023';
        end if;
        if jsonb_typeof(value) not in ('string', 'null') then
            raise exception 'Field % must be text', field using errcode = '22023';
        end if;
        new_value := nullif(btrim(value #>> '{}'), '');
        old_value := to_jsonb(target) ->> field;
        if new_value is distinct from old_value then
            diff := diff || jsonb_build_object(
                field, jsonb_build_object('old', old_value, 'new', new_value));
            new_values := new_values || jsonb_build_object(field, new_value);
        end if;
    end loop;
    if diff = '{}'::jsonb then
        raise exception 'Nothing changed' using errcode = '22023';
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
       or char_length(candidate.address) > 300 then
        raise exception 'A value does not fit the record' using errcode = '23514';
    end if;

    insert into public.member_change_requests (person_id, requested_by, changes, base_version)
    values (p_person_id, (select auth.uid()), diff, target.version)
    returning id into request_id;
    return request_id;
end;
$$;
comment on function public.request_member_change(uuid, jsonb) is
    'A group lead asks for changes to the basic details of a current member of their group '
    '(004 US11). Stores old and new values and the record version; changes nothing yet.';

-- ---------------------------------------------------------------------------
-- Approve or reject (member_changes.review). Approving applies the new values to the
-- record in the same transaction; a request is reviewed once. Rejecting needs a reason.
create function public.review_member_change(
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

    if p_approve then
        c := req.changes;
        update public.people p set
            full_name = case when c ? 'full_name' then c -> 'full_name' ->> 'new' else p.full_name end,
            other_name = case when c ? 'other_name' then c -> 'other_name' ->> 'new' else p.other_name end,
            gender = case when c ? 'gender' then c -> 'gender' ->> 'new' else p.gender end,
            birth_date = case when c ? 'birth_date' then (c -> 'birth_date' ->> 'new')::date else p.birth_date end,
            phone = case when c ? 'phone' then c -> 'phone' ->> 'new' else p.phone end,
            email = case when c ? 'email' then (c -> 'email' ->> 'new')::extensions.citext else p.email end,
            address = case when c ? 'address' then c -> 'address' ->> 'new' else p.address end
        where p.id = req.person_id;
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
    'Approve (applies the changes to the record, once) or reject with a reason a member '
    'change request (member_changes.review, 004 US11).';

-- ---------------------------------------------------------------------------
-- Pending requests for reviewers, oldest first, with the requester's name and the
-- record's current version and values (warn when it changed after the request).
create function public.pending_member_changes()
returns table (
    id uuid,
    person_id uuid,
    person_name text,
    requested_by_name text,
    created_at timestamptz,
    changes jsonb,
    base_version int,
    current_version int,
    current_values jsonb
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
        select r.id, r.person_id, p.full_name, a.full_name, r.created_at, r.changes,
               r.base_version, p.version,
               jsonb_build_object(
                   'full_name', p.full_name, 'other_name', p.other_name, 'gender', p.gender,
                   'birth_date', p.birth_date, 'phone', p.phone, 'email', p.email,
                   'address', p.address)
        from public.member_change_requests r
        join public.people p on p.id = r.person_id
        left join public.profiles a on a.id = r.requested_by
        where r.status = 'pending'
        order by r.created_at, r.id;
end;
$$;

-- Pending count for the menu badge (0 for anyone who does not review).
create function public.pending_member_change_count()
returns int
language sql
stable
security definer
set search_path = ''
as $$
    select case when (select public.has_permission('member_changes.review'))
        then (select count(*)::int from public.member_change_requests where status = 'pending')
        else 0 end;
$$;

-- The signed-in user's own requests, newest first (spec US11: the lead sees the status).
create function public.my_member_change_requests()
returns table (
    id uuid,
    person_id uuid,
    person_name text,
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
    select r.id, r.person_id, p.full_name, r.changes, r.status, r.reason, r.created_at,
           r.reviewed_at
    from public.member_change_requests r
    join public.people p on p.id = r.person_id
    where r.requested_by = (select auth.uid())
    order by r.created_at desc, r.id
    limit 50;
$$;

revoke all on function public.request_member_change(uuid, jsonb) from public, anon;
revoke all on function public.review_member_change(uuid, boolean, text) from public, anon;
revoke all on function public.pending_member_changes() from public, anon;
revoke all on function public.pending_member_change_count() from public, anon;
revoke all on function public.my_member_change_requests() from public, anon;
grant execute on function public.request_member_change(uuid, jsonb) to authenticated;
grant execute on function public.review_member_change(uuid, boolean, text) to authenticated;
grant execute on function public.pending_member_changes() to authenticated;
grant execute on function public.pending_member_change_count() to authenticated;
grant execute on function public.my_member_change_requests() to authenticated;

-- ---------------------------------------------------------------------------
-- Erasing a person (T006) also removes the audit rows of their change requests (the rows
-- themselves go by cascade). Same function as 20261207140000_erase_person.sql otherwise.
create or replace function public.erase_person(p_person_id uuid, p_typed_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    target public.people%rowtype;
    person_key text := p_person_id::text;
begin
    if not (select public.has_permission('members.erase')) then
        raise exception 'You cannot erase person records' using errcode = '42501';
    end if;

    select * into target from public.people p where p.id = p_person_id for update;
    if not found then
        raise exception 'Person not found' using errcode = 'P0002';
    end if;
    -- The typed name must match the record (spaces trimmed and collapsed, same Unicode form).
    if regexp_replace(btrim(normalize(coalesce(p_typed_name, ''), NFC)), '\s+', ' ', 'g')
       <> regexp_replace(btrim(normalize(target.full_name, NFC)), '\s+', ' ', 'g') then
        raise exception 'The typed name does not match' using errcode = '22023';
    end if;
    if target.profile_id is not null then
        raise exception 'Unlink the admin account before erasing this person'
            using errcode = '55000';
    end if;

    -- Cascades to milestones, group_members, board_terms, pastoral_notes and
    -- member_change_requests; their audit triggers log the deletes, which the next step
    -- removes with everything else.
    delete from public.people p where p.id = p_person_id;

    perform set_config('audit.erasing', 'on', true);
    delete from audit.log l
    where (l.table_name = 'public.people' and l.record_id = person_key)
       or (l.table_name in ('public.milestones', 'public.group_members',
                            'public.board_terms', 'public.pastoral_notes',
                            'public.member_change_requests')
           and person_key in (l.old_data ->> 'person_id', l.new_data ->> 'person_id'));
    perform set_config('audit.erasing', 'off', true);

    insert into audit.log (actor_id, action, table_name, record_id, old_data, new_data)
    values ((select auth.uid()), 'erase', 'public.people', person_key, null, null);
end;
$$;
