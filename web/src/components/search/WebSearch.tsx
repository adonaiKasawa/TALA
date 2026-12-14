"use client";
import { useMemo, useState } from "react";
import { ActiveChallenges } from "../creation/Challenges";
import { Icon } from "../Icon";
import { useOnline } from "../inbox/useOnline";
import { useExplorer } from "./useExplorer";
import { ExplorerResults } from "./ExplorerResults";
import { ExplorerDiscovery } from "./ExplorerDiscovery";
import { resultTabs, type ResultTab } from "./contracts";
import "../inbox/inbox.css";
import "./explorer.css";

export function WebSearch() {
  const model = useExplorer(),
    online = useOnline();
  const [tab, setTab] = useState<ResultTab>("all"),
    [filtersOpen, setFiltersOpen] = useState(false),
    [focused, setFocused] = useState(false),
    [activeSuggestion, setActiveSuggestion] = useState(-1);
  const suggestions = useMemo(() => {
    if (!model.result || model.search.length < 2) return [];
    return [
      ...model.result.creators.slice(0, 3).map((c) => ({
        label: "@" + c.username,
        value: c.username,
        type: "Personne",
      })),
      ...model.result.hashtags
        .slice(0, 3)
        .map((tag) => ({ label: "#" + tag, value: "#" + tag, type: "Sujet" })),
      ...model.result.sounds.slice(0, 2).map((sound) => ({
        label: sound.label,
        value: sound.label,
        type: "Son",
      })),
    ];
  }, [model.result, model.search]);
  const suggestOpen = focused && suggestions.length > 0;
  function selectQuery(value: string) {
    model.update(value);
    model.remember(value);
    setFocused(false);
    setActiveSuggestion(-1);
    setTab("all");
  }
  const filterCount = [
    model.filters.kind,
    model.filters.category,
    model.filters.language,
    model.filters.country,
  ].filter(Boolean).length;
  return (
    <section className="explorer-hub" aria-label="Explorer TALA">
      <header className="explorer-heading">
        <div>
          <h1>Explorer</h1>
          <p>Des idées, des personnes, de nouvelles histoires.</p>
        </div>
        <button
          className="explore-filter-toggle"
          aria-label="Filtres de recherche"
          aria-expanded={filtersOpen}
          aria-controls="explore-filters"
          onClick={() => setFiltersOpen((v) => !v)}
        >
          <Icon name="settings" size={20} />
          <span>Filtres{filterCount ? ` · ${filterCount}` : ""}</span>
        </button>
      </header>
      <form
        className="explore-search-form"
        role="search"
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setFocused(false);
            setActiveSuggestion(-1);
          }
        }}
        onSubmit={(event) => {
          event.preventDefault();
          if (activeSuggestion >= 0 && suggestions[activeSuggestion])
            selectQuery(suggestions[activeSuggestion].value);
          else {
            model.remember();
            model.retry();
            setFocused(false);
          }
        }}
      >
        <div className="hub-search">
          <Icon name="search" size={21} />
          <label className="sr-only" htmlFor="explore-query">
            Rechercher sur TALA
          </label>
          <input
            id="explore-query"
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={suggestOpen}
            aria-controls={suggestOpen ? "explore-suggestions" : undefined}
            aria-activedescendant={
              suggestOpen &&
              activeSuggestion >= 0 &&
              activeSuggestion < suggestions.length
                ? `explore-suggestion-${activeSuggestion}`
                : undefined
            }
            maxLength={100}
            value={model.query}
            disabled={!model.ready}
            onChange={(event) => {
              model.update(event.target.value);
              setActiveSuggestion(-1);
              setFocused(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setFocused(false);
                setActiveSuggestion(-1);
              } else if (
                suggestions.length &&
                (event.key === "ArrowDown" || event.key === "ArrowUp")
              ) {
                event.preventDefault();
                setFocused(true);
                setActiveSuggestion((previous) =>
                  event.key === "ArrowDown"
                    ? (previous + 1) % suggestions.length
                    : (previous - 1 + suggestions.length) % suggestions.length,
                );
              }
            }}
            placeholder="Vidéos, personnes, hashtags, sons…"
            autoComplete="off"
          />
          {model.query && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() => {
                model.update("");
                setActiveSuggestion(-1);
              }}
            >
              <Icon name="close" size={18} />
            </button>
          )}
          <button
            type="submit"
            className="explore-submit"
            aria-label="Lancer la recherche"
            disabled={model.search.length < 2}
          >
            <Icon name="chevron" size={19} />
          </button>
        </div>
        {suggestOpen && (
          <div
            id="explore-suggestions"
            className="explore-suggestions"
            role="listbox"
            aria-label="Suggestions de recherche"
          >
            {suggestions.map((suggestion, index) => (
              <button
                key={suggestion.type + suggestion.value}
                type="button"
                id={`explore-suggestion-${index}`}
                role="option"
                aria-selected={index === activeSuggestion}
                onClick={() => selectQuery(suggestion.value)}
              >
                <Icon name="search" size={17} />
                <span>{suggestion.label}</span>
                <small>{suggestion.type}</small>
              </button>
            ))}
          </div>
        )}
      </form>
      {filtersOpen && (
        <section
          id="explore-filters"
          className="explore-filters"
          aria-label="Filtres de recherche et de découverte"
        >
          <label>
            Format
            <select
              value={model.filters.kind}
              onChange={(e) => model.filter({ kind: e.target.value })}
            >
              <option value="">Tous les formats</option>
              <option value="short">Shorts</option>
              <option value="long">Vidéos longues</option>
            </select>
          </label>
          <label>
            Catégorie
            <input
              maxLength={60}
              value={model.filters.category}
              onChange={(e) => model.filter({ category: e.target.value })}
              placeholder="Ex. musique, sport…"
            />
          </label>
          <label>
            Langue
            <input
              maxLength={35}
              value={model.filters.language}
              onChange={(e) => model.filter({ language: e.target.value })}
              placeholder="Ex. fr, ln…"
            />
          </label>
          <label>
            Pays
            <input
              value={model.filters.country}
              maxLength={2}
              onChange={(e) =>
                model.filter({
                  country: e.target.value.replace(/[^a-z]/gi, "").toUpperCase(),
                })
              }
              placeholder="CD, SN…"
              aria-describedby="explore-country-help"
            />
          </label>
          {model.search.length >= 2 && (
            <label>
              Ordre
              <select
                value={model.filters.sort}
                onChange={(e) => model.filter({ sort: e.target.value })}
              >
                <option value="relevance">Pertinence</option>
                <option value="recent">Plus récentes</option>
                <option value="popular">Plus regardées</option>
              </select>
            </label>
          )}
          <small id="explore-country-help">
            Code pays à deux lettres. Les tendances d’un pays sont disponibles
            après sa sélection.
          </small>
          {filterCount > 0 && (
            <button
              className="quiet"
              onClick={() =>
                model.filter({
                  kind: "",
                  category: "",
                  language: "",
                  country: "",
                  sort: "relevance",
                })
              }
            >
              Réinitialiser les filtres
            </button>
          )}
        </section>
      )}
      {!online && (
        <p className="hub-status" role="status">
          Vous êtes hors connexion. Reconnectez-vous pour découvrir et
          rechercher des contenus.
        </p>
      )}
      {!model.search && !model.sound && model.history.length > 0 && (
        <section className="explore-history">
          <header>
            <h2>Recherches récentes</h2>
            <button className="quiet" onClick={model.clearHistory}>
              Effacer
            </button>
          </header>
          <div>
            {model.history.map((item) => (
              <button key={item} onClick={() => selectQuery(item)}>
                <Icon name="clock" size={15} />
                <span>{item}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {model.search.length >= 2 && (
        <nav
          className="hub-tabs explore-result-tabs"
          aria-label="Types de résultats"
        >
          {resultTabs.map(([value, label]) => (
            <button
              key={value}
              aria-current={tab === value ? "page" : undefined}
              onClick={() => {
                setTab(value);
                setFocused(false);
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      {model.search.length === 1 && (
        <p className="explore-hint" role="status">
          Ajoutez un deuxième caractère pour lancer la recherche.
        </p>
      )}
      {model.loading && online && (
        <div className="explore-loading" role="status">
          <div className="explore-skeleton" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <span>
            {model.search ? "Recherche en cours…" : "Découverte des créations…"}
          </span>
        </div>
      )}
      {model.error && (
        <div className="hub-status" role="alert">
          <p>{model.error}</p>
          <button className="quiet" onClick={model.retry}>
            Réessayer
          </button>
        </div>
      )}
      {!model.error && model.search.length >= 2 && model.result && (
        <ExplorerResults
          data={model.result}
          query={model.search}
          tab={tab}
          selectQuery={selectQuery}
          selectSound={model.chooseSound}
        />
      )}
      {!model.error && !model.search && (
        <ExplorerDiscovery
          videos={model.videos}
          trends={model.trends}
          suggestions={model.suggestions}
          personalized={!!model.session?.profile}
          scope={model.trendScope}
          changeScope={model.setTrendScope}
          country={
            model.filters.country.length === 2 ? model.filters.country : ""
          }
          trendError={model.trendError}
          selectQuery={selectQuery}
          loading={model.loading}
          more={model.more}
          retry={model.retry}
          sound={model.sound}
          clearSound={model.clearSound}
        />
      )}
      {!model.search && !model.sound && <ActiveChallenges />}
    </section>
  );
}
