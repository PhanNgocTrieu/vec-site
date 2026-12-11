-- Fake attendance and newcomers for local development and tests (005 T006, plan section 6).
-- Invented names only. Never load into production: pnpm check:no-fake-data looks for the
-- fake emails and the ids below.
--
-- Dates are relative to today (Vietnam time), so the data stays useful whenever the seed
-- runs. The attendance start date is moved 75 days back (production keeps 2027-01-01).
--   * Sunday services: the 8 Sundays before the most recent one (the most recent Sunday is
--     left empty for the e2e tests). Hai Chau takes its roll every week; Son Tra skips one.
--   * Hai Chau small-group meetings on Wednesdays, Worship Team meetings on Saturdays, up to
--     today: some are still within the 7 days, most are not.
--   * Newcomers 99999999-0000-4000-8000-0000000001NN, one of them came twice.
-- People and groups: fake-data/seed/03-members.sql, 04-groups.sql. Leader account …03 marks
-- Hai Chau; secretary …06 (lead of Worship) marks Worship.

begin;

update public.attendance_settings set start_date = public.attendance_today() - 75;

create temporary table fake_dates on commit drop as
select public.attendance_today()
       - (extract(isodow from public.attendance_today())::int % 7) as last_sunday;

-- Sunday services: head counts, and each small group's roll.
insert into public.meetings (kind, meeting_date, head_count, anonymous_newcomers)
select 'sunday', d.last_sunday - 7 * k, 38 + k, case when k = 3 then 1 else 0 end
from fake_dates d, generate_series(1, 8) k;

insert into public.attendance_rolls (meeting_id, group_id, created_by)
select m.id, g.id, 'aaaaaaaa-0000-4000-8000-000000000003'
from public.meetings m
cross join (values ('dddddddd-0000-4000-8000-000000000001'::uuid),
                   ('dddddddd-0000-4000-8000-000000000002'::uuid)) g (id)
where m.kind = 'sunday'
  -- Son Tra did not take its roll one week.
  and not (g.id = 'dddddddd-0000-4000-8000-000000000002'
           and m.meeting_date = (select last_sunday - 21 from fake_dates));

-- Small-group meetings (Wednesdays) and Worship Team meetings (Saturdays).
insert into public.meetings (kind, group_id, meeting_date)
select 'small_group', 'dddddddd-0000-4000-8000-000000000001', d.last_sunday - 4 - 7 * k
from fake_dates d, generate_series(0, 7) k
where d.last_sunday - 4 - 7 * k <= public.attendance_today();
insert into public.meetings (kind, group_id, meeting_date)
select 'ministry', g.id, d.last_sunday - 1 - 7 * k
from fake_dates d, generate_series(0, 7) k, public.groups g
where g.name_en = 'Worship Team';

insert into public.attendance_rolls (meeting_id, group_id)
select m.id, m.group_id from public.meetings m where m.kind <> 'sunday';

-- Who came. Hai Chau: lead …03 always, deputy …11 most weeks, …04 every other week, …07
-- now and then. Son Tra: lead …01, …08, …09 most weeks. Worship: lead …02, member …12.
insert into public.attendance_marks (roll_id, person_id, marked_by)
select r.id, p.person_id, 'aaaaaaaa-0000-4000-8000-000000000003'
from public.attendance_rolls r
join public.meetings m on m.id = r.meeting_id
join (values
    ('dddddddd-0000-4000-8000-000000000001'::uuid, 'bbbbbbbb-0000-4000-8000-000000000003'::uuid, 1),
    ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000011', 3),
    ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000004', 2),
    ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000007', 5),
    ('dddddddd-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', 1),
    ('dddddddd-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000008', 3),
    ('dddddddd-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000009', 4)
) p (group_id, person_id, skip_every) on p.group_id = r.group_id
-- Skip one meeting in every skip_every (1: never skips), by week number.
where p.skip_every = 1
   or (extract(week from m.meeting_date)::int % p.skip_every) <> 0;

insert into public.attendance_marks (roll_id, person_id, marked_by)
select r.id, p.person_id, 'aaaaaaaa-0000-4000-8000-000000000006'
from public.attendance_rolls r
join public.groups g on g.id = r.group_id and g.name_en = 'Worship Team'
cross join (values ('bbbbbbbb-0000-4000-8000-000000000002'::uuid),
                   ('bbbbbbbb-0000-4000-8000-000000000012'::uuid)) p (person_id);

-- Newcomers who agreed to their details being kept.
insert into public.newcomers (id, full_name, phone, email, note, consent_on) values
    ('99999999-0000-4000-8000-000000000101', 'Đặng Thu Mai (giả)', '0900 000 501',
     'mai.newcomer@vision-fake.test', 'Came with a colleague', public.attendance_today() - 35),
    ('99999999-0000-4000-8000-000000000102', 'Fake Newcomer Tuan', null,
     'tuan.newcomer@vision-fake.test', null, public.attendance_today() - 28);
insert into public.newcomer_visits (newcomer_id, meeting_id)
select v.newcomer_id, m.id
from (values ('99999999-0000-4000-8000-000000000101'::uuid, 5),
             ('99999999-0000-4000-8000-000000000101'::uuid, 2),
             ('99999999-0000-4000-8000-000000000102'::uuid, 4)) v (newcomer_id, weeks_ago)
join public.meetings m on m.kind = 'sunday'
 and m.meeting_date = (select last_sunday - 7 * v.weeks_ago from fake_dates);

commit;
