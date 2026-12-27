-- Schedule (owner, 2026-12-27; spec decision 75): who leads worship each Sunday. Policies,
-- grants and the audit trigger of the table already cover the new column.
alter table public.sermon_schedule
    add column worship_leader text check (char_length(worship_leader) <= 200);
comment on table public.sermon_schedule is
    'The Sunday schedule: worship leader, preacher, interpreter, logistics and welcoming. The title and scripture of the sermon are no longer shown.';
