import "server-only";
import { createHash } from "node:crypto";
import type { DeliveryInspection } from "@/types/domain";

/**
 * Independent evidence inspection with Firecrawl.
 * Each submitted URL is fetched by Firecrawl, and its LLM extraction judges
 * the page against every acceptance criterion. The page content is hashed so
 * the verdict is tied to exactly what was inspected.
 */

export const firecrawlEnabled = () => Boolean(process.env.FIRECRAWL_API_KEY);

const SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    summary: { type: "string", description: "One sentence: what this page is." },
    criteria: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          met: { type: "boolean" },
          reason: { type: "string", description: "Short, specific evidence from the page." },
        },
        required: ["label", "met", "reason"],
      },
    },
  },
  required: ["summary", "criteria"],
};

export async function inspectUrl(
  url: string,
  context: { title: string; instructions: string; criteria: string[] },
): Promise<DeliveryInspection> {
  const inspectedAt = new Date().toISOString();
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) {
    return { url, status: "skipped", summary: "Firecrawl is not configured; this URL was not inspected.", inspectedBy: "—", inspectedAt };
  }

  const prompt = [
    `You are independently verifying a delivery for the agreement "${context.title}".`,
    `Task given to the worker: ${context.instructions}`,
    `For EACH acceptance criterion below, decide whether THIS page provides evidence that it is met.`,
    `Be strict: if the page does not show it, mark met=false. Keep reasons short and cite what the page shows.`,
    `Return the criteria in the same order with the exact labels.`,
    ...context.criteria.map((c, i) => `${i + 1}. ${c}`),
  ].join("\n");

  try {
    const res = await fetch("https://api.firecrawl.dev/v1/scrape", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        formats: ["markdown", "json"],
        onlyMainContent: true,
        timeout: 45000,
        jsonOptions: { schema: SCHEMA, prompt },
      }),
      signal: AbortSignal.timeout(60_000),
    });
    const body = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      data?: {
        markdown?: string;
        json?: { title?: string; summary?: string; criteria?: { label: string; met: boolean; reason: string }[] };
        metadata?: { title?: string; statusCode?: number };
      };
    };
    if (!res.ok || !body.success || !body.data) {
      return {
        url,
        status: "error",
        summary: body.error ? `Firecrawl could not inspect this URL: ${body.error}` : `Firecrawl returned HTTP ${res.status}.`,
        inspectedBy: "Firecrawl",
        inspectedAt,
      };
    }

    const { markdown = "", json, metadata } = body.data;
    const httpStatus = metadata?.statusCode;
    const reachable = httpStatus === undefined || (httpStatus >= 200 && httpStatus < 400);
    const criteria = context.criteria.map((label, i) => {
      const j = json?.criteria?.[i];
      return { label, met: Boolean(reachable && j?.met), reason: j?.reason ?? (reachable ? "No judgement returned." : `Page returned HTTP ${httpStatus}.`) };
    });
    return {
      url,
      status: reachable && criteria.every((c) => c.met) ? "pass" : "fail",
      httpStatus,
      title: json?.title || metadata?.title,
      summary: json?.summary ?? (reachable ? undefined : `Page returned HTTP ${httpStatus}.`),
      criteria,
      contentHash: markdown ? createHash("sha256").update(markdown).digest("hex") : undefined,
      inspectedBy: "Firecrawl · LLM extraction",
      inspectedAt,
    };
  } catch (err) {
    return {
      url,
      status: "error",
      summary: `Inspection failed: ${err instanceof Error ? err.message : "unknown error"}`,
      inspectedBy: "Firecrawl",
      inspectedAt,
    };
  }
}
