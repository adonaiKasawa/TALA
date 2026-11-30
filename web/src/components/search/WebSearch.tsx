"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { WebVideoGrid, type Item } from "../VideoGrid";
import { Icon } from "../Icon";

type Results = { videos: Item[]; creators: { username: string; displayName: string; avatarUrl?: string | null; verifiedAt?: string | null }[]; hashtags: string[] };
const queryLimit = 100;
export function WebSearch() {
  const [query, setQuery] = useState("");
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Results | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState("all");
  const send = useCallback(async (url: string) => {
    const response = await fetch(url, { cache: "no-store" });
    const value = await response.json();
    if (!response.ok) throw new Error(value.message || "Recherche indisponible.");
    return value;
  }, []);
  function update(value: string) {
    setQuery(value); setData(null); setError(""); setLoading(value.trim().length >= 2);
    const url = new URL(window.location.href);
    if (value.trim()) url.searchParams.set("q", value); else url.searchParams.delete("q");
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  useEffect(() => {
    const restore = () => {
      const value = new URL(window.location.href).searchParams.get("q")?.slice(0, queryLimit) || "";
      setQuery(value); setLoading(value.trim().length >= 2); setData(null); setReady(true);
    };
    const timer = setTimeout(restore, 0);
    window.addEventListener("popstate", restore);
    return () => { clearTimeout(timer); window.removeEventListener("popstate", restore); };
  }, []);
  useEffect(() => {
    if (query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/community/search?q=" + encodeURIComponent(query.trim()), { cache: "no-store", signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Recherche indisponible.");
        if (!controller.signal.aborted) { setData(result); setError(""); }
      } catch (failure) {
        if (!controller.signal.aborted) setError((failure as Error).message);
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, attempt]);
  const total = data ? data.videos.length + data.creators.length + data.hashtags.length : 0;
  const count = data && filter !== "all" ? data[filter as "videos" | "creators" | "hashtags"].length : total;
  return <section className="search-page">
    <header><span className="eyebrow">DÉCOUVRIR D’AUTRES REGARDS</span><h1>Une idée. Une rencontre.</h1><p>Retrouvez les vidéos, les créateurs et les conversations qui vous inspirent.</p></header>
    <form className="search-form" role="search" onSubmit={event => { event.preventDefault(); if (query.trim().length >= 2) { setLoading(true); setAttempt(value => value + 1); } }}>
      <label className="sr-only" htmlFor="tala-search">Créateurs, vidéos et hashtags</label>
      <Icon name="search" />
      <input id="tala-search" type="search" maxLength={queryLimit} value={query} disabled={!ready} onChange={event => update(event.target.value)} placeholder="Un créateur, une vidéo, un hashtag…" autoComplete="off" aria-describedby="search-help" />
      {query && <button type="button" aria-label="Effacer la recherche" onClick={() => update("")}><Icon name="close" size={20} /></button>}
    </form>
    <small id="search-help" className="search-help">Deux caractères suffisent pour commencer.</small>
    {query.trim().length >= 2 && <nav className="profile-tabs" aria-label="Types de résultats">{[["all", "Tout"], ["videos", "Vidéos"], ["creators", "Créateurs"], ["hashtags", "Hashtags"]].map(([value, label]) => <button key={value} aria-current={filter === value ? "page" : undefined} onClick={() => setFilter(value)}>{label}</button>)}</nav>}
    {loading && <div className="search-loading" role="status"><div className="feed-skeleton" aria-hidden="true"><span /><span /><span /></div>Recherche en cours…</div>}
    {error && <div role="alert" className="notice error"><p>{error}</p><button className="button secondary" onClick={() => { setLoading(true); setAttempt(value => value + 1); }}>Réessayer la recherche</button></div>}
    {!loading && !error && data && <>
      <p className="search-result-count" role="status">{count ? count + " résultat" + (count > 1 ? "s" : "") + " affiché" + (count > 1 ? "s" : "") : "Aucun résultat pour « " + query.trim() + " »"}</p>
      {(filter === "creators" || (filter === "all" && data.creators.length > 0)) && <section aria-label="Créateurs"><h2>Les créateurs</h2><div className="search-creators">{data.creators.map(creator => <Link key={creator.username} className="search-creator" href={"/profil/" + creator.username}>
        {creator.avatarUrl ? <Image src={creator.avatarUrl} width={48} height={48} alt="" unoptimized /> : <span className="search-avatar">{creator.displayName[0]?.toUpperCase()}</span>}
        <span><strong>{creator.displayName}</strong><small>@{creator.username}</small></span><Icon name="chevron" size={18} />
      </Link>)}</div>{!data.creators.length && <p className="muted">Aucun créateur trouvé.</p>}</section>}
      {(filter === "hashtags" || (filter === "all" && data.hashtags.length > 0)) && <section aria-label="Hashtags"><h2>Les sujets</h2><div className="search-tags">{data.hashtags.map(tag => <Link key={tag} href={"/?tag=" + encodeURIComponent(tag)}>#{tag}</Link>)}</div>{!data.hashtags.length && <p className="muted">Aucun hashtag trouvé.</p>}</section>}
      {(filter === "videos" || (filter === "all" && data.videos.length > 0)) && <section aria-label="Vidéos"><h2>Les vidéos</h2><WebVideoGrid key={query} items={data.videos} send={send} />{!data.videos.length && <p className="muted">Aucune vidéo trouvée.</p>}</section>}
      {filter === "all" && !total && <div className="search-idle"><Icon name="search" size={32} /><h2>Essayez un autre regard.</h2><p>Un nom, un titre ou un hashtag peut vous ouvrir une nouvelle piste.</p></div>}
    </>}
    {!query.trim() && <div className="search-idle"><Icon name="search" size={32} /><h2>Tout commence par une curiosité.</h2><p>Explorez les créations et les voix de la communauté TALA.</p><Link className="button secondary" href="/">Parcourir les vidéos</Link></div>}
  </section>;
}
