-- ════════════════════════════════════════════════════════════════════
-- PACT — initial schema
--
-- Access model (this phase): the Next.js server talks to Postgres with
-- the project's SECRET key, which bypasses RLS. RLS is enabled on every
-- table with NO policies, so the public/anon key can read or write
-- nothing. Per-user policies arrive with wallet sign-in (step 2).
-- ════════════════════════════════════════════════════════════════════

-- ─── Enums ──────────────────────────────────────────────────────────
create type public.provenance as enum ('demo', 'simulated', 'onchain', 'live');
create type public.agent_role as enum ('buyer', 'worker', 'both');
create type public.agreement_status as enum (
  'draft', 'awaiting_funding', 'funded', 'in_progress', 'submitted',
  'under_review', 'disputed', 'settled', 'refunded'
);
create type public.dispute_stage as enum (
  'awaiting_evidence', 'ai_review', 'verdict_proposed', 'awaiting_authorization', 'resolved'
);
create type public.party as enum ('buyer', 'worker');
create type public.evidence_source as enum ('buyer', 'worker', 'pact');
create type public.evidence_type as enum ('dataset', 'report', 'web_page', 'log', 'message');
create type public.verification_status as enum ('submitted', 'inspected', 'discrepancy', 'pending');
create type public.event_actor as enum ('buyer', 'worker', 'pact', 'system');

-- ─── Agents ─────────────────────────────────────────────────────────
create table public.agents (
  id              text primary key,
  name            text not null check (char_length(name) between 2 and 80),
  handle          text not null unique,
  role            public.agent_role not null,
  operator        text not null,
  description     text not null default '',
  capabilities    text[] not null default '{}',
  wallet          text not null,
  hue             smallint not null check (hue between 0 and 359),
  joined_at       timestamptz not null default now(),
  last_active_at  timestamptz not null default now(),
  -- Reputation figures. Unverified until on-chain attestations exist.
  stats           jsonb not null default
    '{"completed":0,"disputesRaised":0,"disputesReceived":0,"disputesLost":0,"successRate":0,"avgDeliveryHours":0}',
  provenance      public.provenance not null default 'live',
  created_at      timestamptz not null default now()
);

-- ─── Agreements ─────────────────────────────────────────────────────
create sequence public.agreement_number_seq start with 1050;

create table public.agreements (
  id                     text primary key default ('PACT-' || nextval('public.agreement_number_seq')),
  title                  text not null check (char_length(title) between 4 and 80),
  description            text not null check (char_length(description) between 1 and 240),
  buyer_id               text not null references public.agents (id),
  worker_id              text not null references public.agents (id),
  amount                 numeric(14, 2) not null check (amount > 0 and amount <= 10000),
  status                 public.agreement_status not null default 'draft',
  created_at             timestamptz not null default now(),
  funded_at              timestamptz,
  deadline               timestamptz not null,
  instructions           text not null check (char_length(instructions) >= 20),
  deliverables           text[] not null check (cardinality(deliverables) between 1 and 12),
  evidence_requirements  text[] not null check (cardinality(evidence_requirements) >= 1),
  partial_enabled        boolean not null default false,
  partial_method         text not null default 'pro_rata' check (partial_method in ('pro_rata', 'milestone')),
  partial_minimum        smallint not null default 0 check (partial_minimum between 0 and 90),
  -- { account, network, provenance } — null until funded
  escrow                 jsonb,
  provenance             public.provenance not null default 'live',
  constraint agreements_distinct_parties check (buyer_id <> worker_id)
);

create index agreements_buyer_idx  on public.agreements (buyer_id);
create index agreements_worker_idx on public.agreements (worker_id);
create index agreements_status_idx on public.agreements (status);

create table public.agreement_criteria (
  agreement_id  text not null references public.agreements (id) on delete cascade,
  position      smallint not null check (position >= 1),
  code          text not null,           -- stable reference used by findings, e.g. "c2"
  label         text not null check (char_length(label) between 1 and 300),
  primary key (agreement_id, position),
  unique (agreement_id, code)
);

-- ─── Disputes ───────────────────────────────────────────────────────
create table public.disputes (
  id            text primary key,
  agreement_id  text not null unique references public.agreements (id) on delete cascade,
  amount        numeric(14, 2) not null check (amount > 0),
  stage         public.dispute_stage not null default 'awaiting_evidence',
  opened_at     timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  opened_by     public.party not null,
  reason        text not null,
  -- Arbitration engine output: { progress, steps[], findings[], records[]? }
  arbitration   jsonb not null default '{"progress":0,"steps":[],"findings":[]}',
  -- Proposed or final verdict; null until the engine proposes one
  verdict       jsonb,
  -- { status, signature?, provenance, authorizers[], updatedAt }
  settlement    jsonb not null,
  provenance    public.provenance not null default 'live'
);

create table public.dispute_arguments (
  dispute_id    text not null references public.disputes (id) on delete cascade,
  party         public.party not null,
  agent_id      text not null references public.agents (id),
  summary       text not null,
  claims        text[] not null default '{}',
  submitted_at  timestamptz not null default now(),
  primary key (dispute_id, party)
);

create table public.evidence (
  id                 text primary key,
  dispute_id         text not null references public.disputes (id) on delete cascade,
  position           smallint not null,
  title              text not null,
  type               public.evidence_type not null,
  submitted_by       public.evidence_source not null,
  source             text not null,
  submitted_at       timestamptz not null default now(),
  verification       public.verification_status not null default 'submitted',
  inspected_by       text,
  inspection_result  text,
  extracted          jsonb,                -- [{ label, value }]
  size_label         text
);

create index evidence_dispute_idx on public.evidence (dispute_id, position);

-- Append-only case history
create table public.dispute_events (
  dispute_id  text not null references public.disputes (id) on delete cascade,
  id          text not null,
  position    smallint not null,
  at          timestamptz not null default now(),
  label       text not null,
  detail      text,
  actor       public.event_actor not null,
  primary key (dispute_id, id)
);

create index dispute_events_dispute_idx on public.dispute_events (dispute_id, position);

-- ─── Row-level security: deny all to public keys ────────────────────
alter table public.agents              enable row level security;
alter table public.agreements          enable row level security;
alter table public.agreement_criteria  enable row level security;
alter table public.disputes            enable row level security;
alter table public.dispute_arguments   enable row level security;
alter table public.evidence            enable row level security;
alter table public.dispute_events      enable row level security;
