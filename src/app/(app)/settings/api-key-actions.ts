"use server";

import { getActor } from "@/lib/actor";
import { ApiKeysUnavailable, createApiKey, listApiKeys, revokeApiKey, type ApiKeyRecord } from "@/services/api-keys";

/** Session-authenticated API key management for Settings → API keys. */

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

function failure(err: unknown): { ok: false; error: string } {
  if (err instanceof ApiKeysUnavailable) return { ok: false, error: "API keys need database migration 0007_api_keys.sql to be run in Supabase." };
  if (err instanceof Error && err.message.startsWith("You can have")) return { ok: false, error: err.message };
  console.error(err);
  return { ok: false, error: "Something went wrong. No key was changed." };
}

async function owner() {
  const actor = await getActor();
  return actor?.userId ? actor : null;
}

export async function listApiKeysAction(): Promise<Result<{ keys: ApiKeyRecord[] }>> {
  const a = await owner();
  if (!a) return { ok: false, error: "Sign in to manage API keys." };
  try {
    return { ok: true, keys: await listApiKeys(a.userId!) };
  } catch (err) {
    return failure(err);
  }
}

export async function createApiKeyAction(name: string): Promise<Result<{ key: string; record: ApiKeyRecord }>> {
  const a = await owner();
  if (!a) return { ok: false, error: "Sign in to create API keys." };
  const clean = name.trim();
  if (clean.length < 2 || clean.length > 60) return { ok: false, error: "Name the key in 2–60 characters, e.g. “Research agent”." };
  try {
    const { key, record } = await createApiKey(a.userId!, a.userName, clean);
    return { ok: true, key, record };
  } catch (err) {
    return failure(err);
  }
}

export async function revokeApiKeyAction(id: string): Promise<Result<object>> {
  const a = await owner();
  if (!a) return { ok: false, error: "Sign in to revoke API keys." };
  if (!/^[A-Za-z0-9]{10}$/.test(id)) return { ok: false, error: "Unknown key." };
  try {
    return (await revokeApiKey(a.userId!, id)) ? { ok: true } : { ok: false, error: "That key was not found or is already revoked." };
  } catch (err) {
    return failure(err);
  }
}
