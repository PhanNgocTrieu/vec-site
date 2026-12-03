-- Sample pgTAP test: confirms the test runner and pgTAP work on the local database.
begin;
select plan(2);

select has_schema('public', 'public schema exists');
select has_schema('auth', 'Supabase auth schema exists');

select * from finish();
rollback;
