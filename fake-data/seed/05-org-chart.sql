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
    ('Deacon', 'bbbbbbbb-0000-4000-8000-000000000001', '2024-01-01', null),
    ('Deacon', 'bbbbbbbb-0000-4000-8000-000000000002', '2024-01-01', null),
    -- An ended term: history only.
    ('Deacon', 'bbbbbbbb-0000-4000-8000-000000000015', '2021-01-01', '2023-12-31')
) as v (role_name, person_id, started_on, ended_on)
join public.board_roles r on r.name_en = v.role_name
join public.boards b on b.id = r.board_id and b.name_en = 'Leadership Board';
