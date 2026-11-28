"use client";

import { AlertCircle, Plus, X } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export const inputCls =
  "w-full rounded-md bg-canvas/60 px-3 text-sm text-ink ring-1 ring-inset ring-line-2 transition-[box-shadow,background-color] placeholder:text-ink-4 hover:ring-line-3 focus:bg-canvas focus:shadow-none focus:outline-none focus:ring-accent/70 aria-[invalid=true]:ring-danger/60";

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  optional,
  children,
  className,
  counter,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  children: ReactNode;
  className?: string;
  counter?: ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-ink">
          {label}
          {optional && <span className="ml-1.5 font-normal text-ink-3">Optional</span>}
        </label>
        {counter && <span className="num text-[11px] text-ink-3">{counter}</span>}
      </div>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} className="mt-1.5 flex items-center gap-1.5 text-xs text-danger" role="alert">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs leading-[18px] text-ink-3">{hint}</p>
      )}
    </div>
  );
}

export function TextInput({ className, invalid, ...props }: ComponentProps<"input"> & { invalid?: boolean }) {
  return (
    <input
      aria-invalid={invalid || undefined}
      aria-describedby={invalid && props.id ? `${props.id}-error` : undefined}
      className={cn(inputCls, "h-10", className)}
      {...props}
    />
  );
}

export function TextArea({ className, invalid, ...props }: ComponentProps<"textarea"> & { invalid?: boolean }) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      aria-describedby={invalid && props.id ? `${props.id}-error` : undefined}
      className={cn(inputCls, "min-h-24 resize-y py-2.5 leading-6", className)}
      {...props}
    />
  );
}

/** Editable list of short strings (deliverables, criteria). */
export function ListEditor({
  id,
  items,
  onChange,
  placeholder,
  invalid,
  numbered = false,
  max = 12,
}: {
  id: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
  invalid?: boolean;
  numbered?: boolean;
  max?: number;
}) {
  const [draft, setDraft] = useState("");

  function add() {
    const v = draft.trim();
    if (!v || items.length >= max) return;
    onChange([...items, v]);
    setDraft("");
  }

  return (
    <div>
      {items.length > 0 && (
        <ul className="mb-2 space-y-1.5">
          {items.map((item, i) => (
            <li
              key={`${item}-${i}`}
              className="group flex items-start gap-2.5 rounded-md bg-tint/[0.025] px-3 py-2 ring-1 ring-inset ring-line"
            >
              <span className="num mt-px w-4 shrink-0 font-mono text-[11px] leading-5 text-ink-3">
                {numbered ? String(i + 1).padStart(2, "0") : "—"}
              </span>
              <span className="flex-1 text-[13px] leading-5 text-ink">{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, x) => x !== i))}
                className="grid size-6 shrink-0 place-items-center rounded text-ink-3 transition-colors hover:bg-tint/10 hover:text-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                aria-label={`Remove “${item}”`}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={items.length >= max ? `Maximum of ${max} items` : placeholder}
          disabled={items.length >= max}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-error` : undefined}
          className={cn(inputCls, "h-10 flex-1")}
        />
        <button
          type="button"
          onClick={add}
          disabled={!draft.trim()}
          className="inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium text-ink-2 ring-1 ring-inset ring-line-2 transition-colors hover:bg-tint/[0.05] hover:text-ink disabled:opacity-40"
        >
          <Plus className="size-3.5" aria-hidden /> Add
        </button>
      </div>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  id: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-[13px] font-medium text-ink">
          {label}
        </label>
        {description && <p className="mt-0.5 text-xs leading-[18px] text-ink-3">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-10 shrink-0 rounded-full transition-colors",
          checked ? "bg-accent" : "bg-tint/[0.12]",
        )}
      >
        <span
          className={cn(
            "absolute top-1 size-4 rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-5" : "translate-x-1",
          )}
        />
      </button>
    </div>
  );
}

/** Multi-select chip group. */
export function ChipGroup({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: string[];
  value: string[];
  onChange: (v: string[]) => void;
  ariaLabel: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o) : [...value, o])}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] ring-1 ring-inset transition-colors max-sm:h-9",
              on ? "bg-accent/12 text-accent-ink ring-accent/35" : "text-ink-2 ring-line-2 hover:bg-tint/[0.04] hover:text-ink",
            )}
          >
            <span
              className={cn(
                "grid size-3.5 place-items-center rounded-[3px] ring-1 ring-inset",
                on ? "bg-accent ring-accent" : "ring-line-3",
              )}
              aria-hidden
            >
              {on && (
                <svg viewBox="0 0 12 12" className="size-2.5 text-white" fill="none">
                  <path d="M2.5 6.2 4.8 8.5 9.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
            {o}
          </button>
        );
      })}
    </div>
  );
}
