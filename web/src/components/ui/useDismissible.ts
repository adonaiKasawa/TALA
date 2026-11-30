"use client";
import { useEffect, useRef } from "react";

/** Keeps native details and custom popovers consistent without changing tab order. */
export function useDismissible<T extends HTMLElement>(open: boolean, close: () => void) {
  const root = useRef<T>(null);
  const latest = useRef(close);
  useEffect(() => { latest.current = close; }, [close]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      const panel = root.current?.querySelector("[data-disclosure-panel]");
      const trigger = root.current?.querySelector("[data-disclosure-trigger]");
      if (panel ? !panel.contains(target) && !trigger?.contains(target) : !root.current?.contains(target)) latest.current();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      const trigger = root.current?.querySelector<HTMLElement>("[data-disclosure-trigger], summary");
      latest.current();
      trigger?.focus();
    };
    document.addEventListener("pointerdown", outside);
    const element = root.current;
    element?.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      element?.removeEventListener("keydown", escape);
    };
  }, [open]);
  return root;
}
