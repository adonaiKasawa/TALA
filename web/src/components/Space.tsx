"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ProfileForm } from "./ProfileForm";
import { Icon } from "./Icon";
import type { Profile, Send } from "./types";
import { WebVideoGrid, type Item } from "./VideoGrid";
import { VideoPicker, type SharedVideo } from "./messages/VideoPicker";
import { VideoLink } from "./navigation/VideoNavigation";
import './messages/messages.css';
export { WebVideoGrid } from "./VideoGrid";
export type { Item } from "./VideoGrid";
type Library = {
  items: Item[];
  stats: {
    videos: number;
    reposts: number;
    favorites: number;
    followers: number;
    following: number;
  };
};
export function ProfileHome({
  profile,
  send,
  reload,
  account,
}: {
  profile: Profile | null;
  send: Send;
  reload: () => Promise<void>;
  account: () => void;
}) {
  const [editing, setEditing] = useState(false),
    [tab, setTab] = useState("videos"),
    [data, setData] = useState<Library | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    if (profile)
      send("/api/community/me/library?tab=" + tab)
        .then((value) => {
          if (alive) {
            setData(value as Library);
            setError("");
          }
        })
        .catch((e) => {
          if (alive) setError(e.message);
        });
    return () => {
      alive = false;
    };
  }, [profile, send, tab]);
  if (!profile || editing)
    return (
      <section className="panel">
        {profile && (
          <button className="quiet" onClick={() => setEditing(false)}>
            ← Mon profil
          </button>
        )}
        <ProfileForm
          profile={profile}
          send={send}
          onSaved={async () => {
            await reload();
            setEditing(false);
          }}
        />
      </section>
    );
  return (
    <section className="profile-home">
      <header>
        <h2>@{profile.username}</h2>
        <button className="quiet" onClick={account}>
          <Icon name="settings" size={20} /> Compte
        </button>
      </header>
      <div className="profile-identity">
        {profile.avatarUrl ? (
          <Image
            src={profile.avatarUrl}
            alt="Votre photo de profil"
            unoptimized
            width={96}
            height={96}
          />
        ) : (
          <span className="profile-initial">{profile.displayName[0]}</span>
        )}
        <h3>{profile.displayName}</h3>
        <p>{profile.bio}</p>
        <div className="profile-stats">
          <span>
            <strong>{data?.stats.following ?? "—"}</strong>Abonnements
          </span>
          <span>
            <strong>{data?.stats.followers ?? "—"}</strong>Abonnés
          </span>
          <span>
            <strong>{data?.stats.reposts ?? "—"}</strong>Republications
          </span>
        </div>
        <button className="button secondary" onClick={() => setEditing(true)}>
          Modifier le profil
        </button>
      </div>
      <nav className="profile-tabs" aria-label="Contenu du profil">
        {[
          ["videos", "Vidéos"],
          ["reposts", "Republications"],
          ["favorites", "Favoris"],
        ].map(([id, label]) => (
          <button
            key={id}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => {
              if (tab === id) return;
              setData(null);
              setTab(id);
            }}
          >
            {label}{" "}
            {data && tab === id ? data.stats[id as keyof Library["stats"]] : ""}
          </button>
        ))}
      </nav>
      {tab === "favorites" && (
        <p className="muted">Vos favoris restent privés.</p>
      )}
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {data ? (
        <>
          <WebVideoGrid items={data.items} send={send} />
          {!data.items.length && (
            <p className="empty">
              Vos{" "}
              {tab === "videos"
                ? "vidéos"
                : tab === "reposts"
                ? "republications"
                : "favoris"}{" "}
              apparaîtront ici.
            </p>
          )}
          <small className="muted">Vues enregistrées par TALA.</small>
        </>
      ) : !error ? (
        <p role="status">Chargement…</p>
      ) : null}
    </section>
  );
}
export { WebSearch } from "./search/WebSearch";

type Message = {
  id: string;
  senderId: string;
  text: string;
  createdAt: string;
  video?: ({ available: true } & SharedVideo) | { available: false } | null;
};
type Thread = {
  id: string;
  peer: { displayName: string; username: string };
  last: Message | null;
  unread: number;
  status?: string;
  incomingRequest?: boolean;
};
type Page = {
  me: string;
  peer: Thread["peer"];
  items: Message[];
  nextCursor: string | null;
  status?: string;
  incomingRequest?: boolean;
  canSend?: boolean;
};
export function WebMessages({ send }: { send: Send }) {
  const [threads, setThreads] = useState<Thread[]>([]),
    [selected, setSelected] = useState(""),
    [page, setPage] = useState<Page | null>(null),
    [username, setUsername] = useState(""),
    [text, setText] = useState(""),
    [error, setError] = useState(""),
    [sending, setSending] = useState(false);
  const [folder, setFolder] = useState<"inbox" | "requests">("inbox");
  const [attachment, setAttachment] = useState<SharedVideo | null>(null),
    [picking, setPicking] = useState(false);
  const pending = useRef<{
    clientId: string;
    text: string;
    videoId?: string;
  } | null>(null);
  const generation = useRef(0);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  const active = useRef(selected),
    olderLoaded = useRef(false);
  function openThread(id: string) {
    generation.current++;
    active.current = id;
    setPage(null);
    setText("");
    setAttachment(null);
    pending.current = null;
    olderLoaded.current = false;
    setSelected(id);
  }
  const load = useCallback(async () => {
    const version = ++generation.current;
    if (selected) {
      const value = (await send(
        `/api/community/conversations/${selected}/messages`
      )) as Page;
      if (active.current !== selected || version !== generation.current) return;
      setPage((current) =>
        current && olderLoaded.current
          ? {
              ...value,
              nextCursor: current.nextCursor,
              items: [
                ...current.items.filter(
                  (old) => !value.items.some((v) => v.id === old.id)
                ),
                ...value.items,
              ],
            }
          : value
      );
      if (!value.status || value.status === "accepted")
        await send(`/api/community/conversations/${selected}/read`, "PUT");
    } else {
      const value = (await send("/api/community/me/conversations")) as {
        items: Thread[];
      };
      if (version !== generation.current) return;
      setThreads(value.items);
    }
  }, [send, selected]);
  useEffect(() => {
    const initial = setTimeout(
      () => void load().catch((e) => setError(e.message)),
      0
    );
    const timer = setInterval(
      () => void load().catch((e) => setError(e.message)),
      5000
    );
    return () => {
      invalidate();
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [load, invalidate]);
  async function open(e: React.FormEvent) {
    e.preventDefault();
    try {
      const row = (await send("/api/community/me/conversations", "POST", {
        username: username.trim().replace(/^@/, ""),
      })) as { id: string };
      openThread(row.id);
      setFolder('inbox');
      setUsername("");
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function write(e: React.FormEvent) {
    e.preventDefault();
    if (
      (!text.trim() && !attachment) ||
      sending ||
      !page ||
      page.canSend === false
    )
      return;
    const thread = selected;
    setSending(true);
    try {
      const data =
        pending.current?.text === text.trim() &&
        pending.current?.videoId === attachment?.id
          ? pending.current
          : {
              text: text.trim(),
              clientId: crypto.randomUUID(),
              ...(attachment ? { videoId: attachment.id } : {}),
            };
      pending.current = data;
      await send(
        `/api/community/conversations/${selected}/messages`,
        "POST",
        data
      );
      if (active.current !== thread) return;
      pending.current = null;
      setText("");
      setAttachment(null);
      setError("");
      await load();
    } catch (e) {
      if (active.current === thread) setError((e as Error).message);
    } finally {
      setSending(false);
    }
  }
  async function decide(accept: boolean) {
    if (sending) return;
    const thread = selected;
    setSending(true);
    try {
      await send(`/api/community/conversations/${thread}/request`, "PUT", {
        accept,
      });
      if (active.current !== thread) return;
      if (accept) { setFolder('inbox'); await load(); }
      else openThread("");
      setError("");
    } catch (failure) {
      if (active.current === thread) setError((failure as Error).message);
    } finally {
      setSending(false);
    }
  }
  const displayed = threads.filter((thread) =>
    folder === "requests" ? thread.incomingRequest : !thread.incomingRequest
  );
  return (
    <section className="space-messages">
      <header>
        {selected && (
          <button className="quiet" onClick={() => openThread("")}>
            ← Retour
          </button>
        )}
        <h2>{page?.peer.displayName || "Messages"}</h2>
      </header>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {selected ? (
        <>
          {page?.status === "pending" && (
            <div className="notice">
              <p>
                {page.incomingRequest
                  ? "Acceptez cette demande pour répondre. Le message reste non lu avant acceptation."
                  : "Un premier message est autorisé. Attendez ensuite l’acceptation du destinataire."}
              </p>
              {page.incomingRequest && (
                <div className="creator-actions">
                  <button
                    className="button"
                    disabled={sending}
                    onClick={() => void decide(true)}
                  >
                    Accepter la demande
                  </button>
                  <button
                    className="quiet"
                    disabled={sending}
                    onClick={() => void decide(false)}
                  >
                    Refuser la demande
                  </button>
                </div>
              )}
            </div>
          )}
          {page?.status === "declined" && (
            <p>Cette conversation n’est pas disponible.</p>
          )}
          {page?.nextCursor && (
            <button
              className="quiet"
              onClick={() =>
                void send(
                  `/api/community/conversations/${selected}/messages?before=${page.nextCursor}`
                )
                  .then((value) => {
                    const older = value as Page;
                    if (active.current !== selected) return;
                    olderLoaded.current = true;
                    setPage((current) =>
                      current
                        ? {
                            ...current,
                            items: [...older.items, ...current.items],
                            nextCursor: older.nextCursor,
                          }
                        : current
                    );
                  })
                  .catch((e) => setError(e.message))
              }
            >
              Messages précédents
            </button>
          )}
          <div className="space-chat">
            {page?.items.map((m) => (
              <div
                key={m.id}
                className={
                  "space-bubble " + (m.senderId === page.me ? "own" : "")
                }
              >
                <p>{m.text}</p>
                {m.video &&
                  (m.video.available ? (
                    <VideoLink id={m.video.id} className="quiet">
                      Regarder « {m.video.title} »
                    </VideoLink>
                  ) : (
                    <p className="muted">Vidéo indisponible</p>
                  ))}
                <small>
                  {new Date(m.createdAt).toLocaleTimeString("fr-FR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </small>
              </div>
            ))}
            {page && !page.items.length && (
              <p className="empty">Commencez la conversation.</p>
            )}
          </div>
          {!!page && page.canSend !== false && (
            <div className="message-composer">
              {attachment && (
                <div className="notice">
                  <p>Vidéo jointe : {attachment.title}</p>
                  <button className="quiet" onClick={() => setAttachment(null)}>
                    Retirer la vidéo jointe
                  </button>
                </div>
              )}
              <form onSubmit={write} className="space-write">
                <button
                  type="button"
                  className="quiet"
                  aria-label="Ajouter une vidéo"
                  onClick={() => setPicking(true)}
                >
                  Vidéo
                </button>
                <textarea
                  aria-label="Votre message"
                  maxLength={2000}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Votre message…"
                />
                <button
                  className="button"
                  disabled={sending || (!text.trim() && !attachment)}
                >
                  Envoyer
                </button>
              </form>
            </div>
          )}
        </>
      ) : (
        <>
          <div
            className="creator-actions"
            role="group"
            aria-label="Boîte de messages"
          >
            {(["inbox", "requests"] as const).map((value) => (
              <button
                className="quiet"
                key={value}
                aria-pressed={folder === value}
                onClick={() => setFolder(value)}
              >
                {value === "inbox"
                  ? "Conversations"
                  : "Demandes · " +
                    threads.filter((thread) => thread.incomingRequest).length}
              </button>
            ))}
          </div>
          <form onSubmit={open} className="space-write">
            <input
              aria-label="Pseudonyme du destinataire"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Écrire à @pseudonyme"
            />
            <button className="button">Ouvrir</button>
          </form>
          {displayed.map((t) => (
            <button
              className="space-person"
              key={t.id}
              onClick={() => openThread(t.id)}
            >
              <strong>
                {t.peer.displayName}
                {t.unread > 0 ? " · " + t.unread + " non lu(s)" : ""}
              </strong>
              <small>
                {t.status === "pending" && !t.incomingRequest
                  ? "Demande envoyée · "
                  : ""}
                {t.last?.text || "Nouvelle conversation"}
              </small>
            </button>
          ))}
          {!displayed.length && (
            <p className="empty">
              {folder === "requests"
                ? "Aucune demande de message."
                : "Vos conversations privées apparaîtront ici."}
            </p>
          )}
        </>
      )}
      {picking && (
        <VideoPicker
          send={send}
          close={() => setPicking(false)}
          choose={(video) => {
            setAttachment(video);
            setPicking(false);
          }}
        />
      )}
    </section>
  );
}
