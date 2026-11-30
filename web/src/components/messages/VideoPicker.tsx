"use client";
import { useEffect, useRef, useState } from "react";
import type { Send } from "../types";
export type SharedVideo = { id: string; title: string; kind: string };
export function VideoPicker({
  send,
  choose,
  close,
}: {
  send: Send;
  choose: (video: SharedVideo) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState(""),
    [kind, setKind] = useState("short"),
    [items, setItems] = useState<SharedVideo[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      setItems([]);
      setLoading(true);
      setError("");
      const search = query.trim().length >= 2;
      send(
        search
          ? "/api/community/search?q=" + encodeURIComponent(query.trim())
          : "/api/community/feed?kind=" + kind
      )
        .then((value) => {
          if (alive) {
            const page = value as {
              videos?: SharedVideo[];
              items?: SharedVideo[];
            };
            setItems((search ? page.videos : page.items) || []);
          }
        })
        .catch((failure) => {
          if (alive) setError(failure.message);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [send, query, kind]);
  return (
    <dialog
      ref={dialog}
      className="message-video-picker"
      aria-labelledby="share-video-title"
      onCancel={close}
      onClose={close}
    >
      <h3 id="share-video-title">Partager une vidéo</h3>
      <button className="quiet" onClick={close}>
        Fermer
      </button>
      <label>
        Rechercher une vidéo
        <input
          type="search"
          value={query}
          maxLength={80}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {!query.trim() && (
        <div className="message-formats">
          {[
            ["short", "Shorts"],
            ["long", "Vidéos longues"],
          ].map(([value, label]) => (
            <button
              className="quiet"
              key={value}
              aria-pressed={kind === value}
              onClick={() => setKind(value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {loading && <p role="status">Recherche…</p>}
      {error && <p role="alert">{error}</p>}
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <button
              className="space-person"
              onClick={() => choose(item)}
              aria-label={"Joindre « " + item.title + " »"}
            >
              {item.title}
            </button>
          </li>
        ))}
      </ul>
      {!loading && !error && !items.length && (
        <p>Aucune vidéo disponible. Essayez une autre recherche.</p>
      )}
    </dialog>
  );
}
