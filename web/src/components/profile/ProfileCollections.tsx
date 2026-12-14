"use client";
import { profileError } from "./contracts";
import { useEffect, useState } from "react";
import { Icon } from "../Icon";
import type { Send } from "../types";
import { Dialog } from "../ui/Dialog";
import { CollectionDetail } from "./CollectionDetail";
type Collection = { id: string; name: string };
export function ProfileCollections({ send }: { send: Send }) {
  const [items, setItems] = useState<Collection[] | null>(null),
    [error, setError] = useState(""),
    [name, setName] = useState(""),
    [busy, setBusy] = useState(false),
    [attempt, setAttempt] = useState(0),
    [selected, setSelected] = useState<Collection | null>(null),
    [create, setCreate] = useState(false);
  useEffect(() => {
    let active = true;
    void send("/api/community/me/collections")
      .then((value) => {
        if (active) {
          setItems(value as Collection[]);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(profileError(failure));
      });
    return () => {
      active = false;
    };
  }, [send, attempt]);
  return (
    <section
      className="tala-profile-collections"
      aria-label="Collections privées"
    >
      <div className="tala-profile-section-heading">
        <div>
          <h3>Vos collections</h3>
          <p className="tala-profile-note">
            Privées. Regroupez les vidéos que vous souhaitez retrouver.
          </p>
        </div>
        <button type="button" className="quiet" onClick={() => setCreate(true)}>
          <Icon name="plus" size={18} />
          Créer
        </button>
      </div>
      {error && (
        <div className="notice error" role="alert">
          <p>{error}</p>
          <button
            className="quiet"
            onClick={() => {
              setError("");
              setAttempt((v) => v + 1);
            }}
          >
            Réessayer
          </button>
        </div>
      )}
      {!items && !error && <p role="status">Chargement de vos collections…</p>}
      {items && !items.length && (
        <div className="tala-profile-empty">
          <Icon name="bookmark" size={28} />
          <h3>À garder, à votre façon</h3>
          <p>Créez une collection, puis ajoutez-y des vidéos.</p>
          <button className="button secondary" onClick={() => setCreate(true)}>
            Créer une collection
          </button>
        </div>
      )}
      {!!items?.length && (
        <ul className="tala-profile-collection-list">
          {items.map((item) => (
            <li key={item.id}>
              <button onClick={() => setSelected(item)}>
                <span
                  className="tala-profile-collection-cover"
                  aria-hidden="true"
                >
                  <Icon name="bookmark" size={28} />
                </span>
                <strong>{item.name}</strong>
                <span className="tala-profile-note">Collection privée</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {create && (
        <Dialog
          title="Créer une collection"
          close={() => {
            if (!busy) setCreate(false);
          }}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy) return;
              setBusy(true);
              try {
                await send("/api/community/me/collections", "POST", {
                  name: name.trim(),
                });
                setName("");
                setCreate(false);
                setAttempt((v) => v + 1);
              } catch (failure) {
                setError(profileError(failure));
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="tala-profile-copy">
              Nom de la collection
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                required
                autoFocus
                disabled={busy}
              />
            </label>
            <button className="button" disabled={busy || !name.trim()}>
              {busy ? "Création…" : "Créer la collection"}
            </button>
            {error && (
              <p className="notice error" role="alert">
                {error}
              </p>
            )}
          </form>
        </Dialog>
      )}
      {selected && (
        <CollectionDetail
          collection={selected}
          send={send}
          close={() => setSelected(null)}
          changed={() => setAttempt((v) => v + 1)}
        />
      )}
    </section>
  );
}
