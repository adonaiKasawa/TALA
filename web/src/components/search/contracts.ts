import type { Item } from "../VideoGrid";
export type ExploreVideo = Item & {
  kind?: string;
  category?: string;
  country?: string;
  language?: string;
  creator?: { username: string; displayName: string } | null;
};
export type ExploreCreator = {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  verified?: boolean;
};
export type Results = {
  videos: ExploreVideo[];
  creators: ExploreCreator[];
  hashtags: string[];
  sounds: { id: string; label: string; reuseAllowed?: boolean }[];
};
export type Trends = {
  videos: ExploreVideo[];
  hashtags: { tag: string; viewers: number }[];
};
export type Filters = {
  kind: string;
  category: string;
  language: string;
  country: string;
  sort: string;
};
export type VideoPage = { items: ExploreVideo[]; nextCursor: string | null };
export const emptyFilters: Filters = {
  kind: "",
  category: "",
  language: "",
  country: "",
  sort: "relevance",
};
export const resultTabs = [
  ["all", "Tout"],
  ["videos", "Vidéos"],
  ["creators", "Personnes"],
  ["hashtags", "Hashtags"],
  ["sounds", "Sons"],
] as const;
export type ResultTab = (typeof resultTabs)[number][0];
export async function read<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { cache: "no-store", signal });
  const body = await response.json();
  if (!response.ok)
    throw Object.assign(
      new Error(body.message || "Explorer est momentanément indisponible."),
      { status: response.status },
    );
  return body as T;
}
export function filtersQuery(filters: Filters) {
  const params = new URLSearchParams();
  for (const name of ["kind", "category", "language", "country"] as const)
    if (
      filters[name] &&
      (name !== "country" || /^[A-Z]{2}$/.test(filters[name]))
    )
      params.set(name, filters[name]);
  return params;
}
