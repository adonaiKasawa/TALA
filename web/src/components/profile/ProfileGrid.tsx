"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Icon } from "../Icon";
import { VideoLink, matchingVideoContext } from "../navigation/VideoNavigation";
import type { Send } from "../types";
import type { ProfileItem } from "./contracts";
export function ProfileGrid({
  items,
  send,
  manage,
  compact = false,
}: {
  items: ProfileItem[];
  send: Send;
  manage?: (item: ProfileItem) => void;
  compact?: boolean;
}) {
  const [visible, setVisible] = useState(() =>
    typeof window === "undefined"
      ? 12
      : Math.min(120, Math.max(12, matchingVideoContext()?.gridCount || 12)),
  );
  return (
    <>
      <div
        className={
          "profile-video-grid tala-profile-grid" + (compact ? " is-pinned" : "")
        }
      >
        {items.slice(0, visible).map((item) => (
          <ProfileTile key={item.id} item={item} send={send} manage={manage} />
        ))}
      </div>
      {items.length > visible && (
        <button
          type="button"
          className="quiet tala-profile-more"
          onClick={() => setVisible((value) => value + 12)}
        >
          Afficher plus de vidéos
        </button>
      )}
    </>
  );
}
function ProfileTile({
  item,
  send,
  manage,
}: {
  item: ProfileItem;
  send: Send;
  manage?: (item: ProfileItem) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [thumbnail, setThumbnail] = useState(""),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    if (item.thumbnail) return;
    let active = true,
      started = false;
    const load = () => {
      if (started) return;
      started = true;
      void send("/api/community/videos/" + item.id + "/thumbnail")
        .then((value) => {
          if (!active) return;
          const preview = (value as { thumbnail?: string | null }).thumbnail;
          setThumbnail(preview || "");
          if (!preview) setFailed(true);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    };
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                observer?.disconnect();
                load();
              }
            },
            { rootMargin: "240px" },
          );
    if (observer && element.current) observer.observe(element.current);
    else void Promise.resolve().then(load);
    return () => {
      active = false;
      observer?.disconnect();
    };
  }, [item.id, item.thumbnail, send]);
  const src = item.thumbnail || thumbnail;
  return (
    <div ref={element} className="tala-profile-tile-wrap">
      <VideoLink
        id={item.id}
        className="profile-video-tile"
        aria-label={item.title}
      >
        {src && !failed ? (
          <Image
            src={src}
            alt=""
            width={320}
            height={420}
            unoptimized
            loading="lazy"
            onError={() => setFailed(true)}
          />
        ) : (
          <div
            className={"tile-placeholder" + (!failed ? " is-loading" : "")}
            aria-hidden="true"
          >
            <Icon name="play" size={24} />
          </div>
        )}
        <div className="tala-profile-tile-info">
          <small>{item.title}</small>
          {typeof item.views === "number" && (
            <span>
              <Icon name="play" size={14} />
              {item.views.toLocaleString("fr-FR")}
            </span>
          )}
        </div>
        {typeof item.duration === "number" && item.duration > 0 && (
          <span className="tile-duration">
            {Math.floor(item.duration / 60)}:
            {String(Math.floor(item.duration % 60)).padStart(2, "0")}
          </span>
        )}
        {item.status === "ready" && (
          <span className="tala-profile-tile-state">Non publiée</span>
        )}
        {item.pinnedRank != null && (
          <span
            className="tala-profile-tile-pin"
            aria-label="Publication épinglée"
          >
            <Icon name="bookmark" size={14} />
          </span>
        )}
      </VideoLink>
      {manage && (
        <button
          type="button"
          className="tala-profile-tile-menu"
          onClick={() => manage(item)}
          aria-label={"Options de « " + item.title + " »"}
        >
          <Icon name="more" size={18} />
        </button>
      )}
    </div>
  );
}
