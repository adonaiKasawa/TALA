"use client";
import { useState } from "react";
import Image from "next/image";
import { RelativeTime } from "../ui/RelativeTime";
import { VideoLink } from "../navigation/VideoNavigation";
import type { FeedItem } from "./api";

export function VideoDetails({
  item,
  sidebar = false,
  headingLevel = 2,
}: {
  item: FeedItem;
  sidebar?: boolean;
  headingLevel?: 1 | 2;
}) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const [audio, setAudio] = useState(false);
  const tagHref = (tag: string) =>
    "/?tag=" + encodeURIComponent(tag) + "&kind=" + item.kind;
  const described = new Set(
    Array.from(
      item.description.matchAll(/#([\p{L}\p{N}_]{2,50})/gu),
      (match) => match[1].toLocaleLowerCase("fr"),
    ),
  );
  const extraTags = Array.from(
    new Map(
      item.hashtags
        .filter((tag) => !described.has(tag.toLocaleLowerCase("fr")))
        .map((tag) => [tag.toLocaleLowerCase("fr"), tag]),
    ).values(),
  );
  const description = item.description
    .split(/(#[\p{L}\p{N}_]{2,50}|@[a-zA-Z0-9_]{3,30})/gu)
    .map((part, index) =>
      part.startsWith("#") && part.length > 1 ? (
        <a key={index} href={tagHref(part.slice(1))}>
          {part}
        </a>
      ) : part.startsWith("@") && part.length > 1 ? (
        <a key={index} href={"/profil/" + part.slice(1)}>
          {part}
        </a>
      ) : (
        part
      ),
    );
  return (
    <div className={sidebar ? "context-metadata" : "feed-caption"}>
      <a
        href={"/profil/" + item.creator.username}
        className={sidebar ? "context-author" : "feed-creator"}
      >
        {sidebar && (
          <span className="context-avatar">
            {item.creator.avatarUrl ? <Image src={item.creator.avatarUrl} alt="" width={44} height={44} unoptimized /> : item.creator.username[0]?.toUpperCase()}
          </span>
        )}
        <span>
          {sidebar ? item.creator.displayName : "@" + item.creator.username}
          {sidebar && (
            <small>
              @{item.creator.username} <span aria-hidden="true">↗</span>
            </small>
          )}
        </span>
      </a>
      <Heading>{headingLevel === 1 ? item.title : <VideoLink id={item.id}>{item.title}</VideoLink>}</Heading>
      {(item.publishedAt || typeof item.views === "number") && <div className="video-metadata-line">{item.publishedAt && <RelativeTime value={item.publishedAt} />}{typeof item.views === "number" && <span>{item.views.toLocaleString("fr-FR")} vues</span>}</div>}
      <p>{description}</p>
      {extraTags.length > 0 && (
        <div className={sidebar ? "context-tags" : "feed-tags"}>
          {extraTags.map((tag) => (
            <a key={tag} href={tagHref(tag)}>
              #{tag}
            </a>
          ))}
        </div>
      )}
      <button
        className="video-audio-credit"
        onClick={() => setAudio((value) => !value)}
        aria-expanded={audio}
      >
        ♫ {item.audio.label} · @{item.audio.creator}
      </button>
      {audio && (
        <p>
          Audio de cette vidéo, attribué à @{item.audio.creator}.{" "}
          <a href={"/sons/" + item.id}>Ouvrir la fiche du son</a>
        </p>
      )}
    </div>
  );
}
