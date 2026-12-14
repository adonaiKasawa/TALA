"use client";
import { profileError } from "./contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ProfileHeader } from "./ProfileHeader";
import { ProfileConnections } from "./ProfileConnections";
import { ProfileGrid } from "./ProfileGrid";
import { ProfilePublications } from "./ProfilePublications";
import { ProfileStories } from "./ProfileStories";
import { useProfileOverview } from "./useProfileOverview";
import type { Send, SessionView } from "../types";
import { Icon } from "../Icon";
import { Dialog } from "../ui/Dialog";
import "./profile.css";
export function PublicProfile({ username }: { username: string }) {
  const [session, setSession] = useState<SessionView | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [connections, setConnections] = useState<"followers" | "following" | null>(
      null,
    ),
    [block, setBlock] = useState(false),
    [blockedHere, setBlockedHere] = useState(false),
    [menu, setMenu] = useState(false);
  const csrf = useRef("");
  const send: Send = useCallback(async (path, method = "GET", body) => {
    const response = await fetch(path, {
      method,
      cache: "no-store",
      headers: {
        ...(method !== "GET" ? { "x-csrf-token": csrf.current } : {}),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const value = await response.json();
    if (!response.ok) throw new Error(value.message || "Profil indisponible.");
    return value;
  }, []);
  const {
    overview,
    error: loadingError,
    refresh,
    retry,
  } = useProfileOverview(username, send);
  useEffect(() => {
    let active = true;
    void fetch("/api/session", { cache: "no-store" })
      .then(async (response) => {
        if (response.ok) {
          const value = await response.json();
          if (active) {
            csrf.current = value.csrf || "";
            setSession(value);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  async function relation(kind: string, enabled: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await send(
        "/api/community/creators/" +
          encodeURIComponent(username) +
          "/relations/" +
          kind,
        enabled ? "PUT" : "DELETE",
      );
      if (kind === "block") {
        setBlockedHere(enabled);
        setBlock(false);
        setMenu(false);
      }
      if (!enabled || kind !== "block") await refresh();
    } catch (failure) {
      setError(profileError(failure));
    } finally {
      setBusy(false);
    }
  }
  if (blockedHere)
    return (
      <section className="tala-profile tala-profile-empty">
        <Icon name="user" size={32} />
        <h1>Profil bloqué</h1>
        <p>Ce compte ne peut plus interagir avec vous.</p>
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => void relation("block", false)}
        >
          Débloquer ce profil
        </button>
        <Link className="quiet" href="/recherche">
          Retourner à Explorer
        </Link>
      </section>
    );
  if (loadingError)
    return (
      <section className="tala-profile tala-profile-empty">
        <Icon name="user" size={32} />
        <h1>Profil indisponible</h1>
        <p>
          Ce profil n’est pas accessible, ou le service est momentanément
          indisponible.
        </p>
        <button className="button secondary" onClick={retry}>
          Réessayer
        </button>
        <Link className="quiet" href="/recherche">
          Explorer TALA
        </Link>
      </section>
    );
  if (!overview)
    return (
      <section
        className="tala-profile"
        role="status"
        aria-label="Chargement du profil"
      >
        <div className="tala-profile-header-skeleton">
          <span />
          <span />
        </div>
        <div className="tala-profile-grid-skeleton">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      </section>
    );
  const { profile, relation: state } = overview,
    following = state.following || state.followRequested;
  return (
    <section
      className="tala-profile"
      aria-label={"Profil de " + profile.displayName}
    >
      <h1 className="sr-only">Profil de {profile.displayName}</h1>
      <ProfileHeader
        profile={profile}
        counts={overview.counts}
        owner={overview.own}
        connections={setConnections}
      >
        {overview.own ? (
          <>
            <Link
              className="button secondary"
              href="/compte?onglet=profile&modifier=1"
            >
              Modifier le profil
            </Link>
            <Link className="button secondary" href="/compte?onglet=creator">
              Creator Studio
            </Link>
            <Link className="quiet" href="/compte?onglet=security">
              <Icon name="settings" size={18} />
              Paramètres
            </Link>
          </>
        ) : session?.profile ? (
          <>
            <button
              className={"button" + (following ? " secondary" : "")}
              disabled={busy}
              onClick={() => void relation("follow", !following)}
            >
              {busy
                ? "Mise à jour…"
                : state.followRequested
                  ? "Annuler la demande"
                  : state.following
                    ? "Abonné"
                    : "S’abonner"}
            </button>
            {overview.canMessage && (
              <Link
                className="button secondary"
                href={"/compte?onglet=inbox&to=" + encodeURIComponent(username)}
              >
                Message
              </Link>
            )}
            <button
              type="button"
              className="tala-profile-menu-trigger"
              aria-label="Options du profil"
              onClick={() => setMenu(true)}
            >
              <Icon name="more" size={20} />
            </button>
          </>
        ) : (
          <Link className="button" href={session ? "/compte" : "/auth/login"}>
            {session ? "Compléter mon profil" : "Se connecter pour suivre"}
          </Link>
        )}
      </ProfileHeader>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {!overview.canViewContent ? (
        <div className="tala-profile-private-state">
          <Icon name="user" size={32} />
          <h3>Ses histoires, à ses abonnés</h3>
          <p>
            Ce compte est privé. Envoyez une demande d’abonnement pour découvrir
            ses publications.
          </p>
          {state.followRequested && (
            <p className="tala-profile-note">Votre demande est en attente.</p>
          )}
        </div>
      ) : (
        <>
          <ProfileStories key={username} username={username} />
          {!!overview.pinned.length && (
            <section
              className="tala-profile-pinned"
              aria-label="Publications épinglées"
            >
              <h3>
                <Icon name="bookmark" size={16} />
                Épinglées
              </h3>
              <ProfileGrid items={overview.pinned} send={send} compact />
            </section>
          )}
          <ProfilePublications
            username={username}
            initialItems={overview.items}
            send={send}
          />
        </>
      )}
      {connections && (
        <ProfileConnections
          username={username}
          kind={connections}
          send={send}
          close={() => setConnections(null)}
        />
      )}{" "}
      {menu && (
        <Dialog title="Options du profil" close={() => setMenu(false)}>
          <button
            className="tala-profile-option"
            disabled={busy}
            onClick={() => void relation("mute", !state.muted)}
          >
            <Icon name="volume" size={20} />
            {state.muted
              ? "Réafficher ses publications"
              : "Masquer ses publications dans mon fil"}
          </button>
          <button
            className="tala-profile-option"
            disabled={busy}
            onClick={() => void relation("restrict", !state.restricted)}
          >
            <Icon name="comment" size={20} />
            {state.restricted
              ? "Retirer la restriction"
              : "Restreindre ses commentaires"}
          </button>
          <button
            className="tala-profile-option is-danger"
            disabled={busy}
            onClick={() => {
              setMenu(false);
              setBlock(true);
            }}
          >
            <Icon name="user" size={20} />
            Bloquer ce profil
          </button>
          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}
        </Dialog>
      )}
      {block && (
        <Dialog title="Bloquer ce profil ?" close={() => setBlock(false)}>
          <p>
            Vous ne verrez plus ses publications et vous ne pourrez plus
            échanger de messages.
          </p>
          <button
            className="button"
            disabled={busy}
            onClick={() => void relation("block", true)}
          >
            Bloquer ce profil
          </button>
          <button
            className="quiet"
            disabled={busy}
            onClick={() => setBlock(false)}
          >
            Annuler
          </button>
        </Dialog>
      )}
    </section>
  );
}
