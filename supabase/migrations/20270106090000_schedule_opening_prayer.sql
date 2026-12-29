-- Schedule (owner, 2026-12-28; spec decision 78): who leads the opening prayer each Sunday.
-- Policies, grants and the audit trigger of the table already cover the new column.
alter table public.sermon_schedule
    add column opening_prayer text check (char_length(opening_prayer) <= 200);
comment on table public.sermon_schedule is
    'The Sunday schedule: opening prayer, worship leader, preacher, interpreter, logistics and welcoming. The title and scripture of the sermon are no longer shown.';
