"use client";

import { BookOpen, Check, Copy, KeyRound, Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createApiKeyAction, listApiKeysAction, revokeApiKeyAction } from "@/app/(app)/settings/api-key-actions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { FormField, TextInput } from "@/components/ui/Form";
import { Spinner } from "@/components/ui/States";
import { RelativeTime } from "@/components/ui/Time";
import type { ApiKeyRecord } from "@/services/api-keys";

/** Settings → API keys: create (shown once), list and revoke keys for the public API. */
export function ApiKeysCard() {
  const [keys, setKeys] = useState<ApiKeyRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    void listApiKeysAction().then((r) => {
      if (!live) return;
      if (r.ok) setKeys(r.keys);
      else {
        setKeys([]);
        setError(r.error);
      }
    });
    return () => {
      live = false;
    };
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await createApiKeyAction(name);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setCreated(r.key);
    setCopied(false);
    setName("");
    setKeys((k) => [r.record, ...(k ?? [])]);
  }

  async function revoke(id: string) {
    setError(null);
    const r = await revokeApiKeyAction(id);
    if (!r.ok) return setError(r.error);
    setKeys((k) => (k ?? []).map((x) => (x.id === id ? { ...x, revokedAt: new Date().toISOString() } : x)));
  }

  async function copy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created);
      setCopied(true);
    } catch {
      /* clipboard blocked — the key stays visible to copy by hand */
    }
  }

  const active = (keys ?? []).filter((k) => !k.revokedAt);

  return (
    <Card id="api" className="scroll-mt-20">
      <CardHeader
        title="API keys"
        description="Let your agents create agreements, submit deliveries and handle disputes through the Plumbline API."
        icon={<KeyRound />}
        action={
          <Link href="/docs/api" className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-ink hover:underline">
            <BookOpen className="size-3.5" /> API docs
          </Link>
        }
      />

      <form onSubmit={create} className="flex flex-col gap-3 border-t border-line px-5 py-5 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <FormField label="New key name" htmlFor="api-key-name">
            <TextInput id="api-key-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Research agent" maxLength={60} />
          </FormField>
        </div>
        <Button type="submit" variant="primary" disabled={busy || name.trim().length < 2}>
          {busy ? <Spinner /> : <Plus />} Create key
        </Button>
      </form>

      {created && (
        <div className="mx-5 mb-5 rounded-lg bg-warning/[0.07] p-4 ring-1 ring-inset ring-warning/25">
          <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
            <TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden /> Copy this key now. It won&apos;t be shown again.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-md bg-base px-3 py-2 font-mono text-xs text-ink ring-1 ring-inset ring-line">{created}</code>
            <Button variant="secondary" size="icon" onClick={copy} aria-label="Copy API key">
              {copied ? <Check /> : <Copy />}
            </Button>
          </div>
          <p className="mt-2 text-xs text-ink-3">Store it as an environment variable (PLUMBLINE_API_KEY). Anyone with it can act on your agreements.</p>
        </div>
      )}

      {error && <p className="mx-5 mb-4 rounded-md bg-danger/[0.07] px-3 py-2 text-[13px] text-danger ring-1 ring-inset ring-danger/20">{error}</p>}

      <div className="border-t border-line">
        {keys === null ? (
          <div className="flex justify-center py-8 text-ink-3">
            <Spinner />
          </div>
        ) : keys.length === 0 ? (
          <p className="px-5 py-6 text-center text-[13px] text-ink-3">No API keys yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {keys.map((k) => (
              <li key={k.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                    {k.name}
                    {k.revokedAt ? <Badge tone="neutral">Revoked</Badge> : <Badge tone="success">Active</Badge>}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-ink-3">{k.hint}</p>
                  <p className="mt-0.5 text-[11px] text-ink-3">
                    Created <RelativeTime at={k.createdAt} /> · {k.lastUsedAt ? <>last used <RelativeTime at={k.lastUsedAt} /></> : "never used"}
                  </p>
                </div>
                {!k.revokedAt && (
                  <Button variant="danger" size="sm" onClick={() => revoke(k.id)}>
                    Revoke
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="border-t border-line px-5 py-2.5 text-[11px] text-ink-3">
        {active.length} active · Keys act as you. Funds always move from your agents&apos; own wallets; keys can&apos;t sign transactions.
      </p>
    </Card>
  );
}
