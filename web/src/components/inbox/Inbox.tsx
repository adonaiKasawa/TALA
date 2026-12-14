"use client";
import { useCallback, useEffect, useState } from "react";
import { WebMessages } from "../Space";
import { Notifications } from "../notifications/Notifications";
import { Icon } from "../Icon";
import type { Send } from "../types";
import { useOnline } from "./useOnline";
import "./inbox.css";

type Tab = "all" | "messages" | "activities";
type Overview = {
  messagesUnread: number;
  activitiesUnread: number;
  requests: number;
  totalUnread: number;
};
export function Inbox({
  send,
  csrf,
  initialTab = "all",
}: {
  send: Send;
  csrf: string;
  initialTab?: Tab;
}) {
  const [tab, setTab] = useState<Tab>(initialTab),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState("");
  const [unread, setUnread] = useState(false),
    [kind, setKind] = useState("");
  const [overview, setOverview] = useState<Overview | null>(null),
    [error, setError] = useState("");
  const online = useOnline();
  const [requestsOpen, setRequestsOpen] = useState(0);
  const overviewRequest = useCallback(
    () => send("/api/community/me/inbox-overview") as Promise<Overview>,
    [send],
  );
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      if (!navigator.onLine || document.visibilityState !== "visible") return;
      void overviewRequest()
        .then((value) => {
          if (alive) {
            setOverview(value);
            setError("");
          }
        })
        .catch((failure) => {
          if (alive) setError(failure.message);
        });
    };
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("tala-inbox-changed", refresh);
    window.addEventListener("tala-notifications-changed", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("tala-inbox-changed", refresh);
      window.removeEventListener("tala-notifications-changed", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [overviewRequest]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const section = params.get("section");
    const value: Tab = params.has("to")
      ? "messages"
      : section === "activities" || params.has("notification")
        ? "activities"
        : initialTab;
    const timer = setTimeout(() => setTab(value), 0);
    return () => clearTimeout(timer);
  }, [initialTab]);
  function select(value: Tab) {
    setTab(value);
    const url = new URL(window.location.href);
    url.searchParams.set("onglet", "inbox");
    url.searchParams.set("section", value);
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  function clearSearch() {
    setQuery("");
    setSearch("");
  }
  const badge = (value: number | undefined) =>
    value ? (
      <span className="inbox-tab-count">{value > 99 ? "99+" : value}</span>
    ) : null;
  return (
    <section className="inbox-hub" aria-label="Boîte de réception">
      <header className="inbox-heading">
        <div>
          <h2>Vos conversations, votre communauté.</h2>
          <p>
            {overview
              ? overview.totalUnread
                ? `${overview.totalUnread} élément${overview.totalUnread > 1 ? "s" : ""} non lu${overview.totalUnread > 1 ? "s" : ""}`
                : "Vous êtes à jour."
              : "Messages et activités, au même endroit."}
          </p>
        </div>
        <span className="inbox-heading-icon">
          <Icon name="messages" size={24} />
        </span>
      </header>
      <div className="hub-search" role="search">
        <Icon name="search" size={20} />
        <label className="sr-only" htmlFor="inbox-search">
          Rechercher dans la boîte de réception
        </label>
        <input
          id="inbox-search"
          type="search"
          maxLength={100}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Une personne, un message, une activité…"
          autoComplete="off"
        />
        {query && (
          <button
            aria-label="Effacer la recherche dans la réception"
            onClick={clearSearch}
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </div>
      <nav className="hub-tabs" aria-label="Contenu de la réception">
        {(
          [
            ["all", "Tout"],
            ["messages", "Messages"],
            ["activities", "Activités"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            aria-current={tab === value ? "page" : undefined}
            onClick={() => select(value)}
          >
            {label}
            {badge(
              value === "all"
                ? overview?.totalUnread
                : value === "messages"
                  ? overview?.messagesUnread
                  : overview?.activitiesUnread,
            )}
          </button>
        ))}
      </nav>
      <div className="inbox-options">
        <label className="inbox-unread-filter">
          <input
            type="checkbox"
            checked={unread}
            onChange={(e) => setUnread(e.target.checked)}
          />
          Non lus uniquement
        </label>
        {overview && overview.requests > 0 && (
          <button
            className="quiet"
            onClick={() => {
              select("messages");
              setUnread(false);
              clearSearch();
              setRequestsOpen((v) => v + 1);
            }}
          >
            {overview.requests} demande{overview.requests > 1 ? "s" : ""} de
            message
          </button>
        )}
        {tab !== "messages" && (
          <label className="inbox-category">
            <span className="sr-only">Filtrer les activités</span>
            <select
              aria-label="Filtrer les activités"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              <option value="">Toutes les activités</option>
              <option value="comments">Commentaires</option>
              <option value="mentions">Mentions</option>
              <option value="likes">Réactions</option>
              <option value="follows">Abonnements</option>
              <option value="payments">Paiements</option>
            </select>
          </label>
        )}
      </div>
      {!online && (
        <p className="hub-status" role="status">
          Vous êtes hors connexion. Les brouillons restent ouverts ; les
          échanges reprendront à votre retour en ligne.
        </p>
      )}
      {error && (
        <div className="hub-status" role="alert">
          <p>
            Les compteurs sont momentanément indisponibles. Vos échanges restent
            accessibles ci-dessous.
          </p>
          <button
            className="quiet"
            onClick={() => {
              void overviewRequest()
                .then((value) => {
                  setOverview(value);
                  setError("");
                })
                .catch((failure) => setError(failure.message));
            }}
          >
            Actualiser les compteurs
          </button>
        </div>
      )}
      <div className="inbox-columns" data-mode={tab}>
        <div className="inbox-pane" hidden={tab === "activities"}>
          <WebMessages
            requestsOpen={requestsOpen}
            send={send}
            query={search}
            unreadOnly={unread}
            active={tab !== "activities"}
            onConversationOpen={clearSearch}
          />
        </div>
        <div className="inbox-pane" hidden={tab === "messages"}>
          <Notifications
            csrf={csrf}
            query={search}
            kind={kind}
            unreadOnly={unread}
            active={tab !== "messages"}
            embedded
          />
        </div>
      </div>
    </section>
  );
}
