"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Send } from "../types";
type Comment = {
  id: string;
  text: string;
  parentId: string | null;
  pinned: boolean;
  restricted: boolean;
  own: boolean;
  createdAt: string;
  replies: number;
  video: { id: string; title: string };
  author: { username: string; displayName: string };
};
type Page = { items: Comment[]; nextCursor: string | null };
export function CreatorComments({
  send,
  close,
}: {
  send: Send;
  close: () => void;
}) {
  const [filter, setFilter] = useState("all"),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState("");
  const [page, setPage] = useState<Page | null>(null),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [confirmation, setConfirmation] = useState<{
    comment: Comment;
    action: "delete" | "restrict";
  } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    version = useRef(0),
    pending = useRef(false);
  const invalidate = useCallback(() => {
    version.current++;
  }, []);
  const load = useCallback(
    async (cursor?: string) => {
      const ticket = ++version.current;
      setLoading(true);
      try {
        const value = (await send(
          `/api/community/me/creator/comments?filter=${filter}&q=${encodeURIComponent(
            search
          )}${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`
        )) as Page;
        if (ticket !== version.current) return;
        setPage((old) =>
          cursor && old
            ? {
                ...value,
                items: [
                  ...old.items,
                  ...value.items.filter(
                    (item) => !old.items.some((row) => row.id === item.id)
                  ),
                ],
              }
            : value
        );
        setError("");
      } catch (failure) {
        if (ticket === version.current) setError((failure as Error).message);
      } finally {
        if (ticket === version.current) setLoading(false);
      }
    },
    [filter, search, send]
  );
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(null);
      void load();
    }, 0);
    return () => {
      clearTimeout(timer);
      invalidate();
    };
  }, [load, invalidate]);
  useEffect(() => {
    if (confirmation) dialog.current?.showModal();
    else dialog.current?.close();
  }, [confirmation]);
  async function act(comment: Comment, action: "pin" | "delete" | "restrict") {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice("");
    setError("");
    const ticket = version.current;
    try {
      if (action === "restrict")
        await send(
          "/api/community/creators/" +
            encodeURIComponent(comment.author.username) +
            "/relations/restrict",
          comment.restricted ? "DELETE" : "PUT"
        );
      else
        await send(
          "/api/community/me/creator/comments/" + comment.id,
          action === "delete" ? "DELETE" : "PUT",
          action === "pin" ? { pinned: !comment.pinned } : undefined
        );
      if (ticket !== version.current) return;
      setConfirmation(null);
      setNotice(
        action === "delete"
          ? "Commentaire supprimé."
          : "Modification enregistrée."
      );
      await load();
    } catch (failure) {
      if (ticket === version.current) setError((failure as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className="creator-dashboard"
      aria-label="Modération de mes commentaires"
    >
      <button className="quiet" onClick={close}>
        Retour à l’espace créateur
      </button>
      <header>
        <h2>Vos commentaires</h2>
        <p>
          Gérez les échanges sous vos vidéos. Une épingle reste soumise aux
          règles de visibilité.
        </p>
      </header>
      <div
        className="creator-filters"
        role="group"
        aria-label="Filtrer les commentaires"
      >
        {[
          ["all", "Tous"],
          ["pinned", "Épinglés"],
          ["restricted", "Auteurs restreints"],
        ].map(([value, label]) => (
          <button
            key={value}
            aria-pressed={filter === value}
            disabled={busy}
            onClick={() => setFilter(value)}
          >
            {label}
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
          Rechercher un commentaire
          <input
            value={query}
            maxLength={80}
            onChange={(event) => setQuery(event.target.value)}
            type="search"
          />
        </label>
        <button className="button secondary" disabled={busy}>
          Rechercher
        </button>
      </form>
      <button
        className="quiet"
        disabled={loading || busy}
        onClick={() => void load()}
      >
        Actualiser les commentaires
      </button>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {loading && <p role="status">Chargement…</p>}
      <ul className="creator-comment-list">
        {page?.items.map((item) => (
          <li key={item.id}>
            <p className="muted">{item.video.title}</p>
            <strong>@{item.author.username}</strong>
            <p className="creator-comment-text">{item.text}</p>
            <small>
              {item.parentId ? "Réponse · " : ""}
              {new Date(item.createdAt).toLocaleDateString("fr-FR")}
              {item.pinned ? " · Épinglé" : ""}
              {item.restricted ? " · Auteur restreint" : ""}
            </small>
            <div className="creator-actions">
              <button
                className="quiet"
                disabled={busy}
                onClick={() => void act(item, "pin")}
              >
                {item.pinned ? "Désépingler" : "Épingler"}
              </button>
              <button
                className="quiet"
                disabled={busy}
                onClick={() =>
                  setConfirmation({ comment: item, action: "delete" })
                }
              >
                Supprimer le commentaire
              </button>
              {!item.own && (
                <button
                  className="quiet"
                  disabled={busy}
                  onClick={() =>
                    setConfirmation({ comment: item, action: "restrict" })
                  }
                >
                  {item.restricted
                    ? "Retirer la restriction"
                    : "Restreindre cet auteur"}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {!loading && !error && !page?.items.length && (
        <p>Aucun commentaire dans cette sélection.</p>
      )}
      {page?.nextCursor && (
        <button
          className="quiet"
          disabled={loading || busy}
          onClick={() => void load(page.nextCursor!)}
        >
          Voir plus de commentaires
        </button>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="creator-comment-confirmation"
        onCancel={(event) => {
          if (busy) event.preventDefault();
          else setConfirmation(null);
        }}
        onClose={() => { if (!dialog.current?.open) setConfirmation(null); }}
      >
        <h3 id="creator-comment-confirmation">
          {confirmation?.action === "delete"
            ? "Supprimer ce commentaire ?"
            : confirmation?.comment.restricted
            ? "Retirer la restriction ?"
            : "Restreindre cet auteur ?"}
        </h3>
        <p>
          {confirmation?.action === "delete"
            ? "Ses réponses seront également supprimées. Cette action est définitive."
            : "Ce réglage concerne tous ses commentaires sur vos vidéos et vos conversations privées."}
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="creator-actions">
          <button
            className="quiet"
            disabled={busy}
            onClick={() => setConfirmation(null)}
          >
            Annuler
          </button>
          <button
            className="button"
            disabled={busy}
            onClick={() => {
              if (confirmation)
                void act(confirmation.comment, confirmation.action);
            }}
          >
            Confirmer
          </button>
        </div>
      </dialog>
    </section>
  );
}
