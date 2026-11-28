import type { Metadata } from "next";
import { SettingsView } from "@/components/settings/SettingsView";
import { elevenLabsEnabled } from "@/lib/elevenlabs";
import { firecrawlEnabled } from "@/lib/firecrawl";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageTransition } from "@/components/ui/PageTransition";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PageTransition className="space-y-6">
      <PageHeader title="Settings" description="Workspace preferences, wallet, network and integration status." />
      <SettingsView services={{ firecrawl: firecrawlEnabled(), elevenlabs: elevenLabsEnabled() }} />
    </PageTransition>
  );
}
