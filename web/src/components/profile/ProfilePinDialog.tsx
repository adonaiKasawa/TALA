"use client";
import { profileError } from "./contracts";
import { useState } from "react";
import Link from "next/link";
import { Dialog } from "../ui/Dialog";
import type { Send } from "../types";
import type { ProfileItem } from "./contracts";
export function ProfilePinDialog({
  item,
  pinned,
  send,
  close,
  changed,
}: {
  item: ProfileItem;
  pinned: ProfileItem[];
  send: Send;
  close: () => void;
  changed: () => Promise<unknown>;
}) {
  const [rank, setRank] = useState(
      item.pinnedRank ||
        [1, 2, 3].find(
          (value) => !pinned.some((video) => video.pinnedRank === value),
        ) ||
        1,
    ),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function save(next: number | null) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await send("/api/community/videos/" + item.id + "/pin", "PUT", {
        rank: next,
      });
      await changed();
      close();
    } catch (failure) {
      setError(profileError(failure));
    } finally {
      setBusy(false);
    }
  }
  const existing = pinned.find(
    (video) => video.pinnedRank === rank && video.id !== item.id,
  );
  return (
    <Dialog
      title="Publication"
      close={() => {
        if (!busy) close();
      }}
    >
      <h3>{item.title}</h3>
      <div className="tala-profile-actions">
        <Link className="button secondary" href={"/regarder/" + item.id}>
          Ouvrir la vidéo
        </Link>
        <Link className="quiet" href="/compte?onglet=creator">
          Gérer dans le studio
        </Link>
      </div>
      {item.status && item.status !== "published" ? (
        <p className="tala-profile-note">
          Publiez cette vidéo avant de l’épingler sur votre profil.
        </p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save(rank);
          }}
        >
          <p>
            Placez cette vidéo en tête de votre profil. Vous pouvez épingler
            jusqu’à trois publications.
          </p>
          <label className="tala-profile-copy">
            Position
            <select
              value={rank}
              onChange={(event) => setRank(Number(event.target.value))}
              disabled={busy}
            >
              {[1, 2, 3].map((value) => (
                <option key={value} value={value}>
                  {value === 1
                    ? "Première"
                    : value === 2
                      ? "Deuxième"
                      : "Troisième"}{" "}
                  position
                </option>
              ))}
            </select>
          </label>
          {existing && (
            <p>
              La publication « {existing.title} » ne sera plus épinglée à cette
              position.
            </p>
          )}
          <button className="button" disabled={busy}>
            {busy ? "Enregistrement…" : "Épingler la publication"}
          </button>
          {item.pinnedRank != null && (
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={() => void save(null)}
            >
              Retirer l’épingle
            </button>
          )}
        </form>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}
