-- Announcement cards get a body text (owner, 2026-12-29; spec decision 82), optional like
-- the time, the place and the image. Policies and the audit trigger of the table cover it.
alter table public.schedule_announcements
    add column content text check (char_length(content) <= 5000);
comment on column public.schedule_announcements.content is
    'What the announcement says, plain text with line breaks (spec decision 82).';
grant insert (content), update (content) on public.schedule_announcements to authenticated;
