"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../Icon";
import { community } from "../feed/api";
import "./stories.css";

type Story = {
  id: string;
  caption: string;
  mime: string;
  createdAt: string;
  expiresAt: string;
};
type Highlight = { id: string; title: string; stories: Story[] };
type StoryPage = {
  active: Story[];
  highlights: Highlight[];
  archive?: Story[];
};
type StoryGroup = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  own: boolean;
  stories: Story[];
};
type View = "compose" | "archive" | "album" | "watch";
const maxBytes = 6 * 1024 * 1024;
const format = new Intl.DateTimeFormat("fr", {
  dateStyle: "short",
  timeStyle: "short",
});

export function ProfileStories({
  username,
  csrf,
  onOverlayChange,
}: {
  username?: string;
  csrf?: string;
  onOverlayChange?: (open: boolean) => void;
}) {
  const home = username === undefined;
  const owner = csrf !== undefined;
  const [page, setPage] = useState<StoryPage>();
  const [groups, setGroups] = useState<StoryGroup[]>();
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  const [view, setView] = useState<View>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File>();
  const [caption, setCaption] = useState("");
  const [album, setAlbum] = useState<Highlight>();
  const [title, setTitle] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [queue, setQueue] = useState<Story[]>([]);
  const [index, setIndex] = useState(0);
  const [watchTitle, setWatchTitle] = useState("");
  const [mediaError, setMediaError] = useState(false);
  const [mediaRetry, setMediaRetry] = useState(0);
  const [deleting, setDeleting] = useState<Story>();
  const [deletingAlbum, setDeletingAlbum] = useState(false);
  const overlay = !!view;

  useEffect(() => {
    if (!overlay || !onOverlayChange) return;
    onOverlayChange(true);
    return () => onOverlayChange(false);
  }, [overlay, onOverlayChange]);

  useEffect(() => {
    if (!home) return;
    const refresh = () => {
      if (!document.hidden) setAttempt((value) => value + 1);
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [home]);

  useEffect(() => {
    let current = true;
    const path = home ? "/feed/stories" : owner
      ? "/me/stories"
      : "/profiles/" + encodeURIComponent(username) + "/stories";
    void community<StoryPage | { groups: StoryGroup[] }>(path)
      .then((value) => {
        if (!current) return;
        if (home) {
          if (!("groups" in value) || !Array.isArray(value.groups)) throw new Error();
          setGroups(value.groups);
        } else {
          if (!("active" in value) || !Array.isArray(value.active) || !Array.isArray(value.highlights))
            throw new Error();
          setPage(value);
        }
        setNow(Date.now());
        setError("");
      })
      .catch(() => {
        if (!current) return;
        if (home) setGroups(undefined);
        setError(navigator.onLine ? "Impossible de charger les stories." : "Pas de connexion pour charger les stories.");
      });
    return () => {
      current = false;
    };
  }, [home, owner, username, attempt]);

  useEffect(() => {
    const stories = home ? groups?.flatMap((group) => group.stories) : page?.active;
    const expirations = stories
      ?.map((story) => Date.parse(story.expiresAt) - Date.now())
      .filter((delay) => delay > 0);
    if (!expirations?.length) return;
    const timer = setTimeout(
      () => {
        setNow(Date.now());
        setAttempt((value) => value + 1);
      },
      Math.min(...expirations) + 100,
    );
    return () => clearTimeout(timer);
  }, [home, page, groups]);

  const active =
    page?.active.filter((story) => Date.parse(story.expiresAt) > now) ?? [];
  const recent = (groups ?? []).map((group) => ({
    ...group,
    stories: group.stories.filter((story) => Date.parse(story.expiresAt) > now),
  })).filter((group) => group.stories.length);
  const highlights = page?.highlights ?? [];
  const archived = page?.archive ?? [];
  const story = queue[index];

  function open(next: View) {
    setNotice("");
    setDeleting(undefined);
    setDeletingAlbum(false);
    setView(next);
  }
  function watch(stories: Story[], label: string) {
    setQueue(stories);
    setIndex(0);
    setWatchTitle(label);
    setMediaError(false);
    open("watch");
  }
  function move(next: number) {
    setIndex(next);
    setMediaError(false);
  }
  function edit(next?: Highlight) {
    setAlbum(next);
    setTitle(next?.title ?? "");
    setIds(next?.stories.map((item) => item.id) ?? []);
    open("album");
  }
  async function mutate(work: () => Promise<unknown>, after?: View) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await work();
      setAttempt((value) => value + 1);
      setDeleting(undefined);
      setDeletingAlbum(false);
      setView(after);
    } catch (failure) {
      setNotice(
        failure instanceof Error
          ? failure.message
          : "Cette action n’a pas abouti.",
      );
    } finally {
      setBusy(false);
    }
  }
  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !csrf) return;
    void mutate(async () => {
      if (file.size > maxBytes)
        throw new Error("Choisissez un fichier de 6 Mio maximum.");
      const response = await fetch("/api/stories", {
        method: "POST",
        headers: {
          "content-type": file.type,
          "x-csrf-token": csrf,
          "x-story-caption": encodeURIComponent(caption),
        },
        body: file,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "La story n’a pas pu être publiée.");
      }
      setFile(undefined);
      setCaption("");
    });
  }

  if (!owner && page && !active.length && !highlights.length && !error)
    return null;
  return (
    <section className={'profile-stories' + (home ? ' home-stories' : '')} aria-label={home ? "Stories de l’accueil" : "Stories du profil"}>
      {(owner || active.length > 0 || highlights.length > 0 || recent.length > 0) && (
        <div className="story-row">
          {owner && (
            <button
              className="story-tile"
              onClick={() => {
                setFile(undefined);
                setCaption("");
                open("compose");
              }}
            >
              <span className="story-ring">
                <Icon name="plus" size={23} />
              </span>{" "}
              Ajouter une story
            </button>
          )}
          {recent.map((group) => {
            const name = group.own ? "Ma story" : group.displayName;
            return (
              <button className="story-tile" key={group.id} aria-label={group.own ? name : "Stories de " + name} onClick={() => watch(group.stories, name)}>
                <span className="story-ring story-ring-active" aria-hidden="true">
                  {Array.from(group.displayName)[0]?.toLocaleUpperCase("fr")}
                  {group.avatarUrl && (
                    // The creator's avatar uses the same validated URL as their profile.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={group.avatarUrl} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />
                  )}
                </span>
                <span className="story-name" title={name}>{name}</span>
              </button>
            );
          })}
          {!!active.length && (
            <button
              className="story-tile"
              onClick={() => watch(active, "Stories récentes")}
            >
              <span className="story-ring story-ring-active">
                <Icon name="play" size={20} />
              </span>{" "}
              Stories récentes
            </button>
          )}
          {highlights.map((group) => (
            <button
              className="story-tile"
              key={group.id}
              onClick={() => watch(group.stories, group.title)}
            >
              <span className="story-ring">
                <Icon name="bookmark" size={19} />
              </span>{" "}
              {group.title}
            </button>
          ))}
        </div>
      )}
      {owner && !home && (
        <button className="quiet" onClick={() => open("archive")}>
          Gérer mes stories et albums
        </button>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          <button
            className="quiet"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Réessayer
          </button>
        </p>
      )}
      {!(home ? groups : page) && !error && (
        <p className="story-note" role="status">
          Chargement des stories…
        </p>
      )}
      {home && groups && !recent.length && !error && (
        <p className="story-note" role="status">Aucune story récente.</p>
      )}
      {view && (
        <Dialog
          title={
            view === "compose"
              ? "Ajouter une story"
              : view === "watch"
                ? watchTitle
                : view === "album"
                  ? album
                    ? "Modifier l’album"
                    : "Nouvel album à la une"
                  : "Mes stories et albums"
          }
          close={() => {
            if (!busy) setView(undefined);
          }}
        >
          {notice && (
            <p className="notice error" role="alert">
              {notice}
            </p>
          )}
          {view === "compose" && (
            <form className="story-form" onSubmit={publish}>
              <p className="story-note">
                Visible pendant 24 h. JPEG, PNG ou MP4 compatible de 30 s
                maximum. Taille maximale de 6 Mio.
              </p>
              <label>
                Fichier de la story{" "}
                <input
                  type="file"
                  required
                  accept="image/jpeg,image/png,video/mp4"
                  disabled={busy}
                  onChange={(event) => setFile(event.target.files?.[0])}
                />
              </label>
              <label>
                Légende{" "}
                <textarea
                  value={caption}
                  maxLength={220}
                  disabled={busy}
                  onChange={(event) => setCaption(event.target.value)}
                />
              </label>
              <button className="button" disabled={busy || !file}>
                {busy ? "Publication…" : "Publier la story"}
              </button>
            </form>
          )}
          {view === "watch" && story && (
            <div className="story-viewer">
              <div className="story-media">
                {mediaError ? (
                  <div role="alert">
                    <p>Cette story ne peut pas s’ouvrir.</p>
                    <button
                      className="quiet"
                      onClick={() => {
                        setMediaError(false);
                        setMediaRetry((value) => value + 1);
                      }}
                    >
                      Réessayer
                    </button>
                  </div>
                ) : story.mime === "video/mp4" ? (
                  <video
                    key={story.id + mediaRetry}
                    src={
                      "/api/stories/" + story.id + "/media?retry=" + mediaRetry
                    }
                    controls
                    playsInline
                    preload="metadata"
                    aria-label={story.caption || "Vidéo de la story"}
                    onError={() => setMediaError(true)}
                  />
                ) : (
                  // The local route checks session and serves only processed media.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={story.id + mediaRetry}
                    src={
                      "/api/stories/" + story.id + "/media?retry=" + mediaRetry
                    }
                    alt={story.caption || "Photo de la story"}
                    onError={() => setMediaError(true)}
                  />
                )}
              </div>
              {story.caption && <p>{story.caption}</p>}
              <div className="story-pagination">
                <button
                  className="quiet"
                  disabled={index === 0}
                  onClick={() => move(index - 1)}
                >
                  Précédente
                </button>
                <span role="status">
                  {index + 1} / {queue.length}
                </span>
                <button
                  className="quiet"
                  disabled={index + 1 >= queue.length}
                  onClick={() => move(index + 1)}
                >
                  Suivante
                </button>
              </div>
            </div>
          )}
          {view === "archive" && (
            <div className="story-form">
              <p className="story-note">
                Les stories restent dans votre archive privée pendant 30 jours
                après leur expiration. Les albums à la une les conservent sur
                votre profil.
              </p>
              {archived.length > 0 && (
                <button className="button" onClick={() => edit()}>
                  Créer un album à la une
                </button>
              )}
              {highlights.map((group) => (
                <button
                  className="quiet story-list-button"
                  key={group.id}
                  onClick={() => edit(group)}
                >
                  Modifier « {group.title} »
                </button>
              ))}
              {!archived.length && (
                <p>
                  {page
                    ? "Aucune story dans votre archive."
                    : error || "Chargement de l’archive…"}
                </p>
              )}
              {archived.map((item) => (
                <div key={item.id} className="story-list-row">
                  <button
                    className="quiet story-list-button"
                    onClick={() => watch([item], "Ma story")}
                  >
                    {item.caption ||
                      "Story du " + format.format(Date.parse(item.createdAt))}
                  </button>
                  <button
                    className="quiet"
                    disabled={busy}
                    onClick={() => setDeleting(item)}
                  >
                    Supprimer
                  </button>
                </div>
              ))}
              {deleting && (
                <div className="story-confirm">
                  <p>Supprimer cette story de l’archive et de ses albums ?</p>
                  <button
                    className="quiet"
                    disabled={busy}
                    onClick={() => setDeleting(undefined)}
                  >
                    Annuler
                  </button>
                  <button
                    className="button danger"
                    disabled={busy}
                    onClick={() =>
                      void mutate(
                        () =>
                          community(
                            "/stories/" + deleting.id,
                            "DELETE",
                            undefined,
                            csrf,
                          ),
                        "archive",
                      )
                    }
                  >
                    Confirmer la suppression de la story
                  </button>
                </div>
              )}
            </div>
          )}
          {view === "album" && (
            <form
              className="story-form"
              onSubmit={(event) => {
                event.preventDefault();
                void mutate(
                  () =>
                    community(
                      "/me/story-highlights" +
                        (album ? "/" + album.id : ""),
                      album ? "PUT" : "POST",
                      { title: title.trim(), storyIds: ids },
                      csrf,
                    ),
                  "archive",
                );
              }}
            >
              <label>
                Nom de l’album{" "}
                <input
                  value={title}
                  required
                  maxLength={40}
                  disabled={busy}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <fieldset disabled={busy}>
                <legend>Stories dans l’ordre de sélection</legend>
                {archived.map((item) => (
                  <label className="story-checkbox" key={item.id}>
                    <input
                      type="checkbox"
                      checked={ids.includes(item.id)}
                      disabled={ids.length >= 20 && !ids.includes(item.id)}
                      onChange={(event) =>
                        setIds((current) =>
                          event.target.checked
                            ? [...current, item.id]
                            : current.filter((id) => id !== item.id),
                        )
                      }
                    />
                    <span>
                      {ids.includes(item.id)
                        ? ids.indexOf(item.id) + 1 + ". "
                        : ""}
                      {item.caption ||
                        "Story du " + format.format(Date.parse(item.createdAt))}
                    </span>
                  </label>
                ))}
              </fieldset>
              <button
                className="button"
                disabled={busy || !title.trim() || !ids.length}
              >
                Enregistrer l’album
              </button>
              {album &&
                (deletingAlbum ? (
                  <div className="story-confirm">
                    <p>
                      Les stories restent dans votre archive selon leur durée de
                      conservation.
                    </p>
                    <button
                      type="button"
                      className="quiet"
                      disabled={busy}
                      onClick={() => setDeletingAlbum(false)}
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      className="button danger"
                      disabled={busy}
                      onClick={() =>
                        void mutate(
                          () =>
                            community(
                              "/me/story-highlights/" + album.id,
                              "DELETE",
                              undefined,
                              csrf,
                            ),
                          "archive",
                        )
                      }
                    >
                      Confirmer la suppression de l’album
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="quiet"
                    disabled={busy}
                    onClick={() => setDeletingAlbum(true)}
                  >
                    Supprimer l’album
                  </button>
                ))}
            </form>
          )}
        </Dialog>
      )}
    </section>
  );
}
