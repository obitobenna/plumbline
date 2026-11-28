import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/server";

/**
 * API keys for the public Plumbline API.
 *
 * Format: pl_test_<id>_<secret>   (id: 10 chars, secret: 32 chars, base62)
 * The id is public and used for lookup; only sha256(full key) is stored.
 * "test" because the escrow program runs on Solana Devnet.
 */

export const MAX_KEYS_PER_USER = 10;
const PREFIX = "pl_test_";
const KEY_RE = /^pl_test_([A-Za-z0-9]{10})_([A-Za-z0-9]{32})$/;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export interface ApiKeyRecord {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  /** Safe-to-display hint, e.g. "pl_test_AbC12dEf34_••••". */
  hint: string;
}

export interface ApiKeyOwner {
  keyId: string;
  keyName: string;
  ownerId: string;
  ownerName: string;
}

export class ApiKeysUnavailable extends Error {}

function randomString(length: number): string {
  const bytes = randomBytes(length * 2);
  let out = "";
  for (let i = 0; i < bytes.length && out.length < length; i++) {
    const b = bytes[i];
    if (b < 248) out += ALPHABET[b % 62]; // 248 = 4 × 62 → no modulo bias
  }
  if (out.length < length) return randomString(length);
  return out;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

function rowToRecord(r: { id: string; name: string; created_at: string; last_used_at: string | null; revoked_at: string | null }): ApiKeyRecord {
  return { id: r.id, name: r.name, createdAt: r.created_at, lastUsedAt: r.last_used_at, revokedAt: r.revoked_at, hint: `${PREFIX}${r.id}_••••` };
}

function tableMissing(message: string) {
  return /api_keys/.test(message) && /(does not exist|schema cache|not find)/i.test(message);
}

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) {
    if (tableMissing(res.error.message)) throw new ApiKeysUnavailable("API keys need database migration 0007_api_keys.sql.");
    throw new Error(`Supabase ${what} failed: ${res.error.message}`);
  }
  return res.data as T;
}

export async function listApiKeys(ownerId: string): Promise<ApiKeyRecord[]> {
  if (!isSupabaseConfigured()) return [];
  const rows = check(
    await getSupabase()
      .from("api_keys")
      .select("id, name, created_at, last_used_at, revoked_at")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false }),
    "list api keys",
  ) as Parameters<typeof rowToRecord>[0][];
  return rows.map(rowToRecord);
}

/** Creates a key and returns the full secret. It is never retrievable again. */
export async function createApiKey(ownerId: string, ownerName: string, name: string): Promise<{ key: string; record: ApiKeyRecord }> {
  const active = (await listApiKeys(ownerId)).filter((k) => !k.revokedAt).length;
  if (active >= MAX_KEYS_PER_USER) throw new Error(`You can have at most ${MAX_KEYS_PER_USER} active keys. Revoke one first.`);
  const id = randomString(10);
  const key = `${PREFIX}${id}_${randomString(32)}`;
  const row = check(
    await getSupabase()
      .from("api_keys")
      .insert({ id, owner_id: ownerId, owner_name: ownerName.slice(0, 120), name: name.slice(0, 60), secret_hash: sha256(key) })
      .select("id, name, created_at, last_used_at, revoked_at")
      .single(),
    "create api key",
  ) as Parameters<typeof rowToRecord>[0];
  return { key, record: rowToRecord(row) };
}

export async function revokeApiKey(ownerId: string, id: string): Promise<boolean> {
  const rows = check(
    await getSupabase()
      .from("api_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", id)
      .eq("owner_id", ownerId)
      .is("revoked_at", null)
      .select("id"),
    "revoke api key",
  ) as { id: string }[];
  return rows.length > 0;
}

/** Resolves a presented key to its owner, or null. Constant-time hash comparison. */
export async function authenticateApiKey(presented: string): Promise<ApiKeyOwner | null> {
  const m = KEY_RE.exec(presented);
  if (!m || !isSupabaseConfigured()) return null;
  const row = check(
    await getSupabase()
      .from("api_keys")
      .select("id, name, owner_id, owner_name, secret_hash, revoked_at, last_used_at")
      .eq("id", m[1])
      .maybeSingle(),
    "authenticate api key",
  ) as { id: string; name: string; owner_id: string; owner_name: string; secret_hash: string; revoked_at: string | null; last_used_at: string | null } | null;
  if (!row || row.revoked_at) return null;
  const a = Buffer.from(sha256(presented), "hex");
  const b = Buffer.from(row.secret_hash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  // Record usage at most once a minute per key; never block the request on it.
  const last = row.last_used_at ? Date.parse(row.last_used_at) : 0;
  if (Date.now() - last > 60_000) {
    void getSupabase().from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", row.id).then(() => undefined);
  }
  return { keyId: row.id, keyName: row.name, ownerId: row.owner_id, ownerName: row.owner_name || "API client" };
}
