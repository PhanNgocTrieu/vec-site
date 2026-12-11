-- 005-attendance-events T004 (spec v0.8 US4, plan D11–D13, D16): events and registrations.
--
--   * events (D11) holds the minimum: titles and descriptions in both languages, time,
--     place, public or internal, the group of an internal event, registration settings.
--     003-cms later adds columns (pictures, albums) to this table rather than another one.
--   * Who manages an event (D16): events.manage_all (Secretary) every event;
--     events.manage_public (Media) public events; the lead or deputy of a group the internal
--     events of that group. Making an event public is for Media or the Secretary.
--   * Registrations (D12) only change through functions. register_for_event() locks the
--     event row, counts the seats taken (each registration plus its guests) and files the
--     new one as registered or waitlisted. The same email or phone on the same event comes
--     back as duplicate. promote_registration() takes the first on the waiting list when a
--     seat is free.
--   * The public form calls register_for_event() with the secret key from server code
--     (D13), after event_registration_attempt(): a keyed hash of the sender's IP, at most
--     10 a hour from one source and 200 a day for the whole site, kept 24 hours.
--   * Anyone (anon included) reads published public events: they are on the public site.

create table public.events (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique
        check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
    title_en text check (char_length(title_en) <= 150),
    title_vi text check (char_length(title_vi) <= 150),
    description_en text check (char_length(description_en) <= 5000),
    description_vi text check (char_length(description_vi) <= 5000),
    location text check (char_length(location) <= 200),
    starts_at timestamptz not null,
    ends_at timestamptz,
    is_public boolean not null default false,
    published_at timestamptz,
    cancelled_at timestamptz,
    group_id uuid references public.groups (id) on delete restrict,
    registration_enabled boolean not null default false,
    capacity int check (capacity > 0 and capacity <= 10000),
    registration_deadline timestamptz,
    -- Up to five extra questions: [{"id": "q1", "labelEn": "...", "labelVi": "...", "required": true}]
    questions jsonb not null default '[]'::jsonb,
    version int not null default 1,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint events_has_a_title check (
        coalesce(nullif(btrim(title_en), ''), nullif(btrim(title_vi), '')) is not null),
    constraint events_dates check (ends_at is null or ends_at >= starts_at),
    constraint events_public_has_no_group check (not (is_public and group_id is not null)),
    constraint events_questions check (
        jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 5)
);
create index events_starts_idx on public.events (starts_at);
create index events_group_idx on public.events (group_id);

create table public.event_registrations (
    id uuid primary key default gen_random_uuid(),
    event_id uuid not null references public.events (id) on delete restrict,
    -- Personal fields are emptied 90 days after the event (D15, T005); purged_at says when.
    full_name text check (char_length(btrim(full_name)) between 2 and 120),
    email extensions.citext check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
    phone text check (char_length(phone) <= 30),
    guests int not null default 0 check (guests between 0 and 20),
    answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
    consent_on date,
    status text not null check (status in ('registered', 'waitlisted', 'cancelled')),
    attended_at timestamptz,
    source text not null check (source in ('public', 'admin')),
    submission_id uuid unique,
    purged_at timestamptz,
    version int not null default 1,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint event_registrations_contact check (
        purged_at is not null
        or (full_name is not null and (email is not null or phone is not null)))
);
create index event_registrations_event_idx on public.event_registrations (event_id, created_at);
create unique index event_registrations_email_idx
    on public.event_registrations (event_id, lower(email::text))
    where status <> 'cancelled' and email is not null;
create unique index event_registrations_phone_idx
    on public.event_registrations (event_id, public.normalize_phone(phone))
    where status <> 'cancelled' and phone is not null;

-- Anti-spam counter for the public form (D13), as contact_rate_limit (002).
create table public.event_registration_attempts (
    id bigint generated always as identity primary key,
    submission_id uuid not null unique,
    source_hash text not null check (length(source_hash) between 1 and 128),
    created_at timestamptz not null default now()
);
create index event_registration_attempts_source_idx
    on public.event_registration_attempts (source_hash, created_at);

-- version, created_by, updated_at; questions are checked item by item.
create function public.events_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if exists (
        select 1 from jsonb_array_elements(new.questions) q
        where jsonb_typeof(q) <> 'object'
           or coalesce(q ->> 'id', '') !~ '^[a-z0-9_]{1,20}$'
           or coalesce(nullif(btrim(q ->> 'labelEn'), ''), nullif(btrim(q ->> 'labelVi'), '')) is null
           or char_length(coalesce(q ->> 'labelEn', '')) > 200
           or char_length(coalesce(q ->> 'labelVi', '')) > 200
           or jsonb_typeof(coalesce(q -> 'required', 'false'::jsonb)) <> 'boolean')
       or (select count(distinct q ->> 'id') from jsonb_array_elements(new.questions) q)
          <> jsonb_array_length(new.questions) then
        raise exception 'Each question needs an id and a label' using errcode = '22023';
    end if;
    if tg_op = 'INSERT' then
        new.version := 1;
        new.created_by := coalesce(new.created_by, auth.uid());
        new.created_at := now();
    else
        new.version := old.version + 1;
        new.created_by := old.created_by;
        new.created_at := old.created_at;
    end if;
    new.updated_at := now();
    return new;
end;
$$;
create trigger events_before_write
    before insert or update on public.events
    for each row execute function public.events_before_write();

create function public.event_registrations_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if tg_op = 'INSERT' then
        new.version := 1;
        new.created_by := coalesce(new.created_by, auth.uid());
        -- The waiting list goes by this: the moment of the insert, even within one transaction.
        new.created_at := clock_timestamp();
    else
        new.version := old.version + 1;
        new.created_by := old.created_by;
        new.created_at := old.created_at;
        new.event_id := old.event_id;
    end if;
    new.updated_at := now();
    return new;
end;
$$;
create trigger event_registrations_before_write
    before insert or update on public.event_registrations
    for each row execute function public.event_registrations_before_write();

-- ---------------------------------------------------------------------------
-- Who manages an event (D16)
-- ---------------------------------------------------------------------------
create function public.can_manage_event_as(p_is_public boolean, p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select (select public.has_permission('events.manage_all'))
        or (p_is_public and (select public.has_permission('events.manage_public')))
        or (not p_is_public and p_group_id is not null
            and p_group_id in (select public.led_group_ids()));
$$;

create function public.can_manage_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce((
        select public.can_manage_event_as(e.is_public, e.group_id)
        from public.events e where e.id = p_event_id), false);
$$;

-- Seats taken: each registration that holds a seat, with its guests.
create function public.event_seats_taken(p_event_id uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(sum(1 + r.guests), 0)::int
    from public.event_registrations r
    where r.event_id = p_event_id and r.status = 'registered';
$$;

-- ---------------------------------------------------------------------------
-- Registering (D12, D13)
-- ---------------------------------------------------------------------------

-- The public form's counter (D13). Server code only, with the secret key.
create function public.event_registration_attempt(p_submission_id uuid, p_source_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
    if p_submission_id is null or p_source_hash is null or p_source_hash = '' then
        raise exception 'submission id and source are required' using errcode = '22023';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('public.event_registration_attempts', 0));
    delete from public.event_registration_attempts where created_at < now() - interval '24 hours';
    if exists (select 1 from public.event_registration_attempts where submission_id = p_submission_id) then
        return 'duplicate';
    end if;
    if (select count(*) from public.event_registration_attempts
        where source_hash = p_source_hash and created_at >= now() - interval '1 hour') >= 10
       or (select count(*) from public.event_registration_attempts) >= 200 then
        return 'limited';
    end if;
    insert into public.event_registration_attempts (submission_id, source_hash)
    values (p_submission_id, p_source_hash);
    return 'ok';
end;
$$;

-- Files a registration. From the public form (secret key, p_source 'public'): the event must
-- be public, published, open for registration, before its deadline and not over. From the
-- admin (p_source 'admin'): the caller manages the event. Returns registered, waitlisted,
-- duplicate (same submission, email or phone) or closed.
create function public.register_for_event(
    p_event_id uuid, p_source text, p_submission_id uuid,
    p_full_name text, p_email text, p_phone text, p_guests int, p_answers jsonb)
returns table (status text, registration_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
    e public.events%rowtype;
    email_key text := nullif(lower(btrim(coalesce(p_email, ''))), '');
    phone_key text := public.normalize_phone(nullif(btrim(coalesce(p_phone, '')), ''));
    existing uuid;
    clean_answers jsonb;
    seats int := 1 + coalesce(p_guests, 0);
    new_status text;
    new_id uuid;
begin
    if p_source = 'public' then
        if (select auth.role()) is distinct from 'service_role' then
            raise exception 'The public form registers through the server' using errcode = '42501';
        end if;
    elsif p_source = 'admin' then
        if not public.can_manage_event(p_event_id) then
            raise exception 'You cannot manage this event' using errcode = '42501';
        end if;
    else
        raise exception 'Unknown source' using errcode = '22023';
    end if;

    select * into e from public.events ev where ev.id = p_event_id for update;
    if not found then
        raise exception 'Event not found' using errcode = '22023';
    end if;
    if not e.registration_enabled or e.cancelled_at is not null
       or (p_source = 'public' and (
            not e.is_public or e.published_at is null
            or (e.registration_deadline is not null and e.registration_deadline < now())
            or coalesce(e.ends_at, e.starts_at) < now())) then
        return query select 'closed'::text, null::uuid;
        return;
    end if;

    select r.id into existing from public.event_registrations r
    where r.event_id = p_event_id and r.status <> 'cancelled'
      and ((p_submission_id is not null and r.submission_id = p_submission_id)
           or (email_key is not null and lower(r.email::text) = email_key)
           or (phone_key is not null and public.normalize_phone(r.phone) = phone_key))
    limit 1;
    if existing is not null then
        return query select 'duplicate'::text, existing;
        return;
    end if;

    -- Only the questions of the event are kept; required ones must be answered.
    select coalesce(jsonb_object_agg(q ->> 'id', left(btrim(coalesce(p_answers ->> (q ->> 'id'), '')), 500))
                    filter (where nullif(btrim(coalesce(p_answers ->> (q ->> 'id'), '')), '') is not null),
                    '{}'::jsonb)
    into clean_answers
    from jsonb_array_elements(e.questions) q;
    if exists (select 1 from jsonb_array_elements(e.questions) q
               where coalesce((q ->> 'required')::boolean, false)
                 and not clean_answers ? (q ->> 'id')) then
        raise exception 'A required question is not answered' using errcode = '22023';
    end if;

    new_status := case
        when e.capacity is null or public.event_seats_taken(p_event_id) + seats <= e.capacity
            then 'registered'
        else 'waitlisted' end;

    insert into public.event_registrations (
        event_id, full_name, email, phone, guests, answers, consent_on, status, source,
        submission_id)
    values (
        p_event_id, regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g'),
        nullif(btrim(coalesce(p_email, '')), ''), nullif(btrim(coalesce(p_phone, '')), ''),
        coalesce(p_guests, 0), clean_answers, (select public.attendance_today()), new_status,
        p_source, p_submission_id)
    returning id into new_id;
    return query select new_status, new_id;
end;
$$;

-- Moves the first person on the waiting list to registered, when their seats are free.
create function public.promote_registration(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    r public.event_registrations%rowtype;
    e public.events%rowtype;
begin
    select * into r from public.event_registrations where id = p_id;
    if not found or not public.can_manage_event(r.event_id) then
        raise exception 'You cannot manage this registration' using errcode = '42501';
    end if;
    select * into e from public.events where id = r.event_id for update;
    select * into r from public.event_registrations where id = p_id;
    if r.status <> 'waitlisted' then
        raise exception 'This registration is not on the waiting list' using errcode = '55000';
    end if;
    if exists (select 1 from public.event_registrations w
               where w.event_id = r.event_id and w.status = 'waitlisted'
                 and (w.created_at, w.id) < (r.created_at, r.id)) then
        raise exception 'not_first_on_waitlist' using errcode = '55000';
    end if;
    if e.capacity is not null
       and public.event_seats_taken(r.event_id) + 1 + r.guests > e.capacity then
        raise exception 'no_free_seats' using errcode = '55000';
    end if;
    update public.event_registrations set status = 'registered' where id = p_id;
end;
$$;

create function public.cancel_registration(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    event uuid;
begin
    select r.event_id into event from public.event_registrations r where r.id = p_id;
    if event is null or not public.can_manage_event(event) then
        raise exception 'You cannot manage this registration' using errcode = '42501';
    end if;
    update public.event_registrations set status = 'cancelled'
    where id = p_id and status <> 'cancelled';
end;
$$;

create function public.mark_registration_attended(p_id uuid, p_attended boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    event uuid;
begin
    select r.event_id into event from public.event_registrations r where r.id = p_id;
    if event is null or not public.can_manage_event(event) then
        raise exception 'You cannot manage this registration' using errcode = '42501';
    end if;
    update public.event_registrations
    set attended_at = case when p_attended then coalesce(attended_at, now()) end
    where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS, grants, audit
-- ---------------------------------------------------------------------------
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.event_registration_attempts enable row level security;
revoke all on public.events, public.event_registrations, public.event_registration_attempts
    from public, anon, authenticated;

-- Public columns of published public events, for the public site.
grant select (id, slug, title_en, title_vi, description_en, description_vi, location,
              starts_at, ends_at, is_public, published_at, cancelled_at, registration_enabled,
              capacity, registration_deadline, questions)
    on public.events to anon;
grant select on public.events to authenticated;
grant insert (slug, title_en, title_vi, description_en, description_vi, location, starts_at,
              ends_at, is_public, published_at, group_id, registration_enabled, capacity,
              registration_deadline, questions)
    on public.events to authenticated;
grant update (slug, title_en, title_vi, description_en, description_vi, location, starts_at,
              ends_at, is_public, published_at, cancelled_at, group_id, registration_enabled,
              capacity, registration_deadline, questions)
    on public.events to authenticated;
grant delete on public.events to authenticated;

create policy "Anyone reads published public events" on public.events
    for select to anon, authenticated
    using (is_public and published_at is not null);
create policy "Event managers read their events" on public.events
    for select to authenticated
    using ((select public.can_manage_event_as(is_public, group_id)));
create policy "Event managers add events" on public.events
    for insert to authenticated
    with check ((select public.can_manage_event_as(is_public, group_id)));
create policy "Event managers edit their events" on public.events
    for update to authenticated
    using ((select public.can_manage_event_as(is_public, group_id)))
    with check ((select public.can_manage_event_as(is_public, group_id)));
-- An event with registrations is cancelled, not deleted.
create policy "Event managers delete events without registrations" on public.events
    for delete to authenticated
    using ((select public.can_manage_event_as(is_public, group_id))
           and not exists (select 1 from public.event_registrations r where r.event_id = events.id));

grant select on public.event_registrations to authenticated;
create policy "Event managers read registrations" on public.event_registrations
    for select to authenticated
    using ((select public.can_manage_event(event_id)));

revoke execute on function public.can_manage_event_as(boolean, uuid) from public, anon;
revoke execute on function public.can_manage_event(uuid) from public, anon;
revoke execute on function public.event_seats_taken(uuid) from public, anon;
revoke execute on function public.register_for_event(uuid, text, uuid, text, text, text, int, jsonb)
    from public, anon;
grant execute on function public.register_for_event(uuid, text, uuid, text, text, text, int, jsonb)
    to service_role, authenticated;
revoke execute on function public.promote_registration(uuid) from public, anon;
revoke execute on function public.cancel_registration(uuid) from public, anon;
revoke execute on function public.mark_registration_attended(uuid, boolean) from public, anon;
revoke all on function public.event_registration_attempt(uuid, text) from public, anon, authenticated;
grant execute on function public.event_registration_attempt(uuid, text) to service_role;

create trigger audit_events
    after insert or update or delete on public.events
    for each row execute function audit.log_change();
create trigger audit_event_registrations
    after insert or update or delete on public.event_registrations
    for each row execute function audit.log_change();

insert into audit.table_permissions (table_name, permission_code) values
    ('public.event_registrations', 'events.manage_all');
