-- Plumbline public API: per-user API keys.
-- Only a SHA-256 hash of each key is stored; the full key is shown once at creation.

create table if not exists public.api_keys (
  id            text primary key,            -- public key id, embedded in the key itself
  owner_id      text not null,               -- Clerk user id that owns the key
  owner_name    text not null default '',    -- shown in the activity feed for API actions
  name          text not null,
  secret_hash   text not null,               -- sha256(full key), hex
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz,
  revoked_at    timestamptz
);

create index if not exists api_keys_owner_idx on public.api_keys (owner_id);

-- Same model as every other table: RLS on, no policies, server-only access.
alter table public.api_keys enable row level security;
grant select, insert, update, delete on public.api_keys to service_role;
