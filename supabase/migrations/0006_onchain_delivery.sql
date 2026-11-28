-- ════════════════════════════════════════════════════════════════════
-- Plumbline — on-chain escrow and deliveries
--
-- • agreements.delivery: what the worker submitted (note, evidence URLs) and
--   the independent Firecrawl inspection of each URL.
-- • agreements.escrow already holds { account, network, provenance, … };
--   provenance becomes 'onchain' once the server has verified the program
--   account on Solana.
-- ════════════════════════════════════════════════════════════════════

alter table public.agreements
  add column if not exists delivery jsonb;

comment on column public.agreements.delivery is
  '{ note, urls[], submittedAt, submittedBy, inspections[] } — written by the server only.';
