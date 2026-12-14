"use client";
import { WebVideoGrid } from "../VideoGrid";
import { CreatorResults } from "./ExplorerResults";
import {
  read,
  type ExploreCreator,
  type Trends,
  type VideoPage,
} from "./contracts";
const gridRead = (path: string) => read(path);
export function ExplorerDiscovery({
  videos,
  trends,
  suggestions,
  personalized,
  scope,
  changeScope,
  country,
  trendError,
  selectQuery,
  loading,
  more,
  retry,
  sound,
  clearSound,
}: {
  videos: VideoPage;
  trends: Trends | null;
  suggestions: ExploreCreator[];
  personalized: boolean;
  scope: string;
  changeScope: (value: string) => void;
  country: string;
  trendError: string;
  selectQuery: (value: string) => void;
  loading: boolean;
  more: () => Promise<void>;
  retry: () => void;
  sound?: { id: string; label: string } | null;
  clearSound: () => void;
}) {
  return (
    <>
      {!sound && (
        <section className="explore-section explore-trends">
          <header>
            <div>
              <h2>Les sujets en mouvement</h2>
              <p>Sur les 7 derniers jours</p>
            </div>
            <select
              aria-label="Portée des tendances"
              value={scope}
              onChange={(e) => changeScope(e.target.value)}
            >
              <option value="global">Toute la communauté</option>
              <option value="africa">Afrique</option>
              <option value="country" disabled={!country}>
                {country
                  ? "Pays : " + country
                  : "Choisir un pays dans les filtres"}
              </option>
            </select>
          </header>
          {trendError ? (
            <div className="hub-status" role="alert">
              <p>Les tendances sont momentanément indisponibles.</p>
              <button className="quiet" onClick={retry}>
                Actualiser les tendances
              </button>
            </div>
          ) : !trends ? (
            <p role="status" className="explore-loading-copy">
              Chargement des tendances…
            </p>
          ) : trends.hashtags.length ? (
            <div className="explore-trend-strip">
              {trends.hashtags.slice(0, 8).map((tag) => (
                <button
                  key={tag.tag}
                  onClick={() => selectQuery("#" + tag.tag)}
                >
                  <span className="explore-hash" aria-hidden="true">
                    #
                  </span>
                  <span>
                    <strong>{tag.tag}</strong>
                    <small>
                      {tag.viewers.toLocaleString("fr-FR")} spectateur
                      {tag.viewers > 1 ? "s" : ""}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="explore-loading-copy">
              Les tendances apparaîtront avec les premiers visionnages de la
              communauté.
            </p>
          )}
        </section>
      )}
      <section className="explore-section">
        <header>
          <div>
            <h2>
              {sound
                ? sound.label
                : personalized
                  ? "Choisies pour vous"
                  : "À découvrir"}
            </h2>
            <p>
              {sound
                ? "Vidéos utilisant ce son"
                : personalized
                  ? "Des créations selon vos intérêts et vos préférences."
                  : "Les créations publiques de la communauté."}
            </p>
          </div>
          {sound && (
            <button className="quiet" onClick={clearSound}>
              Tous les contenus
            </button>
          )}
        </header>
        <WebVideoGrid items={videos.items} send={gridRead} />
        {!loading && !videos.items.length && (
          <div className="hub-empty">
            <h3>Aucune vidéo pour le moment.</h3>
            <p>
              Changez les filtres ou revenez découvrir les prochaines créations.
            </p>
          </div>
        )}
        {videos.nextCursor && (
          <button
            className="button secondary explore-more"
            disabled={loading}
            onClick={() => void more()}
          >
            {loading ? "Chargement…" : "Découvrir plus de vidéos"}
          </button>
        )}
      </section>
      {!sound && suggestions.length > 0 && (
        <CreatorResults items={suggestions} title="Des personnes à découvrir" />
      )}
    </>
  );
}
