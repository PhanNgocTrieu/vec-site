-- Fake board terms for local development and tests (004 T004). The boards and roles come
-- from the migration (found by name); only the people and terms here are fake.
-- Never load into production.
insert into public.board_terms (board_role_id, person_id, started_on, ended_on)
select r.id, v.person_id::uuid, v.started_on::date, v.ended_on::date
from (values
    -- Senior Pastor: Đặng Đức Đạt.
    ('Senior Pastor', 'bbbbbbbb-0000-4000-8000-000000000009', '2020-01-01', null),
    -- Deacons: Nguyễn Văn An (also leads the Sơn Trà group) and Trần Thị Bích (also leads
    -- Worship Team): each shows once with both roles.
    ('Deacon / Core Team', 'bbbbbbbb-0000-4000-8000-000000000001', '2024-01-01', null),
    ('Deacon / Core Team', 'bbbbbbbb-0000-4000-8000-000000000002', '2024-01-01', null),
    -- An ended term: history only.
    ('Deacon / Core Team', 'bbbbbbbb-0000-4000-8000-000000000015', '2021-01-01', '2023-12-31')
) as v (role_name, person_id, started_on, ended_on)
-- Role names are unique across the starting boards (Head Unit, Core Team; migration
-- 20261208100000).
join public.board_roles r on r.name_en = v.role_name;

-- Spec v1.2 (004 T020): the Core Team and reporting lines. Võ Văn Dũng is the fake Core
-- Team Leader and reports to the Senior Pastor; the two deacons report to him.
insert into public.board_terms (board_role_id, person_id, started_on, reports_to_person_id)
select r.id, 'bbbbbbbb-0000-4000-8000-000000000006', '2025-01-01',
    'bbbbbbbb-0000-4000-8000-000000000009'
from public.board_roles r where r.name_en = 'Core Team Leader';

update public.board_terms t set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000006'
from public.board_roles r
where r.id = t.board_role_id and r.name_en = 'Deacon / Core Team' and t.ended_on is null;

-- Ministries report to a deacon: Media and Translation to Nguyễn Văn An (the deacon@
-- account), Worship, Welcome and Treasury to Trần Thị Bích. Small groups report to the
-- Core Team Leader.
update public.groups set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000001'
where kind = 'ministry' and name_en in ('Media Team', 'Translation Team');
update public.groups set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000002'
where kind = 'ministry' and name_en in ('Worship Team', 'Welcome Team', 'Treasury Team');
update public.groups set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000006'
where kind = 'small_group';
