import "server-only";
import { revalidateTag } from "next/cache";
import { isDemoUser, NO_ACCESS, type Viewer } from "@/lib/viewer";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { ApiKeysUnavailable, authenticateApiKey, type ApiKeyOwner } from "@/services/api-keys";
import type { OpContext } from "@/services/ops/context";

/**
 * Shared plumbing for /api/v1 route handlers:
 * Bearer API-key authentication, a per-key rate limit, JSON parsing and a
 * single error shape: { "error": { "code": "...", "message": "..." } }.
 */

export interface ApiContext {
  key: ApiKeyOwner;
  viewer: Viewer;
  /** Same operation context the dashboard's server actions use. */
  op: OpContext;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};

export function json(data: unknown, status = 200, extra?: Record<string, string>): Response {
  return Response.json(data, { status, headers: { ...CORS, "Cache-Control": "no-store", ...extra } });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof ApiError) {
    return json({ error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } }, err.status);
  }
  if (err instanceof ApiKeysUnavailable) return json({ error: { code: "not_configured", message: err.message } }, 503);
  console.error(err);
  return json({ error: { code: "internal_error", message: "Something went wrong. Nothing was changed unless a result says otherwise." } }, 500);
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

/* ─────────────── Rate limit (per key, per server instance) ─────────────── */

const WINDOW_MS = 60_000;
const LIMIT = 120;
const hits = new Map<string, { start: number; count: number }>();

function rateLimit(keyId: string): { remaining: number; reset: number } {
  const now = Date.now();
  let h = hits.get(keyId);
  if (!h || now - h.start >= WINDOW_MS) {
    h = { start: now, count: 0 };
    hits.set(keyId, h);
  }
  h.count++;
  const reset = Math.ceil((h.start + WINDOW_MS - now) / 1000);
  if (h.count > LIMIT) throw new ApiError(429, "rate_limited", `Too many requests. Limit is ${LIMIT} per minute per key; retry in ${reset}s.`);
  return { remaining: LIMIT - h.count, reset };
}

/* ─────────────── Authentication ─────────────── */

export async function authenticate(request: Request): Promise<ApiContext> {
  if (!isSupabaseConfigured()) throw new ApiError(503, "not_configured", "The API needs the database to be configured.");
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new ApiError(401, "unauthorized", "Missing API key. Send `Authorization: Bearer pl_test_…`. Create a key in Settings → API keys.");
  const key = await authenticateApiKey(token);
  if (!key) throw new ApiError(401, "unauthorized", "Invalid or revoked API key.");
  rateLimit(key.keyId);
  return {
    key,
    viewer: { userId: key.ownerId, isDemo: isDemoUser(key.ownerId) },
    op: {
      actor: { userId: key.ownerId, userName: `${key.ownerName} · API` },
      // Route handlers cannot use updateTag; expire immediately so the dashboard shows API changes on next view.
      invalidate: (tag) => revalidateTag(tag, { expire: 0 }),
    },
  };
}

/** Wraps a handler with auth + error mapping. */
export function handler<P = unknown>(fn: (ctx: ApiContext, request: Request, params: P) => Promise<Response>) {
  return async (request: Request, route?: { params: Promise<P> }): Promise<Response> => {
    try {
      const ctx = await authenticate(request);
      const params = route?.params ? await route.params : ({} as P);
      return await fn(ctx, request, params);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) throw new ApiError(415, "unsupported_media_type", "Send a JSON body with `Content-Type: application/json`.");
  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body as T;
  } catch {
    throw new ApiError(400, "invalid_json", "The request body is not a valid JSON object.");
  }
}

/* ─────────────── Field helpers ─────────────── */

export function str(body: Record<string, unknown>, field: string, opts: { required?: boolean; max?: number } = {}): string {
  const v = body[field];
  if (v === undefined || v === null || v === "") {
    if (opts.required) throw new ApiError(400, "invalid_request", `\`${field}\` is required.`);
    return "";
  }
  if (typeof v !== "string") throw new ApiError(400, "invalid_request", `\`${field}\` must be a string.`);
  if (opts.max && v.length > opts.max) throw new ApiError(400, "invalid_request", `\`${field}\` must be at most ${opts.max} characters.`);
  return v;
}

export function strList(body: Record<string, unknown>, field: string, opts: { required?: boolean; max?: number } = {}): string[] {
  const v = body[field];
  if (v === undefined || v === null) {
    if (opts.required) throw new ApiError(400, "invalid_request", `\`${field}\` is required.`);
    return [];
  }
  if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) throw new ApiError(400, "invalid_request", `\`${field}\` must be an array of strings.`);
  const list = (v as string[]).map((s) => s.trim()).filter(Boolean);
  if (opts.max && list.length > opts.max) throw new ApiError(400, "invalid_request", `\`${field}\` can have at most ${opts.max} items.`);
  return list;
}

/** Maps a `{ ok: false, error }` result from a shared operation to an HTTP error. */
export function fromResult<T extends { ok: boolean }>(r: T, fallbackStatus = 422): Extract<T, { ok: true }> {
  if (r.ok) return r as Extract<T, { ok: true }>;
  const e = r as unknown as { error: string; fieldErrors?: Record<string, string> };
  if (e.error === NO_ACCESS.error || /not found|no longer exists/i.test(e.error)) throw new ApiError(404, "not_found", "No such resource for this API key.");
  if (/already|changed state|can only|only |cannot|no longer/i.test(e.error)) throw new ApiError(409, "conflict", e.error, e.fieldErrors);
  throw new ApiError(fallbackStatus, "invalid_request", e.error, e.fieldErrors);
}
