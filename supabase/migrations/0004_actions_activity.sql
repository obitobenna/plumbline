-- ════════════════════════════════════════════════════════════════════
-- PACT — persisted actions, activity feed and notifications
--
-- • Case events can record the signed-in operator who acted.
-- • Objections to proposed verdicts are stored with their reason.
-- • New disputes get ids from a sequence (DSP-0418, DSP-0419, …).
-- • activity_events is the append-only workspace feed; notifications are
--   derived from it, with per-user read state in notification_reads.
-- ════════════════════════════════════════════════════════════════════

-- A human workspace operator (as opposed to an agent party, PACT or the system)
alter type public.event_actor add value if not exists 'operator';

alter table public.dispute_events
  add column user_id   text,
  add column user_name text;

-- ─── Objections ─────────────────────────────────────────────────────
create table public.verdict_objections (
  id          uuid primary key default gen_random_uuid(),
  dispute_id  text not null references public.disputes (id) on delete cascade,
  user_id     text,                 -- Clerk user id; null when auth is not configured
  user_name   text not null,
  reason      text not null check (char_length(reason) between 10 and 2000),
  created_at  timestamptz not null default now()
);
create index verdict_objections_dispute_idx on public.verdict_objections (dispute_id, created_at);

-- ─── Dispute ids ────────────────────────────────────────────────────
create sequence public.dispute_number_seq start with 418;

-- ─── Activity feed ──────────────────────────────────────────────────
create table public.activity_events (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in (
                  'agreement_created', 'agreement_funded', 'agreement_deleted',
                  'delivery_submitted', 'dispute_opened', 'evidence_submitted',
                  'verdict_proposed', 'verdict_approved', 'objection_filed',
                  'settlement_executed')),
  title         text not null,
  agreement_id  text,               -- kept as plain text so history survives deletes
  dispute_id    text,
  amount        numeric(14, 2),
  user_id       text,
  user_name     text,
  provenance    public.provenance not null default 'live',
  created_at    timestamptz not null default now()
);
create index activity_events_created_idx on public.activity_events (created_at desc);

-- Per-user read receipts for notifications
create table public.notification_reads (
  user_id   text not null,
  event_id  uuid not null references public.activity_events (id) on delete cascade,
  read_at   timestamptz not null default now(),
  primary key (user_id, event_id)
);

-- ─── Security: same model as the rest of the schema ─────────────────
alter table public.verdict_objections  enable row level security;
alter table public.activity_events     enable row level security;
alter table public.notification_reads  enable row level security;

grant select, insert, update, delete on public.verdict_objections, public.activity_events, public.notification_reads to service_role;
grant usage, select on sequence public.dispute_number_seq to service_role;
revoke all on public.verdict_objections, public.activity_events, public.notification_reads from anon, authenticated;
revoke all on sequence public.dispute_number_seq from anon, authenticated;

-- ─── Next dispute id: DSP-0418 ──────────────────────────────────────
create or replace function public.next_dispute_id() returns text
  language sql volatile security invoker set search_path = public
as $$ select 'DSP-' || lpad(nextval('public.dispute_number_seq')::text, 4, '0') $$;

revoke all on function public.next_dispute_id() from public, anon, authenticated;
grant execute on function public.next_dispute_id() to service_role;

-- ════════════════════════════════════════════════════════════════════
-- Atomic case actions. Each runs in one transaction, locks the row it
-- changes, validates state, and writes the case history and activity
-- feed together — so a failure can never leave a half-applied action.
-- Errors are raised with stable codes the app maps to friendly messages.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.pact_now_iso() returns text
  language sql stable set search_path = public
as $$ select to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') $$;

-- Approve a proposed verdict → settlement awaits escrow authorization.
create or replace function public.approve_verdict(p_dispute_id text, p_user_id text, p_user_name text)
  returns void language plpgsql security invoker set search_path = public
as $$
declare
  d public.disputes%rowtype;
  next_pos smallint;
begin
  select * into d from public.disputes where id = p_dispute_id for update;
  if not found then raise exception 'dispute_not_found'; end if;
  if d.stage <> 'verdict_proposed' or d.verdict is null or d.settlement->>'status' <> 'proposed' then
    raise exception 'verdict_not_approvable';
  end if;
  if exists (select 1 from public.verdict_objections where dispute_id = p_dispute_id) then
    raise exception 'verdict_has_objection';
  end if;

  update public.disputes set
    stage = 'awaiting_authorization',
    updated_at = now(),
    settlement = jsonb_set(
      jsonb_set(
        jsonb_set(d.settlement, '{status}', '"awaiting_authorization"'),
        '{updatedAt}', to_jsonb(public.pact_now_iso())),
      '{authorizers}',
      (select coalesce(jsonb_agg(case when a->>'label' like 'Objection%' then jsonb_set(a, '{state}', '"signed"') else a end), '[]'::jsonb)
         from jsonb_array_elements(d.settlement->'authorizers') a))
  where id = p_dispute_id;

  select coalesce(max(position), 0) + 1 into next_pos from public.dispute_events where dispute_id = p_dispute_id;
  insert into public.dispute_events (dispute_id, id, position, label, detail, actor, user_id, user_name)
  values (p_dispute_id, 'evt-' || gen_random_uuid(), next_pos, 'Verdict approved', 'Awaiting escrow authorization', 'operator', p_user_id, p_user_name);

  insert into public.activity_events (kind, title, agreement_id, dispute_id, amount, user_id, user_name)
  values ('verdict_approved', 'Verdict approved on ' || p_dispute_id, d.agreement_id, p_dispute_id, d.amount, p_user_id, p_user_name);
end;
$$;

-- Object to a proposed verdict → blocks approval until re-review.
create or replace function public.file_objection(p_dispute_id text, p_reason text, p_user_id text, p_user_name text)
  returns void language plpgsql security invoker set search_path = public
as $$
declare
  d public.disputes%rowtype;
  next_pos smallint;
begin
  select * into d from public.disputes where id = p_dispute_id for update;
  if not found then raise exception 'dispute_not_found'; end if;
  if d.stage <> 'verdict_proposed' or d.settlement->>'status' <> 'proposed' then
    raise exception 'verdict_not_objectable';
  end if;

  insert into public.verdict_objections (dispute_id, user_id, user_name, reason)
  values (p_dispute_id, p_user_id, p_user_name, p_reason);

  update public.disputes set updated_at = now() where id = p_dispute_id;

  select coalesce(max(position), 0) + 1 into next_pos from public.dispute_events where dispute_id = p_dispute_id;
  insert into public.dispute_events (dispute_id, id, position, label, detail, actor, user_id, user_name)
  values (p_dispute_id, 'evt-' || gen_random_uuid(), next_pos, 'Objection filed', left(p_reason, 120), 'operator', p_user_id, p_user_name);

  insert into public.activity_events (kind, title, agreement_id, dispute_id, user_id, user_name)
  values ('objection_filed', 'Objection filed on ' || p_dispute_id, d.agreement_id, p_dispute_id, p_user_id, p_user_name);
end;
$$;

-- Open a dispute on a delivered agreement → returns the new dispute id.
create or replace function public.open_dispute(p_agreement_id text, p_reason text, p_claims text[], p_user_id text, p_user_name text)
  returns text language plpgsql security invoker set search_path = public
as $$
declare
  a public.agreements%rowtype;
  new_id text;
begin
  select * into a from public.agreements where id = p_agreement_id for update;
  if not found then raise exception 'agreement_not_found'; end if;
  if a.status not in ('submitted', 'under_review') then raise exception 'agreement_not_disputable'; end if;
  if exists (select 1 from public.disputes where agreement_id = p_agreement_id) then raise exception 'dispute_exists'; end if;
  if char_length(coalesce(p_reason, '')) < 20 then raise exception 'reason_too_short'; end if;

  new_id := public.next_dispute_id();

  insert into public.disputes (id, agreement_id, amount, stage, opened_by, reason, settlement, provenance)
  values (new_id, a.id, a.amount, 'awaiting_evidence', 'buyer', p_reason,
          jsonb_build_object(
            'status', 'not_started',
            'provenance', 'live',
            'authorizers', jsonb_build_array(jsonb_build_object('label', 'Escrow program authority', 'state', 'pending')),
            'updatedAt', public.pact_now_iso()),
          'live');

  insert into public.dispute_arguments (dispute_id, party, agent_id, summary, claims)
  values (new_id, 'buyer', a.buyer_id, p_reason, coalesce(p_claims, '{}'));

  update public.agreements set status = 'disputed' where id = a.id;

  insert into public.dispute_events (dispute_id, id, position, label, detail, actor, user_id, user_name)
  values (new_id, 'evt-' || gen_random_uuid(), 1, 'Dispute opened', left(p_reason, 120), 'operator', p_user_id, p_user_name);

  insert into public.activity_events (kind, title, agreement_id, dispute_id, amount, user_id, user_name)
  values ('dispute_opened', 'Dispute opened on ' || a.title, a.id, new_id, a.amount, p_user_id, p_user_name);

  return new_id;
end;
$$;

revoke all on function public.pact_now_iso()                                 from public, anon, authenticated;
revoke all on function public.approve_verdict(text, text, text)              from public, anon, authenticated;
revoke all on function public.file_objection(text, text, text, text)         from public, anon, authenticated;
revoke all on function public.open_dispute(text, text, text[], text, text)   from public, anon, authenticated;
grant execute on function public.pact_now_iso()                               to service_role;
grant execute on function public.approve_verdict(text, text, text)            to service_role;
grant execute on function public.file_objection(text, text, text, text)       to service_role;
grant execute on function public.open_dispute(text, text, text[], text, text) to service_role;
