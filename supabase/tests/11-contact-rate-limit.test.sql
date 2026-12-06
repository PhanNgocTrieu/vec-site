-- 002 T007: contact_rate_limit and its two functions (plan sections 3.1, 3.3, 3.4).
-- Starts from an empty table inside the transaction, so rows left by e2e runs do not count.
begin;
select plan(19);

delete from public.contact_rate_limit;

-- Locked down: RLS on, no API role reads, writes or calls the functions
select ok(
    (select relrowsecurity from pg_class where oid = 'public.contact_rate_limit'::regclass),
    'RLS is enabled'
);
select is(
    (select count(*)::int from pg_policies where tablename = 'contact_rate_limit'),
    0, 'no policies: nobody reaches it through the API'
);
select ok(
    not has_table_privilege('anon', 'public.contact_rate_limit', 'select, insert, update, delete')
    and not has_table_privilege('authenticated', 'public.contact_rate_limit', 'select, insert, update, delete'),
    'anon and authenticated have no table privileges'
);
select ok(
    not has_function_privilege('anon', 'public.contact_attempt(uuid, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.contact_attempt(uuid, text)', 'execute')
    and not has_function_privilege('anon', 'public.contact_mark_sent(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'public.contact_mark_sent(uuid)', 'execute'),
    'anon and authenticated cannot call the functions'
);
select ok(
    has_function_privilege('service_role', 'public.contact_attempt(uuid, text)', 'execute')
    and has_function_privilege('service_role', 'public.contact_mark_sent(uuid)', 'execute'),
    'service_role can call them'
);

set local role anon;
select throws_ok(
    $$select public.contact_attempt(gen_random_uuid(), 'x')$$,
    '42501', null, 'anon calling contact_attempt is refused'
);
select throws_ok(
    $$select * from public.contact_rate_limit$$,
    '42501', null, 'anon reading the table is refused'
);
reset role;

set local role authenticated;
select throws_ok(
    $$insert into public.contact_rate_limit (submission_id, source_hash) values (gen_random_uuid(), 'x')$$,
    '42501', null, 'a signed-in user writing the table is refused'
);
reset role;

-- ok, duplicate, mark sent (as the server does, with the secret key)
set local role service_role;
select is(
    public.contact_attempt('11111111-0000-4000-8000-000000000001', 'source-a'),
    'ok', 'a first submission is ok'
);
select is(
    public.contact_attempt('11111111-0000-4000-8000-000000000001', 'source-a'),
    'duplicate', 'the same submission again is a duplicate'
);
do $$ begin perform public.contact_mark_sent('11111111-0000-4000-8000-000000000001'); end $$;
reset role;
select ok(
    (select sent from public.contact_rate_limit where submission_id = '11111111-0000-4000-8000-000000000001'),
    'contact_mark_sent marks it sent'
);

-- 5 an hour from one source
set local role service_role;
select is(
    (select array_agg(public.contact_attempt(gen_random_uuid(), 'source-a')) from generate_series(1, 4)),
    array['ok', 'ok', 'ok', 'ok'], 'source-a reaches 5 in the hour'
);
select is(
    public.contact_attempt(gen_random_uuid(), 'source-a'),
    'limited', 'a sixth from the same source within the hour is limited'
);
select is(
    public.contact_attempt(gen_random_uuid(), 'source-b'),
    'ok', 'another source is still ok'
);
reset role;

-- Older than an hour no longer counts for the source
update public.contact_rate_limit set created_at = now() - interval '2 hours' where source_hash = 'source-a';
set local role service_role;
select is(
    public.contact_attempt(gen_random_uuid(), 'source-a'),
    'ok', 'after an hour the source may send again'
);
reset role;

-- Rows older than 24 hours are deleted on the next attempt
insert into public.contact_rate_limit (submission_id, source_hash, created_at)
select gen_random_uuid(), 'old-' || n, now() - interval '25 hours' from generate_series(1, 3) n;
set local role service_role;
-- (in a do block: a bare select would print "ok", which pg_prove reads as a test)
do $$ begin perform public.contact_attempt(gen_random_uuid(), 'source-c'); end $$;
reset role;
select is(
    (select count(*)::int from public.contact_rate_limit where created_at < now() - interval '24 hours'),
    0, 'rows older than 24 hours are deleted'
);

-- 50 a day for the whole site
insert into public.contact_rate_limit (submission_id, source_hash)
select gen_random_uuid(), 'filler-' || n
from generate_series(1, 50 - (select count(*)::int from public.contact_rate_limit)) n;
set local role service_role;
select is(
    public.contact_attempt(gen_random_uuid(), 'source-new'),
    'limited', 'the 51st submission of the day is limited, whatever the source'
);
reset role;

-- Input checks
set local role service_role;
select throws_ok(
    $$select public.contact_attempt(gen_random_uuid(), '')$$,
    '22023', null, 'an empty source is refused'
);
select throws_ok(
    $$select public.contact_attempt(null, 'source-a')$$,
    '22023', null, 'a missing submission id is refused'
);
reset role;

select * from finish();
rollback;
