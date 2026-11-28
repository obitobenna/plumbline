-- ════════════════════════════════════════════════════════════════════
-- PACT — record which Clerk user created each agreement
--
-- `created_by` holds the Clerk user id (e.g. "user_2abc…"). Seeded demo
-- rows have no owner (null). The server sets it from the verified Clerk
-- session — never from client input.
-- ════════════════════════════════════════════════════════════════════

alter table public.agreements
  add column created_by text;

create index agreements_created_by_idx on public.agreements (created_by);

comment on column public.agreements.created_by is
  'Clerk user id of the creator. Null for seeded demo data.';
