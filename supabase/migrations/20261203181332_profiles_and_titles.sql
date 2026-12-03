-- 001-foundation T009: user profiles, their responsibilities, and titles.
-- See specs/001-foundation/plan.md section 3.1.
-- RLS is enabled with no policies yet: everything is blocked until T012 adds them.

create extension if not exists citext with schema extensions;

-- One row per account. Permissions come from position_code + user_responsibilities.
create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    full_name text not null check (length(trim(full_name)) > 0),
    email extensions.citext not null unique,
    position_code text not null references public.positions (code),
    locale text not null default 'en' check (locale in ('en', 'vi')),
    status text not null default 'invited' check (status in ('invited', 'active', 'disabled')),
    invited_by uuid references public.profiles (id) on delete set null,
    invited_at timestamptz not null default now(),
    activated_at timestamptz,
    disabled_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

comment on column public.profiles.email is 'Copied from auth.users.email.';
comment on column public.profiles.status is 'invited → active (first sign-in) → disabled. Only active users have permissions.';

create table public.user_responsibilities (
    user_id uuid not null references public.profiles (id) on delete cascade,
    responsibility_code text not null references public.responsibilities (code),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    primary key (user_id, responsibility_code)
);

-- Titles (chức danh): display only, never grant permissions. Configurable by System admin.
create table public.titles (
    id uuid primary key default gen_random_uuid(),
    code text not null unique check (code ~ '^[a-z][a-z_]*$'),
    name_en text not null check (length(trim(name_en)) > 0),
    name_vi text not null check (length(trim(name_vi)) > 0),
    abbreviation_vi text,
    sort_order int not null default 0,
    is_hidden boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- A title that is assigned to someone cannot be deleted, only hidden (on delete restrict).
create table public.user_titles (
    user_id uuid not null references public.profiles (id) on delete cascade,
    title_id uuid not null references public.titles (id) on delete restrict,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    primary key (user_id, title_id)
);

create index profiles_position_code_idx on public.profiles (position_code);
create index profiles_invited_by_idx on public.profiles (invited_by);
create index user_responsibilities_code_idx on public.user_responsibilities (responsibility_code);
create index user_titles_title_idx on public.user_titles (title_id);

create trigger set_updated_at before update on public.profiles
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.user_responsibilities
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.titles
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.user_titles
    for each row execute function public.set_updated_at();

-- Row level security on, no policies yet (T012). No table privileges for API roles until then.
alter table public.profiles enable row level security;
alter table public.user_responsibilities enable row level security;
alter table public.titles enable row level security;
alter table public.user_titles enable row level security;

revoke all on public.profiles, public.user_responsibilities, public.titles, public.user_titles
    from anon, authenticated;

-- Initial titles (configuration, not fake data). English names as proposed in the spec.
insert into public.titles (code, name_en, name_vi, abbreviation_vi, sort_order) values
    ('senior_pastor', 'Senior Pastor', 'Mục sư Quản nhiệm', 'MSQN', 10),
    ('ordained_pastor', 'Ordained Pastor', 'Mục sư Nhiệm chức', 'MSNC', 20),
    ('associate_pastor', 'Associate Pastor', 'Mục sư Phụ tá', null, 30),
    ('evangelist', 'Evangelist', 'Truyền đạo', null, 40),
    ('deacon', 'Deacon', 'Chấp sự', null, 50),
    ('full_time_staff', 'Full-time Staff', 'Nhân sự trọn thời gian', null, 60),
    ('ministry_leader', 'Ministry Leader', 'Trưởng ban ngành', null, 70),
    ('assistant_ministry_leader', 'Assistant Ministry Leader', 'Phó ban ngành', null, 80),
    ('small_group_leader', 'Small Group Leader', 'Trưởng nhóm', null, 90),
    ('assistant_small_group_leader', 'Assistant Small Group Leader', 'Phó nhóm', null, 100);
