-- ════════════════════════════════════════════════════════════════════
-- PACT — grant table access to the server's role
--
-- Newer Supabase projects do not automatically expose new tables to the
-- Data API roles. The Next.js server connects with the SECRET key, which
-- maps to `service_role`; give that role (and only that role) access.
-- `anon` / `authenticated` stay ungranted, and RLS stays enabled.
-- ════════════════════════════════════════════════════════════════════

grant usage on schema public to service_role;

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Tables and sequences created by future migrations get the same access.
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

-- Explicitly ensure the public roles have nothing.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
