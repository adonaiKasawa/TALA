"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Dialog } from "../ui/Dialog";
import { community, type FeedPage } from "./api";
type Connections = { items: { username: string; displayName: string }[]; total: number };
type Summary = { following: boolean; followRequested: boolean; own: boolean; canInteract: boolean };
export function CreatorConnections({ username }: { username: string }) {
  const [followers, setFollowers] = useState<Connections | null>(null);
  const [following, setFollowing] = useState<Connections | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [csrf, setCsrf] = useState("");
  const [selected, setSelected] = useState<"followers" | "following" | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void Promise.allSettled([
      community<Connections>(`/creators/${username}/followers`),
      community<Connections>(`/creators/${username}/following`),
    ]).then(([fans, subscriptions]) => {
      if (!alive) return;
      if (fans.status === "fulfilled") setFollowers(fans.value);
      if (subscriptions.status === "fulfilled") setFollowing(subscriptions.value);
      setError(fans.status === "rejected" || subscriptions.status === "rejected" ? "Les relations ne sont pas disponibles pour le moment." : "");
    });
    void (async () => {
      try {
        let videos = await community<FeedPage>(`/feed?creator=${encodeURIComponent(username)}&kind=short&limit=1`);
        if (!videos.items.length) videos = await community<FeedPage>(`/feed?creator=${encodeURIComponent(username)}&kind=long&limit=1`);
        if (videos.items[0]) {
          const value = await community<Summary>(`/videos/${videos.items[0].id}/social`);
          if (alive) setSummary(value);
        }
      } catch { /* A profile without a readable video has no social summary. */ }
    })();
    void fetch("/api/session", {cache:"no-store"}).then(async response => { if (response.ok) { const value = await response.json(); if (alive) setCsrf(value.csrf); } }).catch(() => {});
    return () => { alive = false; };
  }, [username, attempt]);
  const connected = summary?.following || summary?.followRequested;
  async function follow() {
    if (busy || !summary || !csrf) return;
    setBusy(true);
    try {
      await community(`/creators/${username}/relations/follow`, connected ? "DELETE" : "PUT", undefined, csrf);
      setSummary({...summary, following:!connected, followRequested:false});
      setAttempt(value => value+1);
      setError("");
    } catch (failure) { setError((failure as Error).message); }
    finally { setBusy(false); }
  }
  const list = selected === "followers" ? followers : following;
  return <section className="creator-connections" aria-label="Relations du créateur">
    <div className="creator-stats"><button type="button" aria-label="Voir les abonnés" onClick={() => setSelected("followers")}><strong>{followers?.total ?? "—"}</strong><span>Abonnés publics</span></button><button type="button" aria-label="Voir les abonnements" onClick={() => setSelected("following")}><strong>{following?.total ?? "—"}</strong><span>Abonnements publics</span></button></div>
    {summary && (summary.own ? <Link className="button secondary" href="/compte">Modifier mon profil</Link> : summary.canInteract ? <button className={"button" + (connected ? " secondary" : "")} disabled={busy || !csrf} aria-pressed={!!connected} onClick={() => void follow()}>{busy ? "Mise à jour…" : summary.followRequested ? "Annuler la demande" : connected ? "Abonné" : "S’abonner"}</button> : <Link className="button" href="/auth/login">Se connecter pour suivre</Link>)}
    {error && <p className="notice error" role="alert">{error} <button className="quiet" onClick={() => setAttempt(value => value+1)}>Réessayer</button></p>}
    {selected && <Dialog title={selected === "followers" ? "Abonnés publics" : "Abonnements publics"} close={() => setSelected(null)}>{!list ? <p role="status">Chargement des profils…</p> : list.items.length ? <><p className="muted">{list.total} profil(s) public(s), jusqu’à 100 affichés.</p>{list.items.map(person => <Link key={person.username} className="space-person" href={"/profil/" + person.username} onClick={() => setSelected(null)}><strong>{person.displayName}</strong><small>@{person.username}</small></Link>)}</> : <p className="empty">Aucun profil public à afficher.</p>}</Dialog>}
  </section>;
}
