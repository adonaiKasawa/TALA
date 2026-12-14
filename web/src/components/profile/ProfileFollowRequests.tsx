"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Dialog } from "../ui/Dialog";
import type { Send } from "../types";
import { profileError } from "./contracts";
type FollowRequest = {
  from: { id: string; username: string; displayName: string };
  createdAt: string;
};
export function ProfileFollowRequests({
  send,
  close,
  changed,
}: {
  send: Send;
  close: () => void;
  changed: () => Promise<unknown>;
}) {
  const [requests, setRequests] = useState<FollowRequest[] | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    void send("/api/community/me/follow-requests")
      .then((value) => {
        if (active) {
          setRequests(value as FollowRequest[]);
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
  async function decide(person: FollowRequest["from"], accept: boolean) {
    if (busy) return;
    setBusy(person.id);
    setError("");
    setNotice("");
    try {
      await send("/api/community/me/follow-requests/" + person.id, "PUT", {
        accept,
      });
      setRequests(
        (previous) =>
          previous?.filter((request) => request.from.id !== person.id) || [],
      );
      setNotice(
        accept
          ? person.displayName +
              " peut maintenant consulter vos publications privées."
          : "Demande de " + person.displayName + " refusée.",
      );
      await changed().catch(() => undefined);
    } catch (failure) {
      setError(profileError(failure));
    } finally {
      setBusy("");
    }
  }
  return (
    <Dialog
      title="Demandes d’abonnement"
      close={() => {
        if (!busy) close();
      }}
    >
      <p className="tala-profile-note">
        Accepter une demande autorise cette personne à voir vos publications
        privées. Refuser ne lui donne aucun accès.
      </p>
      {error && (
        <div className="notice error" role="alert">
          <p>{error}</p>
          {!requests && (
            <button
              className="quiet"
              onClick={() => {
                setError("");
                setAttempt((value) => value + 1);
              }}
            >
              Réessayer
            </button>
          )}
        </div>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {!requests && !error ? (
        <p role="status">Chargement des demandes…</p>
      ) : requests?.length ? (
        <ul className="tala-profile-people">
          {requests.map(({ from }) => (
            <li key={from.id}>
              <Link
                href={"/profil/" + encodeURIComponent(from.username)}
                onClick={close}
              >
                <span className="tala-profile-person-avatar" aria-hidden="true">
                  {from.displayName.slice(0, 1)}
                </span>
                <span>
                  <strong>{from.displayName}</strong>
                  <small>@{from.username}</small>
                </span>
              </Link>
              <div className="tala-profile-person-actions">
                <button
                  className="button secondary"
                  disabled={!!busy}
                  aria-label={"Refuser la demande de " + from.displayName}
                  onClick={() => void decide(from, false)}
                >
                  Refuser
                </button>
                <button
                  className="button"
                  disabled={!!busy}
                  aria-label={"Accepter la demande de " + from.displayName}
                  onClick={() => void decide(from, true)}
                >
                  {busy === from.id ? "Traitement…" : "Accepter"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        requests && (
          <div className="tala-profile-empty">
            <h3>Aucune demande en attente</h3>
            <p>Les nouvelles demandes d’abonnement apparaîtront ici.</p>
          </div>
        )
      )}
    </Dialog>
  );
}
