"use client";
import { profileError } from "./contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import { ProfileGrid } from "./ProfileGrid";
import type { ProfileItem } from "./contracts";
import type { Send } from "../types";
const tabs = [
  ["all", "Publications"],
  ["short", "Shorts"],
  ["long", "Vidéos longues"],
  ["reposts", "Republications"],
] as const;
type Page = { items: ProfileItem[]; nextCursor?: string | null };
export function ProfilePublications({
  username,
  initialItems,
  send,
}: {
  username: string;
  initialItems: ProfileItem[];
  send: Send;
}) {
  const [tab, setTab] = useState("all"),
    [page, setPage] = useState<Page | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const version = useRef(0),
    pending = useRef(false);
  const load = useCallback(
    async (cursor?: string) => {
      if (tab === "all") return;
      const request = ++version.current;
      pending.current = true;
      setBusy(true);
      try {
        const data = (await send(
          "/api/community" +
            (tab === "reposts"
              ? "/profiles/" + encodeURIComponent(username) + "/reposts"
              : "/feed?creator=" +
                encodeURIComponent(username) +
                "&kind=" +
                tab +
                (cursor ? "&cursor=" + encodeURIComponent(cursor) : "")),
        )) as Page;
        if (request === version.current) {
          setPage((previous) =>
            cursor && previous
              ? {
                  ...data,
                  items: [
                    ...previous.items,
                    ...data.items.filter(
                      (item) =>
                        !previous.items.some((old) => old.id === item.id),
                    ),
                  ],
                }
              : data,
          );
          setError("");
        }
      } catch (failure) {
        if (request === version.current) setError(profileError(failure));
      } finally {
        if (request === version.current) {
          pending.current = false;
          setBusy(false);
        }
      }
    },
    [tab, username, send],
  );
  const invalidateRequest = useCallback(() => {
    version.current++;
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      const value = new URL(window.location.href).searchParams.get(
        "publications",
      );
      if (tabs.some(([key]) => key === value)) setTab(value!);
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => {
      clearTimeout(timer);
      invalidateRequest();
    };
  }, [load, invalidateRequest]);
  function choose(value: string) {
    if (value === tab) return;
    version.current++;
    setTab(value);
    setBusy(false);
    pending.current = false;
    setPage(null);
    setError("");
    const url = new URL(window.location.href);
    url.searchParams.set("publications", value);
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  const items = tab === "all" ? initialItems : page?.items;
  return (
    <section
      className="tala-profile-publications"
      id="profile-publications"
      aria-label="Publications du profil"
    >
      <nav className="tala-profile-tabs" aria-label="Formats des publications">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-current={tab === key ? "page" : undefined}
            onClick={() => choose(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      {error && (
        <div role="alert" className="notice error">
          <p>{error}</p>
          <button className="quiet" onClick={() => void load()}>
            Réessayer
          </button>
        </div>
      )}
      {busy && !page && (
        <div
          className="tala-profile-grid-skeleton"
          role="status"
          aria-label="Chargement des publications"
        >
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      )}
      {items && <ProfileGrid key={tab} items={items} send={send} />}{" "}
      {items && !items.length && (
        <div className="tala-profile-empty">
          <Icon name={tab === "reposts" ? "share" : "play"} size={28} />
          <h3>
            {tab === "reposts"
              ? "Aucune republication"
              : "Les histoires arrivent bientôt"}
          </h3>
          <p>Aucune publication accessible dans cet onglet.</p>
        </div>
      )}
      {page?.nextCursor && (
        <button
          className="button secondary tala-profile-more"
          disabled={busy}
          onClick={() => {
            if (!pending.current) void load(page.nextCursor!);
          }}
        >
          {busy ? "Chargement…" : "Afficher les publications suivantes"}
        </button>
      )}
      {tab === "all" && initialItems.length >= 24 && (
        <button
          className="quiet tala-profile-more"
          onClick={() => choose("short")}
        >
          Parcourir les vidéos par format
        </button>
      )}
    </section>
  );
}
