"use client";
import { useEffect, useRef, useState } from "react";
import type { FeedItem, Send } from "./api";
import { FeedPlayer } from "./FeedPlayer";
import { SocialActions } from "./SocialActions";
import { WatchTracker } from "./watch-tracker";
import { VideoDetails } from "./VideoDetails";
export function FeedCard({
  item,
  active,
  preload,
  saver,
  send,
  signedIn,
  initialPosition,
  removed,
  commentsTarget,
}: {
  item: FeedItem;
  active: boolean;
  preload: boolean;
  saver: boolean;
  send: Send;
  signedIn: boolean;
  initialPosition?: number;
  removed: () => void;
  commentsTarget?: HTMLElement | null;
}) {
  const tracker = useRef<WatchTracker | null>(null),
    position = useRef(initialPosition || 0),
    previous = useRef(0);
  const [panel, setPanel] = useState(false);
  useEffect(() => {
    if (!active || !signedIn) return;
    let alive = true;
    const id = crypto.randomUUID();
    let session: WatchTracker | undefined;
    void send("/watch/impressions", "POST", {
      id,
      videoId: item.id,
      surface: item.kind,
    })
      .then(() => {
        if (!alive) return;
        session = new WatchTracker((body) => send("/watch/" + id, "PUT", body));
        tracker.current = session;
      })
      .catch(() => {
        if (alive) tracker.current = null;
      });
    return () => {
      alive = false;
      void session?.finish();
      tracker.current = null;
    };
  }, [active, signedIn, item.id, item.kind, send]);
  return (
    <article
      className="feed-card"
      data-video-id={item.id}
      aria-label={item.title}
      inert={!active}
    >
      <FeedPlayer
        id={item.id}
        longForm={item.kind === 'long'}
        active={active && !panel}
        keepLoaded={active && panel}
        preload={preload}
        saver={saver}
        initialPosition={initialPosition}
        onSample={(seconds, playing) => {
          if (active) {
            if (seconds < 0.5 && previous.current > item.duration - 0.75) {
              tracker.current?.sample(item.duration, false);
              tracker.current?.emit("complete");
              tracker.current?.sample(0, false);
              tracker.current?.emit("replay");
            }
            previous.current = seconds;
            position.current = seconds;
            tracker.current?.sample(seconds, playing);
          }
        }}
        onEvent={(event) => {
          if (active) tracker.current?.emit(event);
        }}
      />
      <VideoDetails item={item} />
      {active && (
        <SocialActions
          item={item}
          send={send}
          removed={removed}
          panelChanged={setPanel}
          commentsTarget={commentsTarget}
        />
      )}
    </article>
  );
}
