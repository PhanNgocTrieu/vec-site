-- Member details from the church's own member list (owner, 2026-12-21): ethnicity, baptism,
-- marriage, where they live (split from the free-text address), study or work, when they joined
-- Vision, the church they came from, and whether they are currently faithful (trung tín).
-- Every column is optional: a blank stays null and the screens show "-".
-- RLS, grants and the audit trigger on public.people already cover new columns.

alter table public.people
    add column ethnicity text check (char_length(ethnicity) <= 60),
    add column baptism text check (baptism in ('baptized', 'not_baptized')),
    add column marital_status text check (marital_status in ('single', 'married')),
    add column married_on date check (married_on > date '1900-01-01'),
    add column village text check (char_length(village) <= 120),
    add column commune text check (char_length(commune) <= 120),
    add column district text check (char_length(district) <= 120),
    add column province text check (char_length(province) <= 120),
    add column major text check (char_length(major) <= 160),
    add column school text check (char_length(school) <= 160),
    add column occupation text check (char_length(occupation) <= 160),
    add column joined_on date check (joined_on > date '1900-01-01'),
    add column former_church text check (char_length(former_church) <= 160),
    add column faithful boolean;

comment on column public.people.baptism is 'baptized | not_baptized; null = not recorded.';
comment on column public.people.married_on is 'Only when marital_status is married and the date is known.';
comment on column public.people.joined_on is 'Column "Vision" of the member list: when the person joined Vision.';
comment on column public.people.faithful is 'Trung tín: false = on the "not faithful" list of the year; null = not recorded.';
