"use client";
import { Disclosure } from "../ui/Disclosure";
import { matchingVideoContext, rememberFeed, returningFeed } from "../navigation/VideoNavigation";
import { Icon } from "@/components/Icon";
import { ProfileStories } from "../profile/ProfileStories";
import { AppNavigation, useNavigation } from "../navigation/AppNavigation";
import { Brand } from "@/components/Brand";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { community, type FeedItem, type FeedPage, type Send } from "./api";
import { FeedCard } from "./FeedCard";
import { HistoryControls } from "./HistoryControls";
import { VideoDetails } from "./VideoDetails";
export function Feed({ query }: { query: Record<string, string | undefined> }) {
  const [session, setSession] = useState<{
      csrf: string;
      profile: { id: string } | null;
    } | null>(null),
    [sessionReady, setSessionReady] = useState(false);
  const { compact } = useNavigation();
  const [saver, setSaver] = useState(false),
    [visible, setVisible] = useState(true);
  const [storiesOpen, setStoriesOpen] = useState(false);
  const [commentsTarget, setCommentsTarget] = useState<HTMLDivElement | null>(
    null,
  );
  const [items, setItems] = useState<FeedItem[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [index, setIndex] = useState(-1);
  const root = useRef<HTMLDivElement>(null),
    loadingRef = useRef(false),
    loadedScope = useRef(""),
    latestIndex = useRef(-1);
  const mode = ["following", "saved"].includes(query.mode || "")
    ? query.mode!
    : "latest";
  const kind = query.kind === "long" ? "long" : "short";
  const panel =
    query.panel === "history" || query.panel === "controls"
      ? query.panel
      : undefined;
  const filters = new URLSearchParams({
    mode,
    kind,
    ...(query.creator ? { creator: query.creator } : {}),
    ...(query.tag ? { tag: query.tag } : {}),
    ...(query.video ? { video: query.video } : {}),
    ...(query.challenge ? { challenge: query.challenge } : {}),
    ...(query.sound ? { sound: query.sound } : {}),
  }).toString();
  const send: Send = useCallback(
    (path, method, body) => community(path, method, body, session?.csrf),
    [session?.csrf],
  );
  const feedScope = (session?.profile?.id || "guest") + ":" + filters;
  useEffect(() => { if (items.length && loadedScope.current === feedScope) rememberFeed(feedScope, { items, nextCursor: cursor }); }, [items, cursor, feedScope]);
  useEffect(() => {
    let alive = true;
    fetch("/api/session", { cache: "no-store" })
      .then(async (r) => {
        if (alive && r.ok) setSession(await r.json());
      })
      .catch(() => {})
      .finally(() => {
        if (alive) {
          setSessionReady(true);
          setSaver(
            localStorage.getItem("tala:data-saver") === "true" ||
              (navigator as Navigator & { connection?: { saveData?: boolean } })
                .connection?.saveData === true,
          );
          setVisible(document.visibilityState === "visible");
        }
      });
    const changed = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", changed);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", changed);
    };
  }, []);
  const load = useCallback(
    async (after?: string) => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      setLoading(true);
      try {
        const page = await send<FeedPage>(
          "/feed?" +
            filters +
            (after ? "&cursor=" + encodeURIComponent(after) : ""),
        );
        loadedScope.current = feedScope;
        setItems((old) =>
          after
            ? [
                ...old,
                ...page.items.filter((v) => !old.some((x) => x.id === v.id)),
              ]
            : page.items,
        );
        setCursor(page.nextCursor);
        setError("");
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
        loadingRef.current = false;
      }
    },
    [filters, send, feedScope],
  );
  useEffect(() => {
    if (!sessionReady || panel) return;
    const saved = returningFeed(feedScope);
    if (saved) {
      const timer = setTimeout(() => { loadedScope.current = feedScope; setItems(saved.items); setCursor(saved.nextCursor); setLoading(false); }, 0);
      return () => clearTimeout(timer);
    }
    let alive = true;
    send<FeedPage>("/feed?" + filters)
      .then((page) => {
        if (alive) {
          loadedScope.current = feedScope;
          setItems(page.items);
          setCursor(page.nextCursor);
          setError("");
        }
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [sessionReady, panel, filters, send, feedScope]);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            const next = Number((entry.target as HTMLElement).dataset.index);
            latestIndex.current = next;
            setIndex(next);
            if (next >= items.length - 2 && cursor && !loading && !error)
              void load(cursor);
          }
      },
      { root: el, threshold: [0, 0.65, 1] },
    );
    el.querySelectorAll("[data-index]").forEach((child) =>
      observer.observe(child),
    );
    return () => observer.disconnect();
  }, [items, cursor, loading, error, load]);
  function navigate(delta: number) {
    if (delta > 0 && latestIndex.current >= items.length - 1 && cursor) { void load(cursor); return; }
    root.current
      ?.querySelector(
        `[data-index="${Math.max(
          0,
          Math.min(items.length - 1, latestIndex.current + delta),
        )}"]`,
      )
      ?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
  }
  return (
    <main className={"feed-shell" + (compact ? " rail-is-compact" : "")}>
      {!panel && (
        <a className="skip-link" href="#video-feed">
          Aller au fil vidéo
        </a>
      )}
      <AppNavigation signedIn={!!session?.profile} active={panel || mode} feedKind={kind} footer={<>
        {sessionReady && !session ? <><a className="button" href="/auth/login">Se connecter</a><a className="rail-register" href="/auth/login?inscription=1">Créer un compte</a></> : <Link href="/compte?onglet=security">Compte et sécurité</Link>}
      </>} />
      <header className="discovery-bar">
        <Link
          className="mobile-feed-brand"
          href="/"
          aria-label="TALA — Accueil"
        >
          <Brand />
        </Link>
        <h1 className="sr-only">Accueil TALA</h1>
        <nav className="feed-modes" aria-label="Votre fil">
          <Link href={"/?kind=" + kind} aria-current={mode === "latest" ? "page" : undefined}>Pour vous</Link>
          <Link href={"/?mode=following&kind=" + kind} aria-current={mode === "following" ? "page" : undefined}>Abonnements</Link>
          <Link href={"/?mode=saved&kind=" + kind} aria-current={mode === "saved" ? "page" : undefined}>Favoris</Link>
        </nav>
        <nav className="format-switch" aria-label="Format vidéo">
          <Link
            aria-current={kind === "short" ? "page" : undefined}
            href={"/?kind=short&mode=" + mode + (query.challenge ? "&challenge=" + encodeURIComponent(query.challenge) : "")}
          >
            <Icon name="play" size={16} /> Shorts
          </Link>
          <Link
            aria-current={kind === "long" ? "page" : undefined}
            href={"/?kind=long&mode=" + mode + (query.challenge ? "&challenge=" + encodeURIComponent(query.challenge) : "")}
          >
            Vidéos longues
          </Link>
        </nav>
        <Disclosure className="feed-preferences" label="Options du fil" trigger={<Icon name="settings" />}>
          <div>
            <Link href="/compte?onglet=notifications">Notifications</Link>
            {sessionReady && !session && (
              <>
                <a href="/auth/login">Se connecter</a>
                <a href="/auth/login?inscription=1">Créer un compte</a>
              </>
            )}
            <Link href="/?panel=history">Historique de lecture</Link>
            <Link href="/?panel=controls">Préférences du fil</Link>
            <label>
              <input
                type="checkbox"
                checked={saver}
                onChange={(e) => {
                  setSaver(e.target.checked);
                  localStorage.setItem(
                    "tala:data-saver",
                    String(e.target.checked),
                  );
                }}
              />{" "}
              Économie de données
            </label>
          </div>
        </Disclosure>
      </header>
      {!panel && !query.video && sessionReady && (
        <ProfileStories
          key={session?.profile?.id ?? "guest"}
          csrf={session?.profile ? session.csrf : undefined}
          onOverlayChange={setStoriesOpen}
        />
      )}
      <aside className="feed-context" aria-label="À propos de cette vidéo">
        <div className="context-details">
          <span className="eyebrow">DERRIÈRE LE REGARD</span>
          {items[index] ? (
            <>
              <VideoDetails key={items[index].id} item={items[index]} sidebar />
              <div className="context-conversation">
                <Icon name="comment" />
                <h3>L’histoire continue ici.</h3>
                <p>
                  Ouvrez les commentaires pour réagir, échanger et découvrir
                  d’autres regards.
                </p>
              </div>
            </>
          ) : (
            <>
              <h2>La prochaine histoire vous attend.</h2>
              <p>
                Explorez les vidéos et rencontrez les personnes qui les
                racontent.
              </p>
            </>
          )}
          <Link className="context-create" href="/compte?onglet=videos">
            <Icon name="plus" />
            <span>
              Et si vous racontiez la vôtre ?<small>Publier une vidéo</small>
            </span>
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="context-comments" ref={setCommentsTarget} />
      </aside>
      {query.compte === "supprime" && (
        <p role="status" className="notice">
          Votre compte et votre profil ont été supprimés.
        </p>
      )}
      {query.connexion && (
        <p role="alert">La connexion n’a pas abouti. Réessayez.</p>
      )}
      {(query.tag || query.creator || query.video || query.challenge || query.sound) && (
        <p className="feed-filter">
          {query.tag
            ? "#" + query.tag
            : query.creator
            ? "@" + query.creator
            : query.challenge ? "Vidéos du défi" : query.sound ? "Vidéos utilisant ce son" : "Reprise de lecture"}{" "}
          <Link href={"/?kind=" + kind}>Voir tout le fil</Link>
          {query.creator && (
            <Link href={"/profil/" + query.creator}>Ouvrir le profil</Link>
          )}
        </p>
      )}
      {panel ? (
        <HistoryControls send={send} mode={panel} />
      ) : (
        <>

          <div
            ref={root}
            className="feed-scroll"
            id="video-feed"
            aria-busy={loading}
            role="region"
            aria-label="Fil vidéo"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget && !(e.target instanceof HTMLVideoElement)) return;
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                navigate(e.key === "ArrowDown" ? 1 : -1);
              }
            }}
          >
            {items.map((item, i) => (
              <div className="feed-slide" data-index={i} key={item.id}>
                <FeedCard
                  item={item}
                  active={index === i && visible && !storiesOpen}
                  preload={index + 1 === i}
                  saver={saver}
                  send={send}
                  signedIn={!!session?.profile}
                  commentsTarget={commentsTarget}
                  initialPosition={
                    query.video === item.id
                      ? Math.max(
                          0,
                          Math.min(item.duration, Number(query.position) || 0),
                        )
                      : matchingVideoContext()?.videoId === item.id ? Math.max(0, Math.min(item.duration, matchingVideoContext()?.position || 0)) : 0
                  }
                  removed={() => {
                    setItems((old) => old.filter((v) => v.id !== item.id));
                    setIndex(-1);
                  }}
                />
              </div>
            ))}
            {error && (
              <div className="feed-empty" role="alert">
                <h2>Le fil ne peut pas s’ouvrir</h2>
                <p>{error}</p>
                <button onClick={() => void load(cursor || undefined)}>
                  Réessayer
                </button>
                {!session && <a href="/auth/login">Se connecter</a>}
              </div>
            )}
            {!items.length && !error && (
              <div className="feed-empty" role="status">
                {loading && (
                  <div className="feed-skeleton" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                )}
                <h2>
                  {loading
                    ? "Ouverture du fil…"
                    : "Les premières histoires arrivent"}
                </h2>
                <p>
                  {loading
                    ? "Nous préparons les vidéos disponibles."
                    : mode === "following"
                    ? "Abonnez-vous à des créateurs publics pour retrouver leurs vidéos ici."
                    : "Aucune vidéo publiée ne correspond à ce fil."}
                </p>
                {!loading && <Link title="Mon profil" aria-label="Mon profil" href="/compte">Ouvrir mon espace</Link>}
              </div>
            )}
            {items.length > 0 && !cursor && (
              <p className="feed-end">
                Vous avez vu les vidéos disponibles.{" "}
                <button onClick={() => void load()}>Actualiser le fil</button>
              </p>
            )}
          </div>
          <div className="feed-arrows">
            <button disabled={index <= 0} aria-label="Vidéo précédente" onClick={() => navigate(-1)}>
              ↑
            </button>
            <button disabled={index < 0 || (index >= items.length - 1 && !cursor)} aria-label="Vidéo suivante" onClick={() => navigate(1)}>
              ↓
            </button>
          </div>
        </>
      )}
    </main>
  );
}
