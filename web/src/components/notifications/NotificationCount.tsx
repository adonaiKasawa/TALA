"use client";
import { useEffect, useState } from "react";
export function NotificationCount({ signedIn }: { signedIn: boolean }) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    const refresh = () => {
      if (document.visibilityState === "visible")
        void fetch("/api/community/me/inbox-overview", { cache: "no-store" })
          .then(async (response) => {
            if (response.ok) {
              const page = await response.json();
              if (alive) setUnread(page.totalUnread || 0);
            }
          })
          .catch(() => {});
    };
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("tala-notifications-changed", refresh);
    window.addEventListener("tala-inbox-changed", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("tala-notifications-changed", refresh);
      window.removeEventListener("tala-inbox-changed", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [signedIn]);
  return signedIn && unread > 0 ? (
    <span
      className="notification-count"
      aria-label={unread + " éléments non lus"}
    >
      {unread > 99 ? "99+" : unread}
    </span>
  ) : null;
}
