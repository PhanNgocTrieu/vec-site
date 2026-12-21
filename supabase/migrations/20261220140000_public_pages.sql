-- Operation → Home Page, About Us, Visit Us, Contact and Events (spec 3.3, decisions 43-46):
-- the content of the public site, managed in the admin. Nothing is shown on the public site
-- yet (anon reads nothing), like posts and ministries.
--
--   * page_blocks   : the content blocks of the pages home, about, visit and contact. A block
--                     has a title and a text in English and Vietnamese (at least one title or
--                     one text), an order and an on/off switch.
--   * church_info   : ONE row with the church's visiting and contact details (address, service
--                     times, phone, email, map and social links). Visit Us, Contact and the
--                     footer of the public site all read it. Updated only, never added or
--                     deleted, so the row always exists.
--   * public_events : events announced on the public site. Independent of plans and the
--                     calendar. Draft (publish_at null), scheduled or published, and a
--                     "featured" flag for the home page. No sign-up.
--
-- Every admin user reads; content.manage writes (every position and System admin), as for
-- posts. Images and sign-up are not part of this step (decision 49).

-- 1. Content blocks -------------------------------------------------------------------------
create table public.page_blocks (
    id uuid primary key default gen_random_uuid(),
    page text not null check (page in ('home', 'about', 'visit', 'contact')),
    title_en text check (char_length(title_en) <= 200),
    title_vi text check (char_length(title_vi) <= 200),
    body_en text check (char_length(body_en) <= 20000),
    body_vi text check (char_length(body_vi) <= 20000),
    sort_order int not null default 100 check (sort_order between 0 and 9999),
    enabled boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint page_blocks_has_content check (
        coalesce(nullif(btrim(title_en), ''), nullif(btrim(title_vi), ''),
                 nullif(btrim(body_en), ''), nullif(btrim(body_vi), '')) is not null)
);
comment on table public.page_blocks is
    'Content blocks of the public pages home, about, visit and contact (Operation).';
create index page_blocks_page_idx on public.page_blocks (page, sort_order);

-- 2. Church details -------------------------------------------------------------------------
create table public.church_info (
    id boolean primary key default true check (id),
    address text check (char_length(address) <= 300),
    service_times_en text check (char_length(service_times_en) <= 500),
    service_times_vi text check (char_length(service_times_vi) <= 500),
    phone text check (char_length(phone) <= 40),
    email text check (char_length(email) <= 200),
    map_url text check (map_url ~ '^https://' and char_length(map_url) <= 500),
    facebook_url text check (facebook_url ~ '^https://' and char_length(facebook_url) <= 500),
    youtube_url text check (youtube_url ~ '^https://' and char_length(youtube_url) <= 500),
    updated_at timestamptz not null default now()
);
comment on table public.church_info is
    'One row: how to find and reach the church; used by Visit Us, Contact and the public footer.';
insert into public.church_info (id) values (true);

-- 3. Public events --------------------------------------------------------------------------
create table public.public_events (
    id uuid primary key default gen_random_uuid(),
    title_en text check (char_length(title_en) <= 200),
    title_vi text check (char_length(title_vi) <= 200),
    description_en text check (char_length(description_en) <= 5000),
    description_vi text check (char_length(description_vi) <= 5000),
    location text check (char_length(location) <= 200),
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    featured boolean not null default false,
    publish_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint public_events_has_a_title check (
        coalesce(nullif(btrim(title_en), ''), nullif(btrim(title_vi), '')) is not null),
    constraint public_events_dates check (ends_at >= starts_at)
);
comment on table public.public_events is
    'Events announced on the public site (Operation → Events); not linked to plans or the calendar.';
create index public_events_starts_idx on public.public_events (starts_at desc);

-- 4. Triggers, RLS and grants ---------------------------------------------------------------
do $$
declare t text;
begin
    foreach t in array array['page_blocks', 'church_info', 'public_events'] loop
        execute format('create trigger set_updated_at before update on public.%I
                        for each row execute function public.set_updated_at()', t);
        execute format('create trigger audit after insert or update or delete on public.%I
                        for each row execute function audit.log_change()', t);
        execute format('alter table public.%I enable row level security', t);
        execute format('revoke all on public.%I from public, anon, authenticated', t);
        execute format('grant all on public.%I to service_role', t);
        execute format('create policy "Admin users read %s" on public.%I for select
                        to authenticated using ((select public.has_permission(''admin.access'')))', t, t);
        execute format('create policy "Content managers edit %s" on public.%I for update
                        to authenticated using ((select public.has_permission(''content.manage'')))
                        with check ((select public.has_permission(''content.manage'')))', t, t);
    end loop;
    -- church_info is only ever updated; the other two are added to and deleted from.
    foreach t in array array['page_blocks', 'public_events'] loop
        execute format('grant select, insert, update, delete on public.%I to authenticated', t);
        execute format('create policy "Content managers add %s" on public.%I for insert
                        to authenticated with check ((select public.has_permission(''content.manage'')))', t, t);
        execute format('create policy "Content managers delete %s" on public.%I for delete
                        to authenticated using ((select public.has_permission(''content.manage'')))', t, t);
    end loop;
end $$;
grant select, update on public.church_info to authenticated;
