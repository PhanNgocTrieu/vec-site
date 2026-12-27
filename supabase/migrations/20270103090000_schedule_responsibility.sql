-- Schedule (owner, 2026-12-27; spec decision 74): the sermon schedule also says who does the
-- logistics and the welcoming of each Sunday. Typed text, so several names fit. Policies,
-- grants and the audit trigger of the table already cover the new columns.
alter table public.sermon_schedule
    add column logistics text check (char_length(logistics) <= 200),
    add column welcoming text check (char_length(welcoming) <= 200);
comment on table public.sermon_schedule is
    'The Sunday schedule: preacher, interpreter, logistics and welcoming, and the title and scripture of the sermon.';
