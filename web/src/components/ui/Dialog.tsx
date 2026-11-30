"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "../Icon";
export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    element?.showModal();
    return () => { element?.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={dialog} className="product-dialog" aria-label={title} onCancel={event => { event.preventDefault(); close(); }} onClick={event => {
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  }}><header><h2>{title}</h2><button type="button" autoFocus aria-label="Fermer" onClick={close}><Icon name="close" size={20} /></button></header><div className="product-dialog-body">{children}</div></dialog>;
}
