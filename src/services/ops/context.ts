import "server-only";
import type { Actor } from "@/services/disputes/actions";

/**
 * Who is performing an operation and how to refresh cached reads afterwards.
 * Server actions pass the signed-in session and `updateTag`; the public API
 * passes the API key's owner and `revalidateTag(tag, { expire: 0 })`.
 */
export interface OpContext {
  actor: Actor;
  invalidate: (tag: string) => void;
}
