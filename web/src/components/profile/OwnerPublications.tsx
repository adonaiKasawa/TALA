"use client";
import { profileError } from "./contracts";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Send } from "../types";
import { Icon } from "../Icon";
import { ProfileGrid } from "./ProfileGrid";
import { ProfilePinDialog } from "./ProfilePinDialog";
import { ProfileCollections } from "./ProfileCollections";
import type { ProfileItem, ProfileLibrary, ProfileOverview } from "./contracts";
const tabs = [
  ["videos", "Publications"],
  ["long", "Vidéos longues"],
  ["reposts", "Republications"],
  ["favorites", "Favoris"],
  ["collections", "Collections"],
] as const;
export function OwnerPublications({
  send,
  overview,
  refresh,
  statsChanged,
}: {
  send: Send;
  overview: ProfileOverview | null;
  refresh: () => Promise<unknown>;
  statsChanged: (stats: ProfileLibrary["stats"]) => void;
}) {
  const [tab, setTab] = useState("videos"),
    [data, setData] = useState<ProfileLibrary | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [selected, setSelected] = useState<ProfileItem | null>(null);
  const source = tab === "long" || tab === "collections" ? "videos" : tab;
  useEffect(() => {
    const restore = () => {
      const value = new URL(window.location.href).searchParams.get("profil");
      if (tabs.some(([key]) => key === value)) {
        setData(null);
        setTab(value!);
      }
    };
    const timer = setTimeout(restore, 0);
    window.addEventListener("popstate", restore);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", restore);
    };
  }, []);
  useEffect(() => {
    let active = true;
    void send("/api/community/me/library?tab=" + source)
      .then((value) => {
        if (active) {
          const next = value as ProfileLibrary;
          setData(next);
          statsChanged(next.stats);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(profileError(failure));
      });
    return () => {
      active = false;
    };
  }, [source, send, attempt, statsChanged]);
  function choose(value: string) {
    if (value === tab) return;
    setError("");
    const nextSource =
      value === "long" || value === "collections" ? "videos" : value;
    if (nextSource !== source) setData(null);
    setTab(value);
    const url = new URL(window.location.href);
    url.searchParams.set("profil", value);
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  const items =
    tab === "long"
      ? data?.items.filter((item) => item.kind === "long") || []
      : data?.items || [];
  const pinned = overview?.pinned || [];
  return (
    <section
      className="tala-profile-publications"
      id="profile-publications"
      aria-label="Vos publications"
    >
      <nav className="tala-profile-tabs" aria-label="Contenu du profil">
        {tabs.map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-current={tab === key ? "page" : undefined}
            onClick={() => choose(key)}
          >
            {label}
            {(key === "favorites" || key === "collections") && (
              <span className="tala-profile-tab-private" aria-label="privé">
                {" "}
                · privé
              </span>
            )}
          </button>
        ))}
      </nav>
      {tab === "collections" ? (
        <ProfileCollections send={send} />
      ) : (
        <>
          {error && (
            <div className="notice error" role="alert">
              <p>{error}</p>
              <button
                className="quiet"
                onClick={() => {
                  setError("");
                  setAttempt((value) => value + 1);
                }}
              >
                Réessayer
              </button>
            </div>
          )}
          {!data && !error && (
            <div
              className="tala-profile-grid-skeleton"
              role="status"
              aria-label="Chargement de vos publications"
            >
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i} />
              ))}
            </div>
          )}
          {data && (
            <>
              {tab === "videos" && !!pinned.length && (
                <div className="tala-profile-pinned">
                  <h3>
                    <Icon name="bookmark" size={16} />
                    Épinglées
                  </h3>
                  <ProfileGrid
                    items={pinned}
                    send={send}
                    manage={setSelected}
                    compact
                  />
                </div>
              )}
              {!!items.length ? (
                <ProfileGrid
                  key={tab}
                  items={
                    tab === "videos"
                      ? items.filter(
                          (item) =>
                            !pinned.some((video) => video.id === item.id),
                        )
                      : items
                  }
                  send={send}
                  manage={
                    tab === "videos" || tab === "long" ? setSelected : undefined
                  }
                />
              ) : (
                <div className="tala-profile-empty">
                  <Icon
                    name={tab === "favorites" ? "bookmark" : "play"}
                    size={28}
                  />
                  <h3>
                    {tab === "favorites"
                      ? "Vos découvertes, à retrouver"
                      : tab === "reposts"
                        ? "Partagez ce qui vous inspire"
                        : tab === "long"
                          ? "Prenez le temps de raconter"
                          : "Votre première histoire commence ici"}
                  </h3>
                  <p>
                    {tab === "favorites"
                      ? "Les vidéos que vous enregistrez apparaîtront ici. Vous seul pouvez les voir."
                      : tab === "reposts"
                        ? "Les vidéos que vous republiez apparaîtront sur votre profil."
                        : "Vos vidéos apparaîtront ici une fois prêtes."}
                  </p>
                  <Link
                    className="button secondary"
                    href={
                      tab === "favorites" || tab === "reposts"
                        ? "/recherche"
                        : "/compte?onglet=videos"
                    }
                  >
                    {tab === "favorites" || tab === "reposts"
                      ? "Explorer les vidéos"
                      : "Créer une vidéo"}
                  </Link>
                </div>
              )}
            </>
          )}
        </>
      )}
      {selected && (
        <ProfilePinDialog
          item={selected}
          pinned={pinned}
          send={send}
          close={() => setSelected(null)}
          changed={async () => {
            await refresh();
            setAttempt((value) => value + 1);
          }}
        />
      )}
    </section>
  );
}
