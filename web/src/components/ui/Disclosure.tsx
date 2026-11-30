"use client";
import { useState, type ReactNode } from "react";
import { useDismissible } from "./useDismissible";

export function Disclosure({ label, children, className, trigger }: { label: string; children: ReactNode; className?: string; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useDismissible<HTMLDetailsElement>(open, () => setOpen(false));
  return <details ref={root} className={className} open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary aria-label={label}>{trigger}</summary>{children}
  </details>;
}
