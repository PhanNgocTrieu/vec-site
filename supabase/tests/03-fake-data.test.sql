-- 001-foundation T010: the fake test accounts loaded from fake-data/seed cover every case
-- the permission tests need. Runs after `pnpm db:reset` (which loads the seed).
begin;
select plan(9);

select is(
    (select count(*)::int from public.profiles where email not like '%@vision-fake.test'),
    0,
    'every seeded profile uses the reserved fake domain'
);
select set_eq(
    $$select distinct position_code from public.profiles where status = 'active'$$,
    $$select code from public.positions$$,
    'at least one active account per position'
);
select set_eq(
    $$select distinct ur.responsibility_code from public.user_responsibilities ur
      join public.profiles p on p.id = ur.user_id where p.status = 'active'$$,
    $$select code from public.responsibilities$$,
    'at least one active account per responsibility'
);
select isnt_empty(
    $$select 1 from public.profiles p where p.position_code = 'staff' and p.status = 'active'
      and not exists (select 1 from public.user_responsibilities ur where ur.user_id = p.id)$$,
    'an active staff account with no responsibility'
);
select isnt_empty(
    $$select 1 from public.profiles where status = 'disabled'$$,
    'a disabled account'
);
select isnt_empty(
    $$select 1 from public.profiles where status = 'invited'$$,
    'an invited account that has not signed in yet'
);
select isnt_empty(
    $$select user_id from public.user_responsibilities group by user_id having count(*) > 1$$,
    'an account with several responsibilities'
);
select is(
    (select count(*)::int from public.profiles p join auth.users u on u.id = p.id
     where u.email = p.email::text),
    (select count(*)::int from public.profiles),
    'every profile has a matching auth user with the same email'
);
select isnt_empty(
    $$select 1 from auth.users where email = 'disabled@vision-fake.test' and banned_until > now()$$,
    'the disabled account is banned in Supabase Auth'
);

select * from finish();
rollback;
