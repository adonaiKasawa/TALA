"use client";
import Link from "next/link";
import Image from "next/image";
import { Icon } from "../Icon";
import { WebVideoGrid } from "../VideoGrid";
import {
  read,
  type ExploreCreator,
  type Results,
  type ResultTab,
} from "./contracts";
const gridRead = (path: string) => read(path);
export function CreatorResults({
  items,
  title = "Personnes",
}: {
  items: ExploreCreator[];
  title?: string;
}) {
  return (
    <section className="explore-section">
      <h2>{title}</h2>
      <div className="explore-creators">
        {items.map((creator) => (
          <Link
            key={creator.username}
            href={"/profil/" + encodeURIComponent(creator.username)}
            className="explore-creator"
          >
            {creator.avatarUrl ? (
              <Image
                src={creator.avatarUrl}
                width={48}
                height={48}
                alt=""
                unoptimized
              />
            ) : (
              <span className="explore-avatar" aria-hidden="true">
                {creator.displayName[0]?.toUpperCase()}
              </span>
            )}
            <span>
              <strong>
                {creator.displayName}
                {creator.verified && (
                  <span
                    className="explore-verified"
                    aria-label="Profil vérifié"
                  >
                    ✓
                  </span>
                )}
              </strong>
              <small>@{creator.username}</small>
            </span>
            <Icon name="chevron" size={16} />
          </Link>
        ))}
      </div>
      {!items.length && (
        <p className="hub-empty">
          Aucune personne ne correspond à cette recherche.
        </p>
      )}
    </section>
  );
}
export function ExplorerResults({
  data,
  tab,
  query,
  selectQuery,
  selectSound,
}: {
  data: Results;
  tab: ResultTab;
  query: string;
  selectQuery: (value: string) => void;
  selectSound: (value: Results["sounds"][number]) => void;
}) {
  const total =
    tab === "all"
      ? data.videos.length +
        data.creators.length +
        data.hashtags.length +
        data.sounds.length
      : data[tab].length;
  return (
    <div className="explore-results">
      <p className="explore-result-count" role="status">
        {total
          ? `${total} résultat${total > 1 ? "s" : ""} pour « ${query} »`
          : `Aucun résultat pour « ${query} »`}
      </p>
      {(tab === "creators" || (tab === "all" && data.creators.length > 0)) && (
        <CreatorResults items={data.creators} />
      )}
      {(tab === "hashtags" || (tab === "all" && data.hashtags.length > 0)) && (
        <section className="explore-section">
          <h2>Hashtags</h2>
          <div className="explore-topic-list">
            {data.hashtags.map((tag) => (
              <button key={tag} onClick={() => selectQuery("#" + tag)}>
                <span aria-hidden="true">#</span>
                <span>
                  <strong>{tag}</strong>
                  <small>Explorer les vidéos sur ce sujet</small>
                </span>
                <Icon name="chevron" size={16} />
              </button>
            ))}
          </div>
          {!data.hashtags.length && (
            <p className="hub-empty">Aucun hashtag trouvé.</p>
          )}
        </section>
      )}
      {(tab === "sounds" || (tab === "all" && data.sounds.length > 0)) && (
        <section className="explore-section">
          <h2>Sons</h2>
          <div className="explore-topic-list">
            {data.sounds.map((sound) => (
              <button key={sound.id} onClick={() => selectSound(sound)}>
                <span aria-hidden="true">
                  <Icon name="volume" size={20} />
                </span>
                <span>
                  <strong>{sound.label}</strong>
                  <small>Voir les vidéos associées</small>
                </span>
                <Icon name="chevron" size={16} />
              </button>
            ))}
          </div>
          {!data.sounds.length && (
            <p className="hub-empty">Aucun son trouvé.</p>
          )}
        </section>
      )}
      {(tab === "videos" || (tab === "all" && data.videos.length > 0)) && (
        <section className="explore-section">
          <h2>Vidéos</h2>
          <WebVideoGrid items={data.videos} send={gridRead} />
          {!data.videos.length && (
            <p className="hub-empty">Aucune vidéo trouvée.</p>
          )}
        </section>
      )}
      {tab === "all" && !total && (
        <div className="hub-empty">
          <Icon name="search" size={28} />
          <h2>Essayez un autre mot.</h2>
          <p>Un nom, un titre ou un hashtag peut ouvrir une autre piste.</p>
        </div>
      )}
    </div>
  );
}
