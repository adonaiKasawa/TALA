"use client";
import { profileError } from "./contracts";
import { useEffect, useState } from "react";
import { Dialog } from "../ui/Dialog";
import { VideoPicker, type SharedVideo } from "../messages/VideoPicker";
import { ProfileGrid } from "./ProfileGrid";
import type { ProfileItem } from "./contracts";
import type { Send } from "../types";
export function CollectionDetail({
  collection,
  send,
  close,
  changed,
}: {
  collection: { id: string; name: string };
  send: Send;
  close: () => void;
  changed: () => void;
}) {
  const [data, setData] = useState<{
      name: string;
      items: ProfileItem[];
    } | null>(null),
    [error, setError] = useState(""),
    [name, setName] = useState(collection.name),
    [busy, setBusy] = useState(false),
    [attempt, setAttempt] = useState(0),
    [picker, setPicker] = useState(false),
    [confirm, setConfirm] = useState(false),
    [removing, setRemoving] = useState<ProfileItem | null>(null);
  const path = "/api/community/me/collections/" + collection.id;
  useEffect(() => {
    let active = true;
    void send(path)
      .then((value) => {
        if (active) {
          setData(value as { name: string; items: ProfileItem[] });
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(profileError(failure));
      });
    return () => {
      active = false;
    };
  }, [send, path, attempt]);
  async function action(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await work();
      setAttempt((v) => v + 1);
      changed();
    } catch (failure) {
      setError(profileError(failure));
    } finally {
      setBusy(false);
    }
  }
  function add(video: SharedVideo) {
    setPicker(false);
    void action(async () => {
      await send(path + "/videos/" + video.id, "PUT");
    });
  }
  return (
    <>
      <Dialog
        title={data?.name || collection.name}
        close={() => {
          if (!busy) close();
        }}
      >
        <p className="tala-profile-note">
          Cette collection est visible uniquement par vous.
        </p>
        {error && (
          <p className="notice error" role="alert">
            {error}
            <button className="quiet" onClick={() => setAttempt((v) => v + 1)}>
              Réessayer
            </button>
          </p>
        )}
        <form
          className="tala-profile-collection-rename"
          onSubmit={(event) => {
            event.preventDefault();
            void action(async () => {
              await send(path, "PATCH", { name: name.trim() });
            });
          }}
        >
          <label className="tala-profile-copy">
            Nom
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              required
              disabled={busy}
            />
          </label>
          <button
            className="quiet"
            disabled={
              busy ||
              !name.trim() ||
              name.trim() === (data?.name || collection.name)
            }
          >
            Renommer
          </button>
        </form>
        <div className="tala-profile-actions">
          <button
            className="button secondary"
            onClick={() => setPicker(true)}
            disabled={busy}
          >
            Ajouter une vidéo
          </button>
          <button
            className="quiet"
            onClick={() => setConfirm(true)}
            disabled={busy}
          >
            Supprimer la collection
          </button>
        </div>
        {!data && !error && <p role="status">Chargement des vidéos…</p>}
        {data && !data.items.length && (
          <p className="tala-profile-empty">
            Aucune vidéo dans cette collection. Ajoutez-en une pour commencer.
          </p>
        )}
        {data && (
          <ProfileGrid items={data.items} send={send} manage={setRemoving} />
        )}
      </Dialog>
      {picker && (
        <VideoPicker send={send} choose={add} close={() => setPicker(false)} />
      )}{" "}
      {confirm && (
        <Dialog
          title="Supprimer cette collection ?"
          close={() => {
            if (!busy) setConfirm(false);
          }}
        >
          <p>
            Les vidéos ne seront pas supprimées. Seule cette collection privée
            sera retirée.
          </p>
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              void action(async () => {
                await send(path, "DELETE");
                setConfirm(false);
                close();
              })
            }
          >
            Supprimer la collection
          </button>
          <button
            className="quiet"
            disabled={busy}
            onClick={() => setConfirm(false)}
          >
            Conserver
          </button>
        </Dialog>
      )}
      {removing && (
        <Dialog
          title="Retirer de la collection ?"
          close={() => setRemoving(null)}
        >
          <p>{removing.title}</p>
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              void action(async () => {
                await send(path + "/videos/" + removing.id, "DELETE");
                setRemoving(null);
              })
            }
          >
            Retirer cette vidéo
          </button>
          <button
            className="quiet"
            onClick={() => setRemoving(null)}
            disabled={busy}
          >
            Conserver
          </button>
        </Dialog>
      )}
    </>
  );
}
