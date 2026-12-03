-- 001-foundation T008: positions, responsibilities, permissions and their assignment.
-- See specs/001-foundation/plan.md sections 3.1, 3.2 and 3.4.
-- These are lookup tables: only migrations change them. Signed-in users may read them.

-- Shared trigger function: keeps updated_at current on every table that has it.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

comment on function public.set_updated_at() is
    'Trigger function: sets updated_at to now() on update. Attach with a BEFORE UPDATE trigger.';

-- Positions (chức vụ): one per user.
create table public.positions (
    code text primary key check (code ~ '^[a-z][a-z_]*$'),
    name_en text not null,
    name_vi text not null,
    sort_order int not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Responsibilities (nhiệm vụ): any number per user.
create table public.responsibilities (
    code text primary key check (code ~ '^[a-z][a-z_]*$'),
    name_en text not null,
    name_vi text not null,
    sort_order int not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Permissions: 'module.action' strings. Each feature adds its own in its migration.
create table public.permissions (
    code text primary key check (code ~ '^[a-z][a-z_]*\.[a-z][a-z_]*$'),
    description text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.position_permissions (
    position_code text not null references public.positions (code),
    permission_code text not null references public.permissions (code),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    primary key (position_code, permission_code)
);

create table public.responsibility_permissions (
    responsibility_code text not null references public.responsibilities (code),
    permission_code text not null references public.permissions (code),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    primary key (responsibility_code, permission_code)
);

-- Lookups by permission (used when computing a user's permissions).
create index position_permissions_permission_idx on public.position_permissions (permission_code);
create index responsibility_permissions_permission_idx on public.responsibility_permissions (permission_code);

create trigger set_updated_at before update on public.positions
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.responsibilities
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.permissions
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.position_permissions
    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.responsibility_permissions
    for each row execute function public.set_updated_at();

-- Row level security: read-only for signed-in users; anon gets nothing.
alter table public.positions enable row level security;
alter table public.responsibilities enable row level security;
alter table public.permissions enable row level security;
alter table public.position_permissions enable row level security;
alter table public.responsibility_permissions enable row level security;

create policy "Signed-in users can read positions"
    on public.positions for select to authenticated using (true);
create policy "Signed-in users can read responsibilities"
    on public.responsibilities for select to authenticated using (true);
create policy "Signed-in users can read permissions"
    on public.permissions for select to authenticated using (true);
create policy "Signed-in users can read position permissions"
    on public.position_permissions for select to authenticated using (true);
create policy "Signed-in users can read responsibility permissions"
    on public.responsibility_permissions for select to authenticated using (true);

-- Defence in depth: table privileges match the policies.
revoke all on public.positions, public.responsibilities, public.permissions,
    public.position_permissions, public.responsibility_permissions
    from anon, authenticated;
grant select on public.positions, public.responsibilities, public.permissions,
    public.position_permissions, public.responsibility_permissions
    to authenticated;

-- Initial data (configuration, not fake data).
insert into public.positions (code, name_en, name_vi, sort_order) values
    ('pastoral_team', 'Pastoral Team', 'Ban lãnh đạo', 10),
    ('deacon', 'Deacon', 'Chấp sự', 20),
    ('leader', 'Leader', 'Lãnh đạo nhóm / ban', 30),
    ('staff', 'Staff', 'Nhân sự', 40);

insert into public.responsibilities (code, name_en, name_vi, sort_order) values
    ('treasurer', 'Treasurer', 'Thủ quỹ', 10),
    ('secretary', 'Secretary', 'Thư ký', 20),
    ('media', 'Media', 'Biên tập / Media', 30),
    ('offering_counter', 'Offering counter', 'Người kiểm đếm', 40),
    ('system_admin', 'System admin', 'Quản trị hệ thống', 50);

insert into public.permissions (code, description) values
    ('admin.access', 'Open the admin area'),
    ('users.manage', 'Invite users, assign titles, positions and responsibilities, disable accounts'),
    ('titles.manage', 'Add, rename and hide titles'),
    ('audit.view', 'Read the audit log');

-- Staff has no default permissions: without a responsibility it cannot open the admin area.
insert into public.position_permissions (position_code, permission_code) values
    ('pastoral_team', 'admin.access'),
    ('pastoral_team', 'users.manage'),
    ('pastoral_team', 'audit.view'),
    ('deacon', 'admin.access'),
    ('deacon', 'audit.view'),
    ('leader', 'admin.access');

insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('treasurer', 'admin.access'),
    ('secretary', 'admin.access'),
    ('media', 'admin.access'),
    ('offering_counter', 'admin.access'),
    ('system_admin', 'admin.access'),
    ('system_admin', 'users.manage'),
    ('system_admin', 'titles.manage'),
    ('system_admin', 'audit.view');
