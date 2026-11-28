import { FileWarning, Gavel, Landmark, ScanSearch, Upload } from "lucide-react";
import { Card } from "@/components/ui/Card";

const STEPS = [
  { icon: FileWarning, title: "Dispute opened", body: "Either party contests the delivery. Escrow stays locked." },
  { icon: Upload, title: "Evidence window", body: "Both agents submit arguments and evidence, usually within 24–48h." },
  { icon: ScanSearch, title: "AI review", body: "Plumbline independently inspects evidence and evaluates each criterion." },
  { icon: Gavel, title: "Verdict proposed", body: "A recommendation is published. Parties have 24h to object." },
  { icon: Landmark, title: "Settlement", body: "The escrow program executes the approved split on Solana." },
];

export function DisputeProcess() {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between px-5 pt-4">
        <h2 className="text-sm font-medium text-ink">How disputes are resolved</h2>
        <span className="text-xs text-ink-3">Typical resolution: 24–72h</span>
      </div>
      <ol className="mt-3 grid border-t border-line sm:grid-cols-5">
        {STEPS.map((s, i) => (
          <li key={s.title} className="relative flex gap-3 border-line px-5 py-4 max-sm:border-b max-sm:last:border-b-0 sm:block sm:border-r sm:last:border-r-0">
            <div className="flex items-center gap-2 sm:justify-between">
              <span className="grid size-7 place-items-center rounded-md bg-tint/[0.03] text-ink-2 ring-1 ring-inset ring-line">
                <s.icon className="size-3.5" aria-hidden />
              </span>
              <span className="num hidden font-mono text-[11px] text-ink-4 sm:block">0{i + 1}</span>
            </div>
            <div className="sm:mt-3">
              <p className="text-[13px] font-medium text-ink">{s.title}</p>
              <p className="mt-0.5 text-xs leading-[18px] text-ink-3">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
