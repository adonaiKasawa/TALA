"use client";
import { profileError } from "./contracts";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Dialog } from "../ui/Dialog";
import type { Send } from "../types";
import type { ProfileList } from "./contracts";
import { ProfileFollowRequests } from "./ProfileFollowRequests";
export function ProfileConnections({
  username,
  kind,
  send,
  close,
  owner = false,
  changed,
}: {
  username: string;
  kind: "followers" | "following";
  send: Send;
  close: () => void;
  owner?: boolean;
  changed?: () => Promise<unknown>;
}) {
  const [data, setData] = useState<ProfileList | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [requests, setRequests] = useState(false),
    [removing, setRemoving] = useState<ProfileList["items"][number] | null>(
      null,
    ),
    [busy, setBusy] = useState(false),
    [actionError, setActionError] = useState(""),
    [notice, setNotice] = useState("");
  async function remove() {
    if (!removing?.id || busy) return;
    setBusy(true);
    setActionError("");
    try {
      await send("/api/community/me/followers/" + removing.id, "DELETE");
      setData((previous) =>
        previous
          ? {
              ...previous,
              total: Math.max(0, previous.total - 1),
              items: previous.items.filter(
                (person) => person.id !== removing.id,
              ),
            }
          : null,
      );
      setNotice(removing.displayName + " a été retiré de vos abonnés.");
      setRemoving(null);
      await changed?.().catch(() => undefined);
    } catch (failure) {
      setActionError(profileError(failure));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    void send(
      "/api/community/creators/" + encodeURIComponent(username) + "/" + kind,
    )
      .then((value) => {
        if (active) {
          setData(value as ProfileList);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(profileError(failure));
      });
    return () => {
      active = false;
    };
  }, [username, kind, send, attempt]);
  return (
    <Dialog
      title={kind === "followers" ? "Abonnés" : "Abonnements"}
      close={close}
    >
      {owner && kind === "followers" && (
        <button className="button secondary" onClick={() => setRequests(true)}>
          Demandes d’abonnement
        </button>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <p className="tala-profile-note">
        {owner && kind === "followers" ? (
          "Retirer un abonné révoque son accès à vos publications privées. Il pourra demander à vous suivre de nouveau."
        ) : (
          <>
            Seuls les profils accessibles sont affichés. Les comptes privés
            peuvent être masqués.
          </>
        )}
      </p>
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <button
            className="button secondary"
            onClick={() => {
              setError("");
              setData(null);
              setAttempt((v) => v + 1);
            }}
          >
            Réessayer
          </button>
        </div>
      ) : !data ? (
        <p role="status">Chargement des profils…</p>
      ) : data.items.length ? (
        <ul className="tala-profile-people">
          {data.items.map((person) => (
            <li key={person.username}>
              <Link
                href={"/profil/" + encodeURIComponent(person.username)}
                onClick={close}
              >
                <span className="tala-profile-person-avatar" aria-hidden="true">
                  {person.displayName.slice(0, 1)}
                </span>
                <span>
                  <strong>{person.displayName}</strong>
                  <small>@{person.username}</small>
                </span>
                <span aria-hidden="true">›</span>
              </Link>
              {owner && kind === "followers" && person.id && (
                <button
                  className="quiet tala-profile-person-remove"
                  aria-label={
                    "Retirer " + person.displayName + " de vos abonnés"
                  }
                  onClick={() => {
                    setActionError("");
                    setRemoving(person);
                  }}
                >
                  Retirer
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="tala-profile-empty">
          Aucun profil accessible à afficher.
        </p>
      )}
      {requests && (
        <ProfileFollowRequests
          send={send}
          close={() => setRequests(false)}
          changed={async () => {
            setData(null);
            setAttempt((value) => value + 1);
            await changed?.();
          }}
        />
      )}
      {removing && (
        <Dialog
          title="Retirer cet abonné ?"
          close={() => {
            if (!busy) setRemoving(null);
          }}
        >
          <p>
            {removing.displayName} ne suivra plus votre profil. Si votre compte
            est privé, cette personne ne pourra plus voir vos publications sans
            une nouvelle approbation.
          </p>
          <div className="tala-profile-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setRemoving(null)}
            >
              Annuler
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={() => void remove()}
            >
              {busy ? "Retrait…" : "Confirmer le retrait"}
            </button>
          </div>
          {actionError && (
            <p className="notice error" role="alert">
              {actionError}
            </p>
          )}
        </Dialog>
      )}
    </Dialog>
  );
}
