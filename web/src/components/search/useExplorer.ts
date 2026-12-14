"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SessionView } from "../types";
import {
  emptyFilters,
  filtersQuery,
  read,
  type ExploreCreator,
  type Filters,
  type Results,
  type Trends,
  type VideoPage,
} from "./contracts";
export function useExplorer() {
  const [query, setQuery] = useState(""),
    [filters, setFilters] = useState<Filters>(emptyFilters),
    [ready, setReady] = useState(false);
  const [session, setSession] = useState<SessionView | null | undefined>(
      undefined,
    ),
    [history, setHistory] = useState<string[]>([]);
  const [result, setResult] = useState<Results | null>(null),
    [resultQuery, setResultQuery] = useState(""),
    [videos, setVideos] = useState<VideoPage>({ items: [], nextCursor: null });
  const [trends, setTrends] = useState<Trends | null>(null),
    [suggestions, setSuggestions] = useState<ExploreCreator[]>([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [trendError, setTrendError] = useState(""),
    [attempt, setAttempt] = useState(0);
  const [trendScope, setTrendScope] = useState("global");
  const [sound, setSound] = useState<{ id: string; label: string } | null>(
    null,
  );
  const generation = useRef(0);
  const cursors = useRef<Record<string, string | null>>({});
  const profileKey = session?.profile?.id || "guest",
    search = query.trim();
  const historyKey = "tala:explorer:history:" + profileKey;
  const paramsText = filtersQuery(filters).toString();
  useEffect(() => {
    const controller = new AbortController();
    void read<SessionView>("/api/session", controller.signal)
      .then(setSession)
      .catch(() => {
        if (!controller.signal.aborted) setSession(null);
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const restore = () => {
      const params = new URLSearchParams(window.location.search);
      setQuery((params.get("q") || "").slice(0, 100));
      setSound(
        /^[a-f0-9-]{36}$/i.test(params.get("sound") || "")
          ? {
              id: params.get("sound")!,
              label: (params.get("soundLabel") || "Son sélectionné").slice(
                0,
                120,
              ),
            }
          : null,
      );
      setFilters({
        kind: ["short", "long"].includes(params.get("kind") || "")
          ? params.get("kind")!
          : "",
        category: (params.get("category") || "").slice(0, 60),
        language: (params.get("language") || "").slice(0, 35),
        country: /^[A-Z]{2}$/.test(params.get("country") || "")
          ? params.get("country")!
          : "",
        sort: ["recent", "popular"].includes(params.get("sort") || "")
          ? params.get("sort")!
          : "relevance",
      });
      setReady(true);
    };
    const timer = setTimeout(restore, 0);
    window.addEventListener("popstate", restore);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", restore);
    };
  }, []);
  useEffect(() => {
    if (session === undefined) return;
    const timer = setTimeout(() => {
      try {
        const stored: unknown = JSON.parse(
          localStorage.getItem(historyKey) || "[]",
        );
        setHistory(
          Array.isArray(stored)
            ? stored
                .filter(
                  (v): v is string =>
                    typeof v === "string" && v.length >= 2 && v.length <= 100,
                )
                .slice(0, 10)
            : [],
        );
      } catch {
        setHistory([]);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [historyKey, session]);
  function persist(value: string, next: Filters, currentSound = sound) {
    const params = filtersQuery(next);
    if (value.trim()) params.set("q", value.trim());
    if (next.sort !== "relevance") params.set("sort", next.sort);
    if (currentSound) {
      params.set("sound", currentSound.id);
      params.set("soundLabel", currentSound.label);
    }
    window.history.replaceState(
      null,
      "",
      "/recherche" + (params.size ? "?" + params : ""),
    );
  }
  function update(value: string) {
    setSound(null);
    setQuery(value);
    setError("");
    persist(value, filters, null);
  }
  function chooseSound(value: { id: string; label: string }) {
    setQuery("");
    setSound(value);
    setError("");
    persist("", filters, value);
  }
  function clearSound() {
    setSound(null);
    persist(query, filters, null);
  }
  function filter(next: Partial<Filters>) {
    const value = { ...filters, ...next };
    setFilters(value);
    setError("");
    persist(query, value);
  }
  function remember(value = search) {
    if (value.length < 2) return;
    const next = [value, ...history.filter((item) => item !== value)].slice(
      0,
      10,
    );
    setHistory(next);
    try {
      localStorage.setItem(historyKey, JSON.stringify(next));
    } catch {}
  }
  function clearHistory() {
    setHistory([]);
    try {
      localStorage.removeItem(historyKey);
    } catch {}
  }
  useEffect(() => {
    if (!ready || session === undefined) return;
    const controller = new AbortController();
    ++generation.current;
    const timer = setTimeout(
      () => {
        setLoading(true);
        setError("");
        if (search.length >= 2) {
          const params = new URLSearchParams(paramsText);
          params.set("q", search);
          params.set("sort", filters.sort);
          void read<Results>(
            "/api/community/search?" + params,
            controller.signal,
          )
            .then((value) => {
              if (!controller.signal.aborted) {
                setResult({
                  videos: value.videos || [],
                  creators: value.creators || [],
                  hashtags: value.hashtags || [],
                  sounds: value.sounds || [],
                });
                setResultQuery(search);
              }
            })
            .catch((failure) => {
              if (!controller.signal.aborted) setError(failure.message);
            })
            .finally(() => {
              if (!controller.signal.aborted) setLoading(false);
            });
        } else if (!search) {
          const kinds = filters.kind ? [filters.kind] : ["short", "long"];
          void Promise.all(
            kinds.map(async (kind) => {
              const params = new URLSearchParams(paramsText);
              params.set("kind", kind);
              params.set("limit", "12");
              if (sound) params.set("sound", sound.id);
              const path =
                session?.profile && !sound
                  ? "/api/community/discover"
                  : "/api/community/feed";
              const page = await read<VideoPage>(
                path + "?" + params,
                controller.signal,
              );
              return { kind, page };
            }),
          )
            .then((pages) => {
              if (!controller.signal.aborted) {
                cursors.current = Object.fromEntries(
                  pages.map((p) => [p.kind, p.page.nextCursor]),
                );
                const items = pages.flatMap((p) => p.page.items);
                setVideos({
                  items: [...new Map(items.map((v) => [v.id, v])).values()],
                  nextCursor: pages.some((p) => p.page.nextCursor)
                    ? "more"
                    : null,
                });
                setResult(null);
              }
            })
            .catch((failure) => {
              if (!controller.signal.aborted) setError(failure.message);
            })
            .finally(() => {
              if (!controller.signal.aborted) setLoading(false);
            });
        } else {
          setResult(null);
          setLoading(false);
        }
      },
      search ? 280 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    ready,
    session,
    search,
    paramsText,
    filters.kind,
    filters.sort,
    attempt,
    sound,
  ]);
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController(),
      params = new URLSearchParams();
    if (trendScope === "country" && /^[A-Z]{2}$/.test(filters.country))
      params.set("country", filters.country);
    else params.set("region", trendScope === "africa" ? "africa" : "global");
    void read<Trends>(
      "/api/community/discover/trends?" + params,
      controller.signal,
    )
      .then((value) => {
        if (!controller.signal.aborted) {
          setTrends(value);
          setTrendError("");
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setTrendError(failure.message);
      });
    return () => controller.abort();
  }, [ready, trendScope, filters.country, attempt]);
  useEffect(() => {
    if (!session?.profile) return;
    const controller = new AbortController();
    void read<{ items: ExploreCreator[] }>(
      "/api/community/me/creator-suggestions",
      controller.signal,
    )
      .then((value) => setSuggestions(value.items || []))
      .catch(() => {});
    return () => controller.abort();
  }, [session]);
  const more = useCallback(async () => {
    if (loading) return;
    const version = generation.current;
    setLoading(true);
    try {
      const pages = await Promise.all(
        Object.entries(cursors.current)
          .filter(([, cursor]) => !!cursor)
          .map(async ([kind, cursor]) => {
            const params = new URLSearchParams(paramsText);
            params.set("kind", kind);
            params.set("limit", "12");
            params.set("cursor", cursor!);
            if (sound) params.set("sound", sound.id);
            const page = await read<VideoPage>(
              (session?.profile && !sound
                ? "/api/community/discover"
                : "/api/community/feed") +
                "?" +
                params,
            );
            return { kind, page };
          }),
      );
      if (generation.current !== version) return;
      for (const item of pages)
        cursors.current[item.kind] = item.page.nextCursor;
      setVideos((previous) => ({
        items: [
          ...new Map(
            [...previous.items, ...pages.flatMap((p) => p.page.items)].map(
              (v) => [v.id, v],
            ),
          ).values(),
        ],
        nextCursor: Object.values(cursors.current).some(Boolean)
          ? "more"
          : null,
      }));
    } catch (failure) {
      if (generation.current === version) setError((failure as Error).message);
    } finally {
      if (generation.current === version) setLoading(false);
    }
  }, [loading, paramsText, session, sound]);
  return {
    sound,
    chooseSound,
    clearSound,
    query,
    search,
    update,
    filters,
    filter,
    ready,
    session,
    history,
    remember,
    clearHistory,
    result: resultQuery === search ? result : null,
    videos,
    trends,
    suggestions,
    loading,
    error,
    trendError,
    trendScope,
    setTrendScope,
    retry: () => setAttempt((v) => v + 1),
    more,
  };
}
