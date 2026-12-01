"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { WatchTracker } from './feed/watch-tracker';
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FeedPlayer } from "./feed/FeedPlayer";
import { SocialActions } from "./feed/SocialActions";
import { Comments } from "./feed/Comments";
import { VideoDetails } from "./feed/VideoDetails";
import { community, type Creator, type FeedItem, type FeedPlayback, type Send } from "./feed/api";
import type { VideoItem } from "./Videos";

type Playback = FeedPlayback & { video: VideoItem & { hashtags?: string[]; publishedAt?: string | null; views?: number } };
type Social = { creator: Creator | null; canInteract: boolean };
const watchDesktop = () => window.matchMedia("(min-width: 1000px)").matches;
function subscribeWatchDesktop(changed: () => void) {
  const media = window.matchMedia("(min-width: 1000px)");
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
}
const serverDesktop = () => false;

export function WatchVideo({ id }: { id: string }) {
  const router = useRouter();
  const desktop = useSyncExternalStore(subscribeWatchDesktop, watchDesktop, serverDesktop);
  const [data, setData] = useState<Playback | null>(null);
  const [social, setSocial] = useState<Social | null>(null);
  const [csrf, setCsrf] = useState("");
  const [error, setError] = useState("");
  const [paywall, setPaywall] = useState(false);
  const [panel, setPanel] = useState(false);
  const [visible, setVisible] = useState(true);
  const [commentsTarget, setCommentsTarget] = useState<HTMLDivElement | null>(null);
  const tracker = useRef<WatchTracker | null>(null);
  const send: Send = useCallback((path, method, body) => community(path, method, body, csrf), [csrf]);
  useEffect(() => {
    if (!csrf || !visible || panel || !data?.video.kind) return;
    let alive = true, session: WatchTracker | undefined;
    const sessionId = crypto.randomUUID();
    void send('/watch/impressions', 'POST', { id: sessionId, videoId: id, surface: data?.video.kind || 'long' }).then(() => {
      if (alive) { session = new WatchTracker(body => send('/watch/' + sessionId, 'PUT', body)); tracker.current = session; }
    }).catch(() => {});
    return () => { alive = false; void session?.finish(); tracker.current = null; };
  }, [csrf, visible, panel, id, send, data?.video.kind]);
  const load = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch("/api/watch/" + id, { cache: "no-store", signal });
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.message || "Vidéo indisponible."), { status: response.status });
    return result as Playback;
  }, [id]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal).then(setData).catch(failure => { if (!controller.signal.aborted) { setError(failure.message); setPaywall(failure.status === 402); } });
    void fetch("/api/session", { cache: "no-store", signal: controller.signal }).then(async response => {
      if (response.ok) { const session = await response.json(); if (!controller.signal.aborted) setCsrf(session.csrf); }
    }).catch(() => {});
    const changed = () => setVisible(document.visibilityState === "visible");
    changed();
    document.addEventListener("visibilitychange", changed);
    return () => { controller.abort(); document.removeEventListener("visibilitychange", changed); };
  }, [load]);
  useEffect(() => {
    let alive = true;
    void send<Social>(`/videos/${id}/social`).then(value => { if (alive) setSocial(value); }).catch(() => {});
    return () => { alive = false; };
  }, [id, send]);
  const item: FeedItem | null = data && social?.creator ? {
    id, title: data.video.title, description: data.video.description,
    kind: data.video.kind, duration: data.video.duration || 0,
    hashtags: data.video.hashtags ?? [...new Set(Array.from(`${data.video.title} ${data.video.description}`.normalize("NFC").matchAll(/#([\p{L}\p{N}_]{1,60})/gu), match => match[1].toLowerCase()))].slice(0, 20),
    creator: social.creator, audio: { label: "Son original", creator: social.creator.username },
    publishedAt: data.video.publishedAt, views: data.video.views,
  } : null;
  if (error) return <section className="watch-empty" role="alert"><h1>{paywall ? 'Une histoire exclusive' : 'Cette vidéo ne peut pas s’ouvrir'}</h1><p>{error}</p>{paywall && <Link className="button" href={'/compte?onglet=billing&video='+id}>Voir le prix et acheter</Link>}<button className="quiet" onClick={() => { void load().then(value => { setData(value); setError(""); setPaywall(false); }).catch(failure => setError(failure.message)); }}>Réessayer la lecture</button><Link href="/">Découvrir les vidéos</Link></section>;
  if (!data) return <section className="watch-empty" role="status"><div className="feed-skeleton" aria-hidden="true"><span /><span /><span /></div><p>Ouverture de la vidéo…</p></section>;
  return <section className="watch-layout" aria-label="Détail de la vidéo">
    <div className="watch-stage">
      <article className="feed-card watch-card" data-video-id={id} aria-label={data.video.title}>
        <FeedPlayer id={id} longForm={data.video.kind === 'long'} active={visible && !panel} keepLoaded={visible && panel} preload={false} saver={false} onSample={(seconds, playing) => tracker.current?.sample(seconds, playing)} onEvent={event => tracker.current?.emit(event)} />
        <div className="watch-caption">{item ? <VideoDetails item={item} headingLevel={1} /> : <h1>{data.video.title}</h1>}</div>
        {item && !desktop && <SocialActions item={item} send={send} removed={() => router.push("/")} panelChanged={setPanel} onCommentsRequest={() => {
          if (!window.matchMedia("(min-width: 1000px)").matches) return false;
          commentsTarget?.querySelector<HTMLElement>("textarea, a")?.focus();
          return true;
        }} />}
      </article>
    </div>
    <aside className="watch-details" aria-label="Informations et conversation">
      <div className="watch-metadata">
        <span className="eyebrow">CHAQUE REGARD COMPTE</span>
        {item ? <VideoDetails item={item} sidebar headingLevel={1} /> : <><h1>{data.video.title}</h1><p>{data.video.description}</p></>}
      </div>
      {item && desktop && <SocialActions inline item={item} send={send} removed={() => router.push("/")} panelChanged={setPanel} onCommentsRequest={() => { commentsTarget?.querySelector<HTMLElement>("textarea, a")?.focus(); return true; }} />}
      {social?.creator && <Link className="quiet" href={"/compte?onglet=billing&creator="+social.creator.id}>Soutenir ce créateur</Link>}
      <div className="watch-comments" ref={setCommentsTarget}>
        {desktop && <Comments key={id} id={id} creator={social?.creator?.username} send={send} close={() => {}} canInteract={social?.canInteract} inline persistent />}
      </div>
    </aside>
  </section>;
}
