-- Run once, after schema.sql. Only the platform admin can create or delete cafes.
revoke insert, update, delete on public.cafes from anon, authenticated;
grant select, insert, delete on public.cafes to service_role;
