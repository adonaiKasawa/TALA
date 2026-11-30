"use client";
import { useSyncExternalStore } from "react";
let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();
function subscribe(changed: () => void) {
  if (!listeners.size) {
    now = Date.now();
    timer = setInterval(() => { now = Date.now(); listeners.forEach(listener => listener()); }, 60000);
  }
  listeners.add(changed);
  return () => { listeners.delete(changed); if (!listeners.size) clearInterval(timer); };
}
const snapshot = () => now;
const serverSnapshot = () => 0;
export function RelativeTime({ value }: { value: string }) {
  const currentTime = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const seconds = Math.max(0, Math.floor((currentTime - date.getTime()) / 1000));
  const format = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });
  const absolute = date.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: date.getFullYear() !== new Date(currentTime).getFullYear() ? "numeric" : undefined });
  const label = !currentTime ? absolute : seconds < 60 ? "À l’instant" : seconds < 3600 ? format.format(-Math.floor(seconds / 60), "minute") : seconds < 86400 ? format.format(-Math.floor(seconds / 3600), "hour") : seconds < 604800 ? format.format(-Math.floor(seconds / 86400), "day") : absolute;
  return <time dateTime={value} title={date.toLocaleString("fr-FR")}>{label}</time>;
}
