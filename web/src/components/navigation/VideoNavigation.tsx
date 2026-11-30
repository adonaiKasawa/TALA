"use client";
import { useEffect, type ComponentProps } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { FeedPage } from "../feed/api";

type VideoContext = { videoId: string; source: string; scroll: number; feedScroll: number; position: number; gridCount: number };
const key = "tala:video-context";
const pendingKey = "tala:video-return";
const feedSnapshots = new Map<string, { at: number; page: FeedPage }>();
export function rememberFeed(scope: string, page: FeedPage) {
  feedSnapshots.delete(scope);
  feedSnapshots.set(scope, { at: Date.now(), page });
  if (feedSnapshots.size > 3) feedSnapshots.delete(feedSnapshots.keys().next().value!);
}
export function returningFeed(scope: string): FeedPage | null {
  try {
    const context = matchingVideoContext();
    const saved = feedSnapshots.get(scope);
    return sessionStorage.getItem(pendingKey) === "true" && context && saved && Date.now() - saved.at < 300000 && saved.page.items.some(item => item.id === context.videoId) ? saved.page : null;
  } catch { return null; }
}
export function readVideoContext(): VideoContext | null {
  if (typeof window === "undefined") return null;
  try {
    const context = JSON.parse(sessionStorage.getItem(key) || "null");
    if (!context || typeof context.source !== "string" || !/^\/(?:\?|$|profil\/|recherche(?:\?|$)|compte(?:\?|$))/.test(context.source) || typeof context.videoId !== "string") return null;
    return context;
  } catch { return null; }
}
export function matchingVideoContext() {
  const context = readVideoContext();
  return context && context.source === location.pathname + location.search ? context : null;
}
export function VideoLink({ id, children, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { id: string }) {
  return <Link {...props} href={"/regarder/" + id} data-video-link={id} onClick={event => {
    props.onClick?.(event);
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const feed = document.querySelector<HTMLElement>(".feed-scroll");
    const video = document.querySelector<HTMLVideoElement>(".feed-card:not([inert]) video");
    try {
      sessionStorage.setItem(key, JSON.stringify({ videoId: id, source: location.pathname + location.search, scroll: window.scrollY, feedScroll: feed?.scrollTop || 0, position: video?.currentTime || 0, gridCount: document.querySelectorAll(".profile-video-tile").length } satisfies VideoContext));
    } catch {}
  }}>{children}</Link>;
}
export function VideoBackLink({ id }: { id: string }) {
  const router = useRouter();
  return <Link href="/" onClick={event => {
    const context = readVideoContext();
    if (!context || context.videoId !== id) return;
    event.preventDefault();
    try { sessionStorage.setItem(pendingKey, "true"); } catch {}
    router.back();
  }}>Retour au fil</Link>;
}
export function RestoreVideoContext() {
  const pathname = usePathname();
  useEffect(() => {
    function rememberPopState() {
      if (!matchingVideoContext()) return;
      try { sessionStorage.setItem(pendingKey, "true"); } catch {}
    }
    window.addEventListener("popstate", rememberPopState);
    return () => window.removeEventListener("popstate", rememberPopState);
  }, []);
  useEffect(() => {
    const context = matchingVideoContext();
    if (!context) return;
    try { if (sessionStorage.getItem(pendingKey) !== "true") return; } catch { return; }
    let restored = false;
    const restore = () => {
      if (restored) return;
      const target = Array.from(document.querySelectorAll<HTMLElement>("[data-video-link], [data-video-id]")).find(element => (element.dataset.videoLink || element.dataset.videoId) === context.videoId);
      if (!target) return;
      const feed = document.querySelector<HTMLElement>(".feed-scroll");
      if (feed) feed.scrollTop = Math.max(0, Number(context.feedScroll) || 0);
      if (target.closest("[inert]")) return;
      restored = true;
      window.scrollTo({ top: Math.max(0, Number(context.scroll) || 0), behavior: "instant" });
      (target.matches("a") ? target : target.querySelector<HTMLElement>("a"))?.focus({ preventScroll: true });
      try { sessionStorage.removeItem(pendingKey); } catch {}
      observer.disconnect();
    };
    const observer = new MutationObserver(restore);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["inert"] });
    const frame = requestAnimationFrame(restore);
    const timer = setTimeout(() => observer.disconnect(), 10000);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [pathname]);
  return null;
}
