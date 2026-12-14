"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useOnline } from "./inbox/useOnline";
import type { Send } from "./types";
import { VideoPicker, type SharedVideo } from "./messages/VideoPicker";
import { VideoLink } from "./navigation/VideoNavigation";
import "./messages/messages.css";
export { WebVideoGrid } from "./VideoGrid";
export type { Item } from "./VideoGrid";
export { ProfileHome } from "./profile/ProfileHome";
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
export function WebMessages({
  send,
  query = "",
  unreadOnly = false,
  active: visible = true,
  onConversationOpen,
  requestsOpen = 0,
}: {
  send: Send;
  query?: string;
  unreadOnly?: boolean;
  active?: boolean;
  onConversationOpen?: () => void;
  requestsOpen?: number;
}) {
  const online = useOnline();
  const [loading, setLoading] = useState(true);
  const readMark = useRef("");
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
  useEffect(() => {
    if (!requestsOpen) return;
    const timer = setTimeout(() => {
      setFolder("requests");
      setSelected("");
      active.current = "";
      generation.current++;
    }, 0);
    return () => clearTimeout(timer);
  }, [requestsOpen]);
  function openThread(id: string) {
    generation.current++;
    active.current = id;
    setPage(null);
    setText("");
    setAttachment(null);
    pending.current = null;
    olderLoaded.current = false;
    setSelected(id);
    if (id) onConversationOpen?.();
  }
  const load = useCallback(async () => {
    const version = ++generation.current;
    if (selected && !query.trim()) {
      const value = (await send(
        `/api/community/conversations/${selected}/messages`,
      )) as Page;
      if (active.current !== selected || version !== generation.current) return;
      setPage((current) =>
        current && olderLoaded.current
          ? {
              ...value,
              nextCursor: current.nextCursor,
              items: [
                ...current.items.filter(
                  (old) => !value.items.some((v) => v.id === old.id),
                ),
                ...value.items,
              ],
            }
          : value,
      );
      if (!value.status || value.status === "accepted") {
        const signature = selected + ":" + (value.items.at(-1)?.id || "empty");
        if (readMark.current !== signature) {
          await send(`/api/community/conversations/${selected}/read`, "PUT");
          readMark.current = signature;
          window.dispatchEvent(new Event("tala-inbox-changed"));
        }
      }
    } else {
      const filters = new URLSearchParams();
      if (query.trim()) filters.set("q", query.trim());
      if (unreadOnly) filters.set("unreadOnly", "true");
      const value = (await send(
        "/api/community/me/conversations" + (filters.size ? "?" + filters : ""),
      )) as {
        items: Thread[];
      };
      if (version !== generation.current) return;
      setThreads(value.items);
    }
    setLoading(false);
    setError("");
  }, [send, selected, query, unreadOnly]);
  useEffect(() => {
    if (!visible) return;
    const refresh = () => {
      if (document.visibilityState === "visible" && navigator.onLine)
        void load().catch((e) => {
          setError(e.message);
          setLoading(false);
        });
    };
    const initial = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 10000);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      invalidate();
      clearTimeout(initial);
      clearInterval(timer);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load, invalidate, visible]);
  useEffect(() => {
    const to = new URLSearchParams(window.location.search).get("to");
    if (to && /^[a-zA-Z0-9_]{3,30}$/.test(to)) {
      const timer = setTimeout(() => setUsername(to), 0);
      return () => clearTimeout(timer);
    }
  }, []);
  async function open(e: React.FormEvent) {
    e.preventDefault();
    try {
      const row = (await send("/api/community/me/conversations", "POST", {
        username: username.trim().replace(/^@/, ""),
      })) as { id: string };
      openThread(row.id);
      setFolder("inbox");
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
        data,
      );
      window.dispatchEvent(new Event("tala-inbox-changed"));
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
      window.dispatchEvent(new Event("tala-inbox-changed"));
      if (accept) {
        setFolder("inbox");
        await load();
      } else openThread("");
      setError("");
    } catch (failure) {
      if (active.current === thread) setError((failure as Error).message);
    } finally {
      setSending(false);
    }
  }
  const displayingThread = !!selected && !query.trim();
  const displayed = threads.filter((thread) =>
    folder === "requests" ? thread.incomingRequest : !thread.incomingRequest,
  );
  return (
    <section className="space-messages">
      <header>
        {displayingThread && (
          <button className="quiet" onClick={() => openThread("")}>
            ← Retour
          </button>
        )}
        <h2>
          {displayingThread
            ? page?.peer.displayName || "Conversation"
            : "Messages"}
        </h2>
      </header>
      {error && (
        <div role="alert" className="notice error">
          <p>{error}</p>
          <button
            className="quiet"
            onClick={() => {
              setLoading(true);
              void load().catch((e) => {
                setError(e.message);
                setLoading(false);
              });
            }}
          >
            Réessayer les messages
          </button>
        </div>
      )}
      {loading && online && !page && !threads.length && (
        <p role="status">Chargement des conversations…</p>
      )}
      {displayingThread ? (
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
                  `/api/community/conversations/${selected}/messages?before=${page.nextCursor}`,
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
                        : current,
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
                  disabled={sending || !online || (!text.trim() && !attachment)}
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
              <span className="inbox-peer-avatar" aria-hidden="true">
                {t.peer.displayName[0]?.toUpperCase()}
              </span>
              <span className="inbox-peer-copy">
                <strong>
                  {t.peer.displayName}
                  {t.unread > 0 ? " · " + t.unread + " non lu(s)" : ""}
                </strong>
                <small>
                  {t.status === "pending" && !t.incomingRequest
                    ? "Demande envoyée · "
                    : ""}
                  {t.last?.text ||
                    (t.last?.video
                      ? "Vidéo partagée"
                      : "Nouvelle conversation")}
                </small>
              </span>
              <span className="inbox-peer-meta">
                {t.last && (
                  <time dateTime={t.last.createdAt}>
                    {new Date(t.last.createdAt).toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "short",
                    })}
                  </time>
                )}
                {t.unread > 0 && (
                  <span className="inbox-unread">
                    {t.unread > 99 ? "99+" : t.unread}
                  </span>
                )}
              </span>
            </button>
          ))}
          {!loading && !error && !displayed.length && (
            <p className="empty">
              {folder === "requests"
                ? "Aucune demande de message."
                : query.trim()
                  ? "Aucune conversation ne correspond à cette recherche."
                  : unreadOnly
                    ? "Aucun message non lu."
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
