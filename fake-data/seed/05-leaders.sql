-- Fake leader team for local development and tests (spec 3.2 Leader Team).
-- The roles come from the migration (found by name). Never load into production.
insert into public.leader_assignments (role_id, person_id, title, group_id, started_on)
select r.id, v.person_id::uuid, v.title, g.id, v.started_on::date
from (values
    ('Core Team', 'bbbbbbbb-0000-4000-8000-000000000001', 'Deacon (fake)', null, '2024-01-07'),
    ('Department staff', 'bbbbbbbb-0000-4000-8000-000000000002', 'Worship leader (fake)', 'Worship Team', '2023-01-01'),
    ('Cell group staff', 'bbbbbbbb-0000-4000-8000-000000000003', 'Hai Chau group lead (fake)', 'Hai Chau group (fake)', '2025-01-05')
) as v (role_name, person_id, title, group_name, started_on)
join public.church_roles r on r.name_en = v.role_name
left join public.groups g on g.name_en = v.group_name;

-- The org chart: a Head Unit of typed names (not in the member list) and a Core Team Leader,
-- who looks after the Worship Team.
insert into public.leader_assignments (id, role_id, person_id, person_other, title, chart_order)
select v.id::uuid, r.id, v.person_id::uuid, v.person_other, v.title, v.chart_order
from (values
    ('abababab-0000-4000-8000-000000000001', 'Head Unit', null, 'Fake Assistant Pastor', 'Assistant Pastor (fake)', 1),
    ('abababab-0000-4000-8000-000000000002', 'Head Unit', null, 'Fake Senior Pastor', 'Senior Pastor (fake)', 2),
    ('abababab-0000-4000-8000-000000000003', 'Core Team Leader', 'bbbbbbbb-0000-4000-8000-000000000002', null, null, 1)
) as v (id, role_name, person_id, person_other, title, chart_order)
join public.church_roles r on r.name_en = v.role_name;

update public.groups set overseer_id = 'abababab-0000-4000-8000-000000000003'
 where name_en = 'Worship Team';
