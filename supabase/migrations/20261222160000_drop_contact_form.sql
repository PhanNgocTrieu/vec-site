-- Drop the public contact form's rate limit (spec-structure.md section 1: the public site is a
-- "Coming soon" page; the contact page and its form are removed). The table only held
-- 24 hours of anonymous hashed counters, so nothing of value is lost.
drop function if exists public.contact_mark_sent(uuid);
drop function if exists public.contact_attempt(uuid, text);
drop table if exists public.contact_rate_limit cascade;
