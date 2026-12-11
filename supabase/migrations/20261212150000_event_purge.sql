-- 005-attendance-events T005 (spec v0.8 US4, plan D15, spike S1): a guest's registration
-- details are erased 90 days after the event; the counts stay.
--
-- purge_event_registrations() empties the name, email, phone and answers of registrations
-- whose event ended more than 90 days ago, and sets purged_at. Status, guests and attended
-- stay for the yearly numbers. The audit rows of those registrations lose the same fields,
-- including the rows this purge itself writes. pg_cron runs it every day at 02:17 Vietnam
-- time (19:17 UTC).

create extension if not exists pg_cron;

create function public.purge_event_registrations()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
    purged uuid[];
begin
    with done as (
        update public.event_registrations r
        set full_name = null, email = null, phone = null, answers = '{}'::jsonb,
            purged_at = now()
        from public.events e
        where e.id = r.event_id
          and r.purged_at is null
          and coalesce(e.ends_at, e.starts_at) < now() - interval '90 days'
        returning r.id
    )
    select coalesce(array_agg(id), '{}') into purged from done;

    if cardinality(purged) > 0 then
        perform set_config('audit.erasing', 'on', true);
        update audit.log l
        set old_data = l.old_data - array['full_name', 'email', 'phone', 'answers'],
            new_data = l.new_data - array['full_name', 'email', 'phone', 'answers']
        where l.table_name = 'public.event_registrations'
          and l.record_id = any (select unnest(purged)::text);
        perform set_config('audit.erasing', 'off', true);
    end if;
    return cardinality(purged);
end;
$$;
comment on function public.purge_event_registrations() is
    'Erases guests'' registration details 90 days after the event (005 D15). Run daily by pg_cron.';
revoke all on function public.purge_event_registrations() from public, anon, authenticated;

select cron.schedule(
    'purge-event-registrations',
    '17 19 * * *',
    $$select public.purge_event_registrations()$$
);
