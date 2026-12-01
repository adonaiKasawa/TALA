"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "../Icon";
import {
  date,
  filters,
  number,
  statusLabels,
  visibilityLabels,
  watchTime,
  type CreatorVideo,
  type Overview,
  type VideoPage,
} from "./contracts";
import type { Send } from "../types";
import "./creator.css";
import { ExclusiveOffer } from '../billing/ExclusiveOffer';
import { CreatorComments } from './CreatorComments';
export function CreatorDashboard({ send }: { send: Send }) {
  const [comments, setComments] = useState(false);
  const [days, setDays] = useState("28"),
    [status, setStatus] = useState("all"),
    [kind, setKind] = useState("all"),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState("");
  const [stats, setStats] = useState<Overview | null>(null),
    [page, setPage] = useState<VideoPage | null>(null),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<CreatorVideo | null>(null),
    [title, setTitle] = useState(""),
    [description, setDescription] = useState(""),
    [visibility, setVisibility] =
      useState<CreatorVideo["visibility"]>("private"),
    [removing, setRemoving] = useState<CreatorVideo | null>(null);
  const generation = useRef(0),
    pending = useRef(false),
    form = useRef<HTMLDivElement>(null),
    deleteDialog = useRef<HTMLDialogElement>(null);
  const suffix = `days=${days}&status=${status}&kind=${kind}&q=${encodeURIComponent(
    search
  )}`;
  const load = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true);
    try {
      const [overview, videos] = await Promise.all([
        send("/api/community/me/creator/overview?days=" + days),
        send("/api/community/me/creator/videos?" + suffix),
      ]);
      if (version === generation.current) {
        setStats(overview as Overview);
        setPage(videos as VideoPage);
        setError("");
      }
    } catch (failure) {
      if (version === generation.current) setError((failure as Error).message);
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, [send, days, suffix]);
  const latestLoad = useRef(load);
  useEffect(() => {
    latestLoad.current = load;
  }, [load]);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(null);
      setStats(null);
      void load();
    }, 0);
    return () => {
      clearTimeout(timer);
      invalidate();
    };
  }, [load, invalidate]);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [load]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (removing) deleteDialog.current?.showModal();
  }, [removing]);
  useEffect(() => {
    if (editing) {
      form.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      form.current
        ?.querySelector<HTMLInputElement>("input")
        ?.focus({ preventScroll: true });
    }
  }, [editing]);
  async function run(work: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function edit(video: CreatorVideo) {
    setEditing(video);
    setTitle(video.title);
    setDescription(video.description);
    setVisibility(video.visibility);
  }
  async function more() {
    const cursor = page?.nextCursor,
      version = generation.current;
    if (!cursor) return;
    await run(async () => {
      const value = (await send(
        "/api/community/me/creator/videos?" +
          suffix +
          "&cursor=" +
          encodeURIComponent(cursor)
      )) as VideoPage;
      if (version === generation.current)
        setPage(
          (previous) =>
            previous && {
              ...value,
              items: [
                ...previous.items,
                ...value.items.filter(
                  (item) => !previous.items.some((row) => row.id === item.id)
                ),
              ],
            }
        );
    });
  }
  const max = Math.max(1, ...(stats?.series.map((day) => day.views) || []));
  if (comments) return <CreatorComments send={send} close={() => setComments(false)} />;
  return (
    <section className="creator-dashboard" aria-label="Espace créateur">
      <header className="creator-intro">
        <div>
          <p className="eyebrow">VOS HISTOIRES PRENNENT DE L’AMPLEUR</p>
          <h2>Comprenez vos regards.</h2>
          <p>Votre audience et vos contenus, au même endroit.</p>
        </div>
        <div
          className="creator-period"
          role="group"
          aria-label="Période des statistiques"
        >
          {["7", "28", "90"].map((value) => (
            <button
              key={value}
              aria-pressed={days === value}
              onClick={() => setDays(value)}
            >
              {value} jours
            </button>
          ))}
        </div>
      </header>
      <div className="creator-feedback" aria-live="polite">
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
      </div>
      <button className="quiet" onClick={() => setComments(true)}>Gérer les commentaires</button>
      <button
        className="quiet creator-refresh"
        onClick={() => void load()}
        disabled={loading}
      >
        <Icon name="clock" size={16} />
        Actualiser
      </button>
      {loading && !stats && <p role="status">Chargement de votre espace…</p>}
      {stats && (
        <>
          <div className="creator-metrics">
            {[
              [number(stats.totals.views), "Vues sur la période", "play"],
              [watchTime(stats.totals.watchSeconds), "Temps regardé", "clock"],
              [number(stats.totals.followersGained), "Abonnés gagnés", "users"],
              [number(stats.totals.followers), "Abonnés actuels", "user"],
            ].map(([value, label, icon]) => (
              <article key={label}>
                <Icon name={icon as "play"} size={20} />
                <strong>{value}</strong>
                <span>{label}</span>
              </article>
            ))}
          </div>
          <p className="creator-note">
            Mesures disponibles depuis le {date(stats.period.trackingStartedAt)}
            . Journées UTC.{" "}
            <strong>{number(stats.totals.lifetimeViews)} vues cumulées</strong>{" "}
            sur vos vidéos actuelles.
          </p>
          <div className="creator-insights">
            <section className="creator-panel">
              <h3>Les regards, jour après jour</h3>
              <div
                className="creator-chart"
                role="img"
                aria-label={`${stats.totals.views} vues sur ${days} jours. Mesures en UTC.`}
              >
                {stats.series.map((day) => (
                  <span
                    key={day.day}
                    title={`${date(day.day)} : ${number(day.views)} vues`}
                    style={{
                      height: Math.max(2, (day.views / max) * 120),
                      opacity: day.views ? 1 : 0.2,
                    }}
                  />
                ))}
              </div>
              <div className="creator-chart-dates">
                <span>{date(stats.period.start)}</span>
                <span>{date(stats.period.end)}</span>
              </div>
              <details>
                <summary>Consulter les valeurs par jour</summary>
                <div className="creator-table-wrap">
                  <table>
                    <caption>Vues et temps regardé en UTC</caption>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Vues</th>
                        <th>Temps regardé</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.series.map((day) => (
                        <tr key={day.day}>
                          <td>{date(day.day)}</td>
                          <td>{number(day.views)}</td>
                          <td>{watchTime(day.watchSeconds)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </section>
            <div className="creator-formats">
              {(["short", "long"] as const).map((format) => (
                <article className="creator-panel" key={format}>
                  <span>
                    {format === "short" ? "Shorts" : "Vidéos longues"}
                  </span>
                  <strong>{number(stats.formats[format].views)} vues</strong>
                  <p>
                    {watchTime(stats.formats[format].watchSeconds)} regardées ·{" "}
                    {number(stats.formats[format].videos)} vidéos
                  </p>
                </article>
              ))}
            </div>
          </div>
        </>
      )}
      <section className="creator-library" aria-label="Bibliothèque créateur">
        <header>
          <div>
            <h3>Votre bibliothèque</h3>
            <p>
              {page
                ? number(page.total) + " contenu(s)"
                : "Vidéos et brouillons envoyés"}
            </p>
          </div>
        </header>
        <p className="creator-note">
          Les brouillons enregistrés uniquement sur cet appareil restent dans
          votre bibliothèque habituelle.
        </p>
        <div
          className="creator-filters"
          role="group"
          aria-label="État des vidéos"
        >
          {filters.map(([value, label]) => (
            <button
              key={value}
              aria-pressed={status === value}
              onClick={() => setStatus(value)}
            >
              {label}
              {value !== "all" && stats && <span>{stats.statuses[value]}</span>}
            </button>
          ))}
        </div>
        <form
          className="creator-search"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(query.trim());
          }}
        >
          <label>
            Format
            <select
              aria-label="Format des vidéos"
              value={kind}
              onChange={(event) => setKind(event.target.value)}
            >
              <option value="all">Tous les formats</option>
              <option value="short">Shorts</option>
              <option value="long">Vidéos longues</option>
            </select>
          </label>
          <label>
            Titre
            <input
              type="search"
              placeholder="Rechercher un titre"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={80}
            />
          </label>
          <button className="button secondary" type="submit">
            Rechercher
          </button>
        </form>
        {editing && (
          <div ref={form} className="creator-panel creator-edit">
            <h3>Informations de la vidéo</h3>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  await send("/api/videos/" + editing.id, "PATCH", {
                    title: title.trim(),
                    description,
                    visibility,
                  });
                  setEditing(null);
                  setNotice("Informations enregistrées.");
                  await latestLoad.current();
                });
              }}
            >
              <label>
                Titre de la vidéo
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={140}
                  required
                />
              </label>
              <label>
                Description de la vidéo
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={5000}
                  rows={3}
                />
              </label>
              <label>
                Visibilité
                <select
                  aria-label="Visibilité"
                  value={visibility}
                  onChange={(event) =>
                    setVisibility(event.target.value as typeof visibility)
                  }
                >
                  {Object.entries(visibilityLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <p className="creator-note">
                Changer la visibilité ne publie pas un brouillon.
              </p>
              {error && <p role="alert">{error}</p>}
              <div className="creator-actions">
                <button
                  className="button"
                  disabled={busy || !title.trim()}
                  type="submit"
                >
                  Enregistrer les informations
                </button>
                <button
                  className="quiet"
                  type="button"
                  disabled={busy}
                  onClick={() => setEditing(null)}
                >
                  Annuler
                </button>
              </div>
            </form>
            <ExclusiveOffer key={editing.id} videoId={editing.id} send={send} />
          </div>
        )}
        <ul className="creator-video-list">
          {page?.items.map((video) => (
            <li key={video.id}>
              <div className="creator-video-thumb">
                {video.thumbnail ? (
                  <Image
                    src={video.thumbnail}
                    alt=""
                    width={96}
                    height={120}
                    unoptimized
                  />
                ) : (
                  <span>
                    {video.kind === "long" ? "Vidéo longue" : "Short"}
                  </span>
                )}
              </div>
              <div className="creator-video-copy">
                <h4>{video.title}</h4>
                <span className="creator-status" data-status={video.status}>
                  {statusLabels[video.status] || video.status}
                </span>
                <p>
                  {visibilityLabels[video.visibility]} · {date(video.createdAt)}
                </p>
                <div className="creator-video-numbers">
                  <span>
                    <strong>{number(video.lifetimeViews)}</strong> vues cumulées
                  </span>
                  <span>
                    <strong>{number(video.periodViews)}</strong> sur la période
                  </span>
                  <span>{watchTime(video.watchSeconds)} regardées</span>
                </div>
              </div>
              <div className="creator-video-actions">
                {video.status === "published" && (
                  <Link
                    className="quiet"
                    href={"/regarder/" + video.id}
                    aria-label={"Voir « " + video.title + " »"}
                  >
                    <Icon name="play" size={18} />
                    Voir
                  </Link>
                )}
                <button
                  className="quiet"
                  disabled={busy}
                  onClick={() => edit(video)}
                  aria-label={"Modifier « " + video.title + " »"}
                >
                  Modifier
                </button>
                <button
                  className="quiet"
                  disabled={busy}
                  onClick={() => setRemoving(video)}
                  aria-label={"Supprimer « " + video.title + " »"}
                >
                  Supprimer
                </button>
              </div>
            </li>
          ))}
        </ul>
        {!loading && !page?.items.length && !error && (
          <div className="creator-empty">
            <h4>Aucun contenu dans cette sélection.</h4>
            <p>
              Vos vidéos et brouillons envoyés apparaîtront ici. Essayez un
              autre filtre.
            </p>
          </div>
        )}
        {page?.nextCursor && (
          <button className="quiet" disabled={busy} onClick={() => void more()}>
            Voir les vidéos précédentes
          </button>
        )}
      </section>
      <section className="creator-panel creator-finance">
        <Icon name="bookmark" size={24} />
        <div>
          <h3>Revenus et versements</h3>
          <p>
            {!stats?.monetization.available && 'La monétisation n’est pas encore activée. '}
            Consultez vos revenus confirmés, les montants en maturation et les
            retraits dans votre espace de paiement.
          </p>
          <Link className="quiet" href="/compte?onglet=billing">Paiements et revenus</Link>
        </div>
      </section>
      <p className="creator-note">
        Les états affichés décrivent le traitement et la publication. Le suivi
        des décisions de modération n’est pas encore activé.
      </p>
      <dialog
        ref={deleteDialog}
        aria-labelledby="creator-delete-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
          else setRemoving(null);
        }}
        onClose={() => setRemoving(null)}
      >
        <h3 id="creator-delete-title">Supprimer cette vidéo ?</h3>
        <p>
          « {removing?.title} » et ses interactions seront supprimées. Cette
          action est définitive.
        </p>
        <p role="alert">{error}</p>
        <div className="creator-actions">
          <button
            className="quiet"
            disabled={busy}
            onClick={() => {
              deleteDialog.current?.close();
              setRemoving(null);
            }}
          >
            Annuler
          </button>
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                if (!removing) return;
                await send("/api/videos/" + removing.id, "DELETE");
                if (editing?.id === removing.id) setEditing(null);
                deleteDialog.current?.close();
                setRemoving(null);
                setNotice("Vidéo supprimée.");
                await latestLoad.current();
              })
            }
          >
            Confirmer la suppression
          </button>
        </div>
      </dialog>
    </section>
  );
}
