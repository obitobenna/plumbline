import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-side Supabase client.
 *
 * Uses the project's SECRET key, which bypasses row-level security, so it
 * must never reach the browser — the `server-only` import makes the build
 * fail if any client component imports this module.
 *
 * When the env vars are absent the app falls back to the demo fixtures.
 */

export type DataSource = "supabase" | "demo";

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

export function getDataSource(): DataSource {
  return isSupabaseConfigured() ? "supabase" : "demo";
}

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.");
  }
  client ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}

/** Throws a readable error for a failed query. */
export function assertOk<T>(result: { data: T | null; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`Supabase ${what} failed: ${result.error.message}`);
  return result.data as T;
}
