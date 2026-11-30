"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { community } from "../feed/api";
import {
  categoryLabels,
  notificationText,
  type NotificationPage,
  type Preference,
  type Settings,
} from "./types";
import { disableWebPush, enableWebPush } from "./web-push";
import "./notifications.css";
const changed = () =>
  window.dispatchEvent(new Event("tala-notifications-changed"));
export function Notifications({ csrf }: { csrf: string }) {
  const router = useRouter();
  const [page, setPage] = useState<NotificationPage | null>(null),
    [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [preferences, setPreferences] = useState(false),
    [unreadOnly, setUnreadOnly] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  const send = useCallback(
    <T,>(path: string, method = "GET", body?: unknown) =>
      community<T>(path, method, body, csrf),
    [csrf]
  );
  const load = useCallback(
    async (cursor?: string) => {
      setLoading(true);
      try {
        const result = await send<NotificationPage>(
          "/me/notifications" +
            (cursor ? "?cursor=" + encodeURIComponent(cursor) : "")
        );
        setPage((old) =>
          cursor && old
            ? {
                ...result,
                items: [
                  ...old.items,
                  ...result.items.filter(
                    (item) =>
                      !old.items.some((previous) => previous.id === item.id)
                  ),
                ],
              }
            : result
        );
        setError("");
      } catch (failure) {
        setError((failure as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [send]
  );
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
      void send<Settings>("/me/notification-settings")
        .then(setSettings)
        .catch((failure) => setError(failure.message));
    }, 0);
    return () => clearTimeout(timer);
  }, [load, send]);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);
  const open = useCallback(
    async (id: string) => {
      try {
        const target = await send<{
          video: { id: string } | null;
          actor: { username: string } | null;
        }>("/me/notifications/" + id);
        await send("/me/notifications/" + id + "/read", "PUT");
        changed();
        if (target.video) router.push("/regarder/" + target.video.id);
        else if (target.actor)
          router.push("/profil/" + encodeURIComponent(target.actor.username));
        else {
          setNotice("Votre activité a été marquée comme lue.");
          void load();
        }
      } catch (failure) {
        setError((failure as Error).message);
      }
    },
    [send, router, load]
  );
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("notification");
    if (id && /^[a-f0-9-]{36}$/i.test(id)) {
      const timer = setTimeout(() => {
        window.history.replaceState(null, "", "/compte?onglet=notifications");
        void open(id);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [open]);
  async function run(work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function configure(preference: Preference) {
    const previous = settings;
    setSettings(
      (current) =>
        current && {
          ...current,
          items: current.items.map((item) =>
            item.kind === preference.kind ? preference : item
          ),
        }
    );
    try {
      setSettings(
        await send<Settings>("/me/notification-settings", "PUT", {
          items: [preference],
        })
      );
    } catch (failure) {
      setSettings(previous);
      throw failure;
    }
  }
  return (
    <section className="notifications" aria-label="Activité TALA">
      <header className="notification-toolbar">
        <div>
          <h2>Votre activité</h2>
          <p>
            {page?.unread
              ? page.unread + " notification(s) non lue(s)"
              : "Vos échanges, au même endroit."}
          </p>
        </div>
        <button
          className="quiet"
          aria-expanded={preferences}
          onClick={() => setPreferences((value) => !value)}
        >
          Préférences
        </button>
      </header>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {preferences && (
        <section
          className="notification-preferences"
          aria-label="Préférences de notifications"
        >
          <h3>Ce que vous souhaitez recevoir</h3>
          <p>Choisissez chaque catégorie dans TALA et sur vos appareils.</p>
          {settings?.items.map((item) => (
            <fieldset key={item.kind} disabled={busy}>
              <legend>{categoryLabels[item.kind]}</legend>
              <label>
                <input
                  type="checkbox"
                  checked={item.inApp}
                  onChange={(event) =>
                    void run(() =>
                      configure({ ...item, inApp: event.target.checked })
                    )
                  }
                />
                Dans TALA
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={item.push}
                  onChange={(event) =>
                    void run(() =>
                      configure({ ...item, push: event.target.checked })
                    )
                  }
                />
                Sur mes appareils activés
              </label>
            </fieldset>
          ))}
          <h3>Ce navigateur</h3>
          <button
            className="button"
            disabled={busy || !settings?.push.web}
            onClick={() =>
              void run(async () => {
                await enableWebPush(csrf, settings?.push.publicKey || "");
                setNotice("Notifications activées sur ce navigateur.");
              })
            }
          >
            Activer sur ce navigateur
          </button>
          <button
            className="quiet"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await disableWebPush(csrf);
                setNotice("Notifications désactivées sur ce navigateur.");
              })
            }
          >
            Désactiver sur ce navigateur
          </button>
          {!settings?.push.web && (
            <p>
              Les notifications sur cet appareil ne sont pas encore disponibles.
              Votre activité reste accessible ici.
            </p>
          )}
          <button
            className="quiet"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await send("/me/push-devices", "DELETE");
                await disableWebPush(csrf);
                setSettings(await send<Settings>("/me/notification-settings"));
                setNotice("Notifications désactivées sur tous vos appareils.");
              })
            }
          >
            Désactiver sur tous mes appareils
          </button>
        </section>
      )}
      <div className="notification-filters">
        <button aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>
          Tout
        </button>
        <button aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>
          Non lues
        </button>
        <button
          className="quiet"
          disabled={busy || !page?.unread}
          onClick={() =>
            void run(async () => {
              await send("/me/notifications/read", "PUT");
              changed();
              await load();
            })
          }
        >
          Tout marquer comme lu
        </button>
      </div>
      {loading && !page && <p role="status">Chargement de votre activité…</p>}
      {page && (
        <ul className="notification-list">
          {page.items
            .filter((item) => !unreadOnly || !item.readAt)
            .map((item) => (
              <li key={item.id} data-unread={!item.readAt}>
                <button
                  className="notification-item"
                  onClick={() => void open(item.id)}
                >
                  <span className="notification-avatar" aria-hidden="true">
                    {item.actor?.displayName?.[0]?.toUpperCase() || "T"}
                  </span>
                  <span>
                    <span className="notification-copy">
                      {item.actor && (
                        <strong>
                          {item.actor.displayName || item.actor.username}{" "}
                        </strong>
                      )}
                      {notificationText(item)}
                    </span>
                    {item.video && (
                      <span className="notification-video">
                        {item.video.title}
                      </span>
                    )}
                    <time dateTime={item.createdAt}>
                      {new Date(item.createdAt).toLocaleString("fr-FR", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </time>
                  </span>
                  {!item.readAt && (
                    <span className="notification-dot" aria-label="Non lue" />
                  )}
                </button>
                <button
                  className="quiet notification-delete"
                  aria-label="Supprimer la notification"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await send("/me/notifications/" + item.id, "DELETE");
                      changed();
                      await load();
                    })
                  }
                >
                  ×
                </button>
              </li>
            ))}
        </ul>
      )}
      {page && !page.items.some((item) => !unreadOnly || !item.readAt) && (
        <div className="notification-empty">
          <h3>
            {unreadOnly
              ? page.unread > 0
                ? "Consultez vos notifications précédentes."
                : "Vous êtes à jour."
              : "Votre histoire continue ici."}
          </h3>
          <p>
            Les commentaires, mentions et abonnements apparaîtront dans votre
            activité.
          </p>
        </div>
      )}
      {page?.nextCursor && (
        <button
          className="quiet"
          disabled={loading}
          onClick={() => void load(page.nextCursor!)}
        >
          {loading ? "Chargement…" : "Voir les notifications précédentes"}
        </button>
      )}
      {error && (
        <button className="quiet" onClick={() => void load()}>
          Réessayer
        </button>
      )}
    </section>
  );
}
