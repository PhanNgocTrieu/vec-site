-- Fake Sunday schedule for local development and tests. Never load into production.
insert into public.sermon_schedule (sunday, title, scripture, preacher, interpreter, logistics, welcoming) values
    (date '2026-03-01', 'Abide in the vine (fake)', 'John 15:1-8', 'Trần Thị Bích', 'Lê Hoàng Long', 'Hoàng Gia Huy', 'Mary Smith, Phạm Thị Hoa'),
    (date '2026-03-08', 'A living hope (fake)', '1 Peter 1:3-9', 'Fake Guest Pastor', null, null, 'John Smith');
