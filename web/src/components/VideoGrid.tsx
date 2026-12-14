"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { Icon } from "./Icon";
import { VideoLink, matchingVideoContext } from "./navigation/VideoNavigation";
import type { Send } from "./types";
export type Item = { id: string; title: string; views?: number; duration?: number };
export function WebVideoGrid({ items, send }: { items: Item[]; send: Send }) {
  const [visible, setVisible] = useState(() => typeof window === "undefined" ? 12 : Math.max(12, Math.min(500, matchingVideoContext()?.gridCount || 12)));
  return (
    <>
      <div className="profile-video-grid">
        {items.slice(0, visible).map((item) => (
          <WebTile key={item.id} item={item} send={send} />
        ))}
      </div>
      {items.length > visible && (
        <button className="quiet" onClick={() => setVisible((v) => v + 12)}>
          Afficher plus de vidéos
        </button>
      )}
    </>
  );
}
function WebTile({ item, send }: { item: Item; send: Send }) {
  const [thumbnail, setThumbnail] = useState("");
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    send(`/api/community/videos/${item.id}/thumbnail`)
      .then((value) => {
        if (!alive) return;
        const preview = (value as { thumbnail?: string | null }).thumbnail;
        setThumbnail(preview || "");
        if (!preview) setFailed(true);
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => {
      alive = false;
    };
  }, [send, item.id]);
  return (
    <VideoLink
      id={item.id}
      className="profile-video-tile"
      aria-label={item.title}
    >
      {thumbnail && !failed ? (
        <Image src={thumbnail} alt="" unoptimized width={400} height={600} onLoad={() => setReady(true)} onError={() => setFailed(true)} />
      ) : (
        <div className={"tile-placeholder" + (!failed && !ready ? " is-loading" : "")} aria-hidden="true"><Icon name="play" size={32} /></div>
      )}
      {typeof item.views === "number" && <span><Icon name="play" size={16} /> {item.views.toLocaleString("fr-FR")}</span>}
      {typeof item.duration === "number" && <span className="tile-duration">{Math.floor(item.duration / 60)}:{String(Math.floor(item.duration % 60)).padStart(2, "0")}</span>}
      <small>{item.title}</small>
    </VideoLink>
  );
}
