import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AgreementDetail } from "@/components/agreements/AgreementDetail";
import { PageTransition } from "@/components/ui/PageTransition";
import { PageSkeleton } from "@/components/ui/States";
import { getAgreement, listAgreementIds } from "@/services/agreements";
import { getDispute } from "@/services/disputes";
import { canAccessAgreement } from "@/lib/scope";
import { getViewer } from "@/lib/viewer";

export async function generateStaticParams() {
  return (await listAgreementIds()).map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/agreements/[id]">): Promise<Metadata> {
  const { id } = await params;
  const agreement = await getAgreement(id);
  return { title: agreement ? `${agreement.title} · ${agreement.id}` : id };
}

async function AgreementContent({ params }: { params: PageProps<"/agreements/[id]">["params"] }) {
  const { id } = await params;
  const [agreement, viewer] = await Promise.all([getAgreement(id), getViewer()]);
  if (agreement && !canAccessAgreement(agreement, viewer)) notFound();

  // Local drafts live only in the browser; anything else unknown is a 404.
  if (!agreement && !id.startsWith("DRAFT-")) notFound();

  const dispute = agreement?.disputeId ? await getDispute(agreement.disputeId) : undefined;

  return (
    <PageTransition>
      <AgreementDetail
        id={id}
        agreement={agreement}
        dispute={dispute ? { id: dispute.id, stage: dispute.stage } : undefined}
      />
    </PageTransition>
  );
}

/** URL-dependent content streams behind a skeleton so navigation stays instant. */
export default function AgreementPage({ params }: PageProps<"/agreements/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AgreementContent params={params} />
    </Suspense>
  );
}
