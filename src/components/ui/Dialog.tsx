"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { useMounted } from "@/lib/hooks";
import { Button, type ButtonVariant } from "./Button";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** "sheet" slides from the right on desktop; bottom sheet on mobile. */
  variant?: "dialog" | "sheet";
  icon?: ReactNode;
  className?: string;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  variant = "dialog",
  icon,
  className,
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const mounted = useMounted();
  const titleId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Close when the hosting route is hidden by <Activity>.
  useLayoutEffect(() => () => onCloseRef.current(), []);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    const raf = requestAnimationFrame(() => {
      const first = panelRef.current?.querySelector<HTMLElement>("[data-autofocus]") ??
        panelRef.current?.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus();
    });

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      }
      if (e.key === "Tab" && panelRef.current) {
        const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!mounted) return null;

  const widths = { sm: "sm:max-w-md", md: "sm:max-w-lg", lg: "sm:max-w-2xl" };
  const isSheet = variant === "sheet";

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]">
          <motion.div
            className="absolute inset-0 bg-scrim backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            aria-hidden
          />
          <div
            className={cn(
              "pointer-events-none absolute inset-0 flex",
              isSheet ? "items-end justify-end sm:items-stretch" : "items-end justify-center sm:items-center sm:p-6",
            )}
          >
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              className={cn(
                "pointer-events-auto relative flex max-h-[92dvh] w-full flex-col bg-raised shadow-pop",
                isSheet
                  ? "rounded-t-xl sm:h-full sm:max-h-none sm:max-w-[480px] sm:rounded-none sm:border-l sm:border-line-2"
                  : cn("rounded-t-xl sm:rounded-xl", widths[size]),
                className,
              )}
              initial={isSheet ? { x: 24, opacity: 0 } : { y: 12, opacity: 0, scale: 0.985 }}
              animate={isSheet ? { x: 0, opacity: 1 } : { y: 0, opacity: 1, scale: 1 }}
              exit={isSheet ? { x: 24, opacity: 0 } : { y: 8, opacity: 0, scale: 0.985 }}
              transition={{ type: "spring", stiffness: 420, damping: 36, mass: 0.8 }}
            >
              <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-tint/15 sm:hidden" aria-hidden />
              <header className="flex items-start gap-3 border-b border-line px-5 py-4">
                {icon && (
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-tint/[0.04] text-ink-2 ring-1 ring-inset ring-line-2 [&_svg]:size-4">
                    {icon}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <h2 id={titleId} className="text-[15px] font-medium text-ink">
                    {title}
                  </h2>
                  {description && <p className="mt-1 text-[13px] leading-5 text-ink-2">{description}</p>}
                </div>
                <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close dialog" className="-mr-1.5 -mt-1">
                  <X />
                </Button>
              </header>
              {children && <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>}
              {footer && (
                <footer className="flex flex-col-reverse gap-2 border-t border-line px-5 py-3.5 sm:flex-row sm:justify-end">
                  {footer}
                </footer>
              )}
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Confirmation dialog for consequential actions. */
export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  confirmVariant = "primary",
  children,
  icon,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  children?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      icon={icon}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} data-autofocus>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}
