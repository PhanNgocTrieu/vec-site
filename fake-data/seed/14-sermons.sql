-- Fake sermon schedule for local development and tests. Never load into production.
insert into public.sermon_schedule (sunday, title, scripture, preacher, interpreter) values
    (date '2026-03-01', 'Abide in the vine (fake)', 'John 15:1-8', 'Trần Thị Bích', 'Lê Hoàng Long'),
    (date '2026-03-08', 'A living hope (fake)', '1 Peter 1:3-9', 'Fake Guest Pastor', null);
