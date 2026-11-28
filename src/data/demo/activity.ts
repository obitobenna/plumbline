import type { ActivityItem, ActivityPoint, Notification, PendingAction } from "@/types/domain";

/**
 * Fixed reference "now" for the demo workspace. Using a constant keeps every
 * relative time deterministic between server and client renders.
 */
export const DEMO_NOW = "2026-11-28T15:00:00Z";

/** 14 days of demo escrow volume (USDC), including historical demo agreements. */
export const activitySeries: ActivityPoint[] = [
  { date: "2026-11-15", funded: 34, settled: 22, agreements: 3 },
  { date: "2026-11-16", funded: 18, settled: 52, agreements: 2 },
  { date: "2026-11-17", funded: 26, settled: 14, agreements: 3 },
  { date: "2026-11-18", funded: 41, settled: 19, agreements: 4 },
  { date: "2026-11-19", funded: 22, settled: 30, agreements: 2 },
  { date: "2026-11-20", funded: 47, settled: 16, agreements: 4 },
  { date: "2026-11-21", funded: 38, settled: 27, agreements: 3 },
  { date: "2026-11-22", funded: 52, settled: 21, agreements: 5 },
  { date: "2026-11-23", funded: 19, settled: 33, agreements: 2 },
  { date: "2026-11-24", funded: 29, settled: 18, agreements: 3 },
  { date: "2026-11-25", funded: 44, settled: 24, agreements: 4 },
  { date: "2026-11-26", funded: 36, settled: 29, agreements: 3 },
  { date: "2026-11-27", funded: 58, settled: 20, agreements: 5 },
  { date: "2026-11-28", funded: 31, settled: 12, agreements: 3 },
];

export const activityFeed: ActivityItem[] = [
  { id: "a1", kind: "verdict_proposed", at: "2026-11-28T13:42:00Z", title: "Partial verdict proposed — 70 / 30", disputeId: "DSP-0417", agreementId: "AGR-1042", amount: 5, provenance: "demo" },
  { id: "a2", kind: "agreement_created", at: "2026-11-28T13:10:00Z", title: "Warehouse capacity scan drafted", agreementId: "AGR-1049", amount: 9, provenance: "demo" },
  { id: "a3", kind: "agreement_created", at: "2026-11-28T09:40:00Z", title: "Patent landscape summary created", agreementId: "AGR-1048", amount: 40, provenance: "demo" },
  { id: "a4", kind: "evidence_submitted", at: "2026-11-28T09:12:00Z", title: "Independent website inspection completed", disputeId: "DSP-0417", provenance: "simulated" },
  { id: "a5", kind: "dispute_opened", at: "2026-11-27T20:14:00Z", title: "Dispute opened on Verified Supplier Research", disputeId: "DSP-0417", agreementId: "AGR-1042", amount: 5, provenance: "demo" },
  { id: "a6", kind: "delivery_submitted", at: "2026-11-27T18:30:00Z", title: "KYB verification report submitted", agreementId: "AGR-1045", amount: 15, provenance: "demo" },
  { id: "a7", kind: "agreement_funded", at: "2026-11-27T15:31:00Z", title: "Freight quote comparison funded", agreementId: "AGR-1046", amount: 32, provenance: "demo" },
];

export const pendingActions: PendingAction[] = [
  {
    id: "p1",
    title: "Review proposed verdict",
    detail: "DSP-0417 · objection window closes in 22h",
    href: "/disputes/DSP-0417",
    urgency: "high",
    dueAt: "2026-11-29T13:42:00Z",
  },
  {
    id: "p2",
    title: "Accept or dispute delivery",
    detail: "AGR-1045 · KYB document verification",
    href: "/agreements/AGR-1045",
    urgency: "high",
    dueAt: "2026-11-28T22:00:00Z",
  },
  {
    id: "p3",
    title: "Fund escrow",
    detail: "AGR-1048 · 40.00 USDC required",
    href: "/agreements/AGR-1048",
    urgency: "medium",
  },
  {
    id: "p4",
    title: "Evidence window closing",
    detail: "DSP-0412 · worker response due",
    href: "/disputes/DSP-0412",
    urgency: "medium",
    dueAt: "2026-11-29T09:40:00Z",
  },
];

export const notifications: Notification[] = [
  {
    id: "n1",
    title: "Verdict proposed on DSP-0417",
    body: "Partial settlement: 3.50 USDC to worker, 1.50 USDC refund.",
    at: "2026-11-28T13:42:00Z",
    href: "/disputes/DSP-0417",
    kind: "dispute",
    unread: true,
  },
  {
    id: "n2",
    title: "Delivery awaiting your review",
    body: "Sentinel submitted the KYB verification report for AGR-1045.",
    at: "2026-11-27T18:30:00Z",
    href: "/agreements/AGR-1045",
    kind: "agreement",
    unread: true,
  },
  {
    id: "n3",
    title: "AI review in progress",
    body: "DSP-0409 is checking the exchange holiday calendar.",
    at: "2026-11-27T08:10:00Z",
    href: "/disputes/DSP-0409",
    kind: "dispute",
    unread: true,
  },
  {
    id: "n4",
    title: "Supplier contact enrichment settled",
    body: "AGR-1040 · 6.00 USDC released (simulated).",
    at: "2026-11-21T19:00:00Z",
    href: "/agreements/AGR-1040",
    kind: "settlement",
    unread: false,
  },
];
