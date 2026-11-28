import { ApiError, handler, json, preflight, readJson, str, strList } from "@/lib/api/http";
import { firecrawlEnabled, inspectUrl } from "@/lib/firecrawl";

/**
 * Stand-alone verification: does this page satisfy these criteria?
 * The same Firecrawl inspection used for deliveries. Stricter rate limit: it spends crawl credits.
 */
const WINDOW_MS = 60_000;
const LIMIT = 10;
const usage = new Map<string, { start: number; count: number }>();

export const POST = handler(async ({ key }, request) => {
  if (!firecrawlEnabled()) throw new ApiError(503, "not_configured", "Inspection needs a Firecrawl API key in this deployment.");
  const now = Date.now();
  const u = usage.get(key.keyId);
  if (!u || now - u.start >= WINDOW_MS) usage.set(key.keyId, { start: now, count: 1 });
  else if (++u.count > LIMIT) throw new ApiError(429, "rate_limited", `Inspection is limited to ${LIMIT} per minute per key.`);

  const body = await readJson(request);
  const url = str(body, "url", { required: true, max: 2048 });
  try {
    const p = new URL(url);
    if (p.protocol !== "https:" && p.protocol !== "http:") throw new Error();
  } catch {
    throw new ApiError(400, "invalid_request", "`url` must be an http(s) web address.");
  }
  const criteria = strList(body, "criteria", { required: true, max: 12 });
  if (criteria.length === 0) throw new ApiError(400, "invalid_request", "`criteria` needs at least one item.");
  const inspection = await inspectUrl(url, { title: str(body, "title", { max: 120 }) || "Ad-hoc inspection", instructions: str(body, "instructions", { max: 2000 }), criteria });
  return json({ object: "inspection", ...inspection });
});

export const OPTIONS = preflight;
