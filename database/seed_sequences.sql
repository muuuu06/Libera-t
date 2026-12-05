select setval(pg_get_serial_sequence('public.users', 'id'), coalesce((select max(id) from public.users), 1), true);
select setval(pg_get_serial_sequence('public.confessions', 'id'), coalesce((select max(id) from public.confessions), 1), true);
select setval(pg_get_serial_sequence('public.comments', 'id'), coalesce((select max(id) from public.comments), 1), true);