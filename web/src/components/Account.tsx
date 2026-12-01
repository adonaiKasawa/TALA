"use client";
import { AppNavigation, useNavigation } from "./navigation/AppNavigation";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ProfileHome, WebMessages, WebSearch } from "./Space";
import { Security } from "./Security";
import { Videos } from "./Videos";
import { CreatorDashboard } from './creator/CreatorDashboard';
import { Billing } from './billing/Billing';
import { Notifications } from './notifications/Notifications';
import { disableWebPush } from './notifications/web-push';
import type { SessionView } from "./types";
async function fetchSession(): Promise<SessionView> {
  const response = await fetch("/api/session", { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Connexion impossible.");
  return data;
}
export function Account({ initialTab = "profile", billingVideo, billingCreator }: { initialTab?: string; billingVideo?: string; billingCreator?: string }) {
  const { compact } = useNavigation();
  const router = useRouter();
  function selectTab(value: string) { router.replace(value === "profile" ? "/compte" : "/compte?onglet=" + value, {scroll:false}); }
  const [session, setSession] = useState<SessionView | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const tab = initialTab;
  const load = useCallback(async () => {
    setSession(await fetchSession());
    setError("");
  }, []);
  useEffect(() => {
    let active = true;
    fetchSession()
      .then((data) => {
        if (active) setSession(data);
      })
      .catch((error) => {
        if (active) setError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const send = useCallback(
    async (url: string, method = "GET", body?: unknown): Promise<unknown> => {
      const response = await fetch(url, {
        method,
        headers: {
          "x-csrf-token": session?.csrf || "",
          ...(body !== undefined ? { "content-type": "application/json" } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.errors?.length
            ? `${data.message} ${data.errors.map((field: { field: string; message: string }) => `${field.field} : ${field.message}`).join(" ")}`
            : data.message || "Cette action n’a pas abouti.",
        );
      return data;
    },
    [session?.csrf],
  );
  async function logout() {
    try {
      await disableWebPush(session?.csrf || '').catch(() => {});
      const result = (await send("/auth/logout", "POST")) as {
        redirect: string;
      };
      window.location.assign(result.redirect);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Déconnexion impossible.",
      );
    }
  }
  return (
    <div className={"workspace product-shell" + (compact ? " rail-is-compact" : "")}>
      <AppNavigation signedIn={!!session?.profile} active={tab} onTab={selectTab} footer={session ? <button className="quiet" onClick={logout}>Se déconnecter</button> : <a className="button" href="/auth/login">Se connecter</a>} />
      <main className="workspace-main">
        <header className="workspace-header">
          <div>
            <p className="eyebrow">VOTRE REGARD, VOTRE ESPACE</p>
            <h1>
              {tab === "videos"
                ? "Mes vidéos"
                : tab === "profile"
                  ? "Bonjour, " + (session?.profile?.displayName || "bienvenue")
                  : tab === "messages"
                    ? "Messages"
                    : tab === 'notifications' ? 'Notifications'
                    : tab === 'creator' ? 'Espace créateur'
                    : tab === 'billing' ? 'Paiements et revenus'
                    : "Paramètres du compte"}
            </h1>
          </div>
          {session && (
            <div className="account-header-actions">
              <span className="account-chip">{session.identity.email}</span>
              <div className="account-mobile-actions">
                {tab !== 'creator' && <button className="quiet" onClick={() => selectTab('creator')}>Espace créateur</button>}
                {tab !== 'notifications' && <button className="quiet" onClick={() => selectTab('notifications')}>Notifications</button>}
                {tab !== "security" && <button className="quiet" onClick={() => selectTab("security")}>Compte et sécurité</button>}
                <button className="quiet" onClick={logout}>Se déconnecter</button>
              </div>
            </div>
          )}
        </header>
        {loading ? (
          <div className="loading" role="status">
            Ouverture de votre espace…
          </div>
        ) : !session ? (
          <section className="panel">
            <h2>Retrouvons votre espace</h2>
            <p role="alert">{error || "Connectez-vous pour continuer."}</p>
            <a className="button" href="/auth/login">
              Se connecter
            </a>
          </section>
        ) : (
          <>
            {error && (
              <p className="notice error" role="alert">
                {error}
              </p>
            )}
            {tab === 'billing' ? <Billing send={send} videoId={billingVideo} creatorId={billingCreator} /> : tab === 'creator' ? <CreatorDashboard send={send} /> : tab === 'notifications' ? <Notifications csrf={session.csrf} /> : tab === "videos" ? (
              <Videos send={send} csrf={session.csrf} />
            ) : tab === "messages" ? (
              <WebMessages send={send} />
            ) : tab === "search" ? (
              <WebSearch />
            ) : tab === "profile" ? (
              <ProfileHome
                key={session.profile?.id || "new"}
                profile={session.profile}
                send={send}
                reload={load}
                account={() => selectTab("security")}
              />
            ) : (
              <Security
                identity={session.identity}
                profile={session.profile}
                send={send}
                reload={load}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
