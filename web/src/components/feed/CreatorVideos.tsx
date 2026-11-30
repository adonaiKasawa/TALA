"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { WebVideoGrid } from "../VideoGrid";
import { community, type FeedItem } from "./api";

type Video = Pick<FeedItem, "id" | "title" | "duration">;
type Page = { items: Video[]; nextCursor?: string | null };
export function CreatorVideos({ username }: { username: string }) {
  const [tab, setTab] = useState("short");
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  const pending = useRef(false);
  const send = useCallback(async (url: string) => {
    const response = await fetch(url, { cache: "no-store" });
    const value = await response.json();
    if (!response.ok) throw new Error(value.message || "Miniature indisponible.");
    return value;
  }, []);
  const load = useCallback(async (cursor?: string) => {
    const version = ++request.current;
    pending.current = true;
    setBusy(true);
    try {
      const result = await community<Page>(tab === "pinned" || tab === "reposts"
        ? `/profiles/${encodeURIComponent(username)}/${tab}`
        : `/feed?creator=${encodeURIComponent(username)}&kind=${tab}${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`);
      if (request.current !== version) return;
      setPage(old => cursor && old ? { ...result, items: [...old.items, ...result.items.filter(item => !old.items.some(existing => existing.id === item.id))] } : result);
      setError("");
    } catch (failure) {
      if (request.current === version) setError((failure as Error).message);
    } finally {
      if (request.current === version) { pending.current = false; setBusy(false); }
    }
  }, [tab, username]);
  useEffect(() => {
    const restore = () => {
      const value = new URL(window.location.href).searchParams.get("publications");
      if (value && ["short", "long", "pinned", "reposts"].includes(value)) { setPage(null); setTab(value); }
    };
    const timer = setTimeout(restore, 0);
    window.addEventListener("popstate", restore);
    return () => { clearTimeout(timer); window.removeEventListener("popstate", restore); };
  }, []);
  useEffect(() => {
    const generation = request;
    const timer = setTimeout(() => void load(), 0);
    return () => { clearTimeout(timer); generation.current++; };
  }, [load]);
  return <section className="creator-videos" aria-label="Publications du créateur">
    <nav className="profile-tabs" aria-label="Publications">
      {[["short", "Shorts"], ["long", "Vidéos longues"], ["pinned", "Épinglées"], ["reposts", "Republications"]].map(([value, label]) => <button key={value} aria-current={tab === value ? "page" : undefined} onClick={() => { if (tab === value) return; request.current++; setPage(null); setError(""); setTab(value); const url = new URL(window.location.href); url.searchParams.set("publications", value); window.history.replaceState(null, "", url.pathname + url.search); }}>{label}</button>)}
    </nav>
    {error && <p role="alert" className="notice error">{error} <button className="quiet" onClick={() => void load()}>Réessayer</button></p>}
    {busy && !page && <p role="status">Chargement des publications…</p>}
    {page && <WebVideoGrid items={page.items} send={send} />}
    {page && !page.items.length && <p className="empty">Aucune publication publique dans cet onglet.</p>}
    {page?.nextCursor && <button className="button secondary" disabled={busy} onClick={() => { if (!pending.current) void load(page.nextCursor!); }}>{busy ? "Chargement…" : "Charger les publications suivantes"}</button>}
  </section>;
}
