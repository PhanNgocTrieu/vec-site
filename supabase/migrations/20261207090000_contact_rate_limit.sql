-- 002 T007: anti-spam counter for the public contact form (plan sections 3.1, 3.3, 3.4).
-- It never holds the message, the name or the email: only a keyed hash of the sender's IP
-- (HMAC-SHA256, made on the server with CONTACT_RATE_SECRET), kept 24 hours.

create table public.contact_rate_limit (
    id bigint generated always as identity primary key,
    -- One per form submission: a second click with the same id is not sent again (D9).
    submission_id uuid not null unique,
    source_hash text not null check (length(source_hash) between 1 and 128),
    sent boolean not null default false,
    created_at timestamptz not null default now()
);

comment on table public.contact_rate_limit is
    'Anti-spam counter for the contact form: hashed source, no message content. Rows older than 24 hours are deleted by contact_attempt().';

create index contact_rate_limit_source_idx on public.contact_rate_limit (source_hash, created_at);
create index contact_rate_limit_created_idx on public.contact_rate_limit (created_at);

-- RLS on with no policy: nobody reads or writes it through the API. Only the two functions
-- below touch it, called with the secret key from server code.
alter table public.contact_rate_limit enable row level security;
revoke all on table public.contact_rate_limit from public, anon, authenticated;

-- Limits (spec US5, plan D8): 5 per hour from one source, 50 per day for the whole site
-- (Resend's free sending allowance).
create function public.contact_attempt(p_submission_id uuid, p_source_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
    if p_submission_id is null or p_source_hash is null or p_source_hash = '' then
        raise exception 'submission id and source are required' using errcode = '22023';
    end if;

    -- Count and insert under one lock, so two submissions at the same time cannot both slip
    -- under a limit. One lock for the whole table: the site's 50-a-day limit is shared, and
    -- traffic is tiny.
    perform pg_advisory_xact_lock(hashtextextended('public.contact_rate_limit', 0));

    delete from public.contact_rate_limit where created_at < now() - interval '24 hours';

    if exists (select 1 from public.contact_rate_limit where submission_id = p_submission_id) then
        return 'duplicate';
    end if;

    if (select count(*) from public.contact_rate_limit
        where source_hash = p_source_hash and created_at >= now() - interval '1 hour') >= 5
       or (select count(*) from public.contact_rate_limit) >= 50 then
        return 'limited';
    end if;

    insert into public.contact_rate_limit (submission_id, source_hash)
    values (p_submission_id, p_source_hash);
    return 'ok';
end;
$$;

create function public.contact_mark_sent(p_submission_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
    update public.contact_rate_limit set sent = true where submission_id = p_submission_id;
$$;

revoke all on function public.contact_attempt(uuid, text) from public, anon, authenticated;
revoke all on function public.contact_mark_sent(uuid) from public, anon, authenticated;
grant execute on function public.contact_attempt(uuid, text) to service_role;
grant execute on function public.contact_mark_sent(uuid) to service_role;
