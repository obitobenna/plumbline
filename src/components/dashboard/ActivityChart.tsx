"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Tabs";
import { ProvenanceBadge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { formatDate, formatUsdc, formatWeekday } from "@/lib/format";
import type { ActivityPoint } from "@/types/domain";

const SERIES = [
  { key: "funded", label: "Funded into escrow", color: "var(--color-series-1)" },
  { key: "settled", label: "Released or refunded", color: "var(--color-series-2)" },
] as const;

type SeriesKey = (typeof SERIES)[number]["key"];

const H = 232;
const PAD = { top: 16, right: 12, bottom: 28, left: 40 };

function niceMax(v: number) {
  const step = v <= 40 ? 10 : v <= 100 ? 20 : 50;
  return Math.ceil(v / step) * step;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

export function ActivityChart({ data }: { data: ActivityPoint[] }) {
  const [range, setRange] = useState<"7" | "14">("14");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [hover, setHover] = useState<number | null>(null);
  const { ref, width } = useWidth<HTMLDivElement>();

  const points = useMemo(() => data.slice(-Number(range)), [data, range]);
  const totals = useMemo(
    () => ({
      funded: points.reduce((t, p) => t + p.funded, 0),
      settled: points.reduce((t, p) => t + p.settled, 0),
      agreements: points.reduce((t, p) => t + p.agreements, 0),
    }),
    [points],
  );

  const innerW = width - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(...points.map((p) => Math.max(p.funded, p.settled))));
  const x = (i: number) => PAD.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, max / 4, max / 2, (3 * max) / 4, max];

  const path = (key: SeriesKey) => points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(" ");
  const area = `${path("funded")} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const labelEvery = width < 520 ? Math.ceil(points.length / 5) : points.length > 7 ? 2 : 1;

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = ((e.clientX - rect.left) / rect.width) * innerW;
    const i = Math.round((rel / innerW) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  }

  const hp = hover !== null ? points[hover] : null;
  const tooltipLeft = hover !== null ? Math.min(Math.max(x(hover), 90), width - 90) : 0;

  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Escrow activity"
        description={`${totals.agreements} new agreements in the last ${range} days`}
        action={
          <div className="flex items-center gap-2">
            <Segmented
              ariaLabel="View"
              value={view}
              onChange={setView}
              items={[
                { value: "chart", label: "Chart" },
                { value: "table", label: "Table" },
              ]}
              className="hidden sm:inline-flex"
            />
            <Segmented
              ariaLabel="Date range"
              value={range}
              onChange={(v) => {
                setRange(v);
                setHover(null);
              }}
              items={[
                { value: "7", label: "7D" },
                { value: "14", label: "14D" },
              ]}
            />
          </div>
        }
      />

      {/* Legend with totals — identity is never colour alone */}
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3 px-5 pb-2">
        {SERIES.map((s) => (
          <div key={s.key}>
            <div className="flex items-center gap-2 text-xs text-ink-2">
              <span className="h-[3px] w-3.5 rounded-full" style={{ background: s.color }} aria-hidden />
              {s.label}
            </div>
            <p className="num mt-1 text-lg font-semibold tracking-tight text-ink">
              {formatUsdc(totals[s.key])}
              <span className="ml-1 text-xs font-normal text-ink-3">USDC</span>
            </p>
          </div>
        ))}
        <ProvenanceBadge provenance="demo" className="ml-auto" />
      </div>

      <div ref={ref} className={cn("relative px-2 pb-3", view === "table" && "hidden")}>
        <svg width={width} height={H} className="block max-w-full" role="img" aria-label={`Escrow activity, last ${range} days. Funded ${formatUsdc(totals.funded)} USDC, released or refunded ${formatUsdc(totals.settled)} USDC.`}>
          <defs>
            <linearGradient id="funded-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: "var(--series-1)", stopOpacity: 0.16 }} />
              <stop offset="100%" style={{ stopColor: "var(--series-1)", stopOpacity: 0 }} />
            </linearGradient>
          </defs>

          {/* Recessive grid */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t === 0 ? undefined : "2 4"} />
              <text x={PAD.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="num fill-ink-3 text-[10.5px]">
                {t}
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            (points.length - 1 - i) % labelEvery === 0 ? (
              <text key={p.date} x={x(i)} y={H - 8} textAnchor={i === points.length - 1 ? "end" : i === 0 ? "start" : "middle"} className={cn("num text-[10.5px]", hover === i ? "fill-ink" : "fill-ink-3")}>
                {formatDate(p.date)}
              </text>
            ) : null,
          )}

          <motion.path key={`area-${range}`} d={area} fill="url(#funded-fill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
          {SERIES.map((s) => (
            <motion.path
              key={`${s.key}-${range}`}
              d={path(s.key)}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: [0.2, 0, 0, 1] }}
            />
          ))}

          {hover !== null && hp && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={y(0)} stroke="var(--line-3)" />
              {SERIES.map((s) => (
                <circle key={s.key} cx={x(hover)} cy={y(hp[s.key])} r={4.5} fill={s.color} stroke="var(--color-base)" strokeWidth={2} />
              ))}
            </g>
          )}

          <rect
            x={PAD.left}
            y={PAD.top}
            width={innerW}
            height={innerH}
            fill="transparent"
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>

        {hp && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-[168px] -translate-x-1/2 rounded-md bg-overlay px-3 py-2.5 shadow-pop"
            style={{ left: tooltipLeft + 8 }}
            role="status"
          >
            <p className="num text-[11px] text-ink-3">
              {formatWeekday(hp.date)} {formatDate(hp.date, true)}
            </p>
            <dl className="mt-1.5 space-y-1">
              {SERIES.map((s) => (
                <div key={s.key} className="flex items-center justify-between gap-3 text-xs">
                  <dt className="flex items-center gap-1.5 text-ink-2">
                    <span className="size-2 rounded-full" style={{ background: s.color }} aria-hidden />
                    {s.key === "funded" ? "Funded" : "Released"}
                  </dt>
                  <dd className="num font-medium text-ink">{formatUsdc(hp[s.key])}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 border-t border-line pt-1 text-xs">
                <dt className="text-ink-3">New agreements</dt>
                <dd className="num text-ink-2">{hp.agreements}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>

      {view === "table" && (
        <div className="max-h-[256px] overflow-y-auto px-5 pb-4">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-base text-left text-xs text-ink-3">
              <tr>
                <th className="py-2 font-medium">Date</th>
                <th className="py-2 text-right font-medium">Funded</th>
                <th className="py-2 text-right font-medium">Released</th>
                <th className="py-2 text-right font-medium">Agreements</th>
              </tr>
            </thead>
            <tbody className="num">
              {[...points].reverse().map((p) => (
                <tr key={p.date} className="border-t border-line">
                  <td className="py-2 text-ink-2">{formatDate(p.date, true)}</td>
                  <td className="py-2 text-right text-ink">{formatUsdc(p.funded)}</td>
                  <td className="py-2 text-right text-ink">{formatUsdc(p.settled)}</td>
                  <td className="py-2 text-right text-ink-2">{p.agreements}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
