"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  align?: "left" | "right";
  /** Hide on medium screens to keep the table readable before xl. */
  hideBelowXl?: boolean;
}

/**
 * Responsive data table.
 * ≥ md: semantic <table> with full-row navigation.
 * < md: stacked cards rendered by `mobileCard`.
 */
export function DataTable<T>({
  rows,
  columns,
  getKey,
  getHref,
  mobileCard,
  empty,
  caption,
  className,
}: {
  rows: T[];
  columns: Column<T>[];
  getKey: (row: T) => string;
  getHref: (row: T) => string;
  mobileCard: (row: T) => ReactNode;
  empty?: ReactNode;
  caption: string;
  className?: string;
}) {
  const router = useRouter();

  if (rows.length === 0 && empty) return <>{empty}</>;

  return (
    <div className={className}>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-[13px]">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-y border-line bg-tint/[0.015]">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    "h-9 whitespace-nowrap px-4 text-xs font-medium text-ink-3 first:pl-5",
                    c.align === "right" ? "text-right" : "text-left",
                    c.hideBelowXl && "hidden xl:table-cell",
                    c.className,
                  )}
                >
                  {c.header}
                </th>
              ))}
              <th scope="col" className="w-10 pr-4">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const href = getHref(row);
              return (
                <tr
                  key={getKey(row)}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("a,button")) return;
                    router.push(href);
                  }}
                  className="group cursor-pointer border-b border-line transition-colors last:border-b-0 hover:bg-tint/[0.025]"
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        "h-[58px] px-4 align-middle first:pl-5",
                        c.align === "right" && "text-right",
                        c.hideBelowXl && "hidden xl:table-cell",
                        c.className,
                      )}
                    >
                      {c.cell(row)}
                    </td>
                  ))}
                  <td className="pr-4 text-right">
                    <Link
                      href={href}
                      aria-label="Open details"
                      className="inline-grid size-7 place-items-center rounded-md text-ink-4 transition-colors group-hover:bg-tint/[0.05] group-hover:text-ink-2"
                    >
                      <ChevronRight className="size-4" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-line border-t border-line md:hidden">
        {rows.map((row) => (
          <li key={getKey(row)}>
            <Link href={getHref(row)} className="block px-4 py-3.5 transition-colors active:bg-tint/[0.04]">
              {mobileCard(row)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
