import type { Item } from "../VideoGrid";

export type ProfileItem = Item & {
  kind?: string;
  pinnedRank?: number | null;
  thumbnail?: string | null;
  status?: string;
};
export type ProfileOverview = {
  profile: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isPrivate: boolean;
    verified?: boolean;
    bio?: string;
    category?: string;
    location?: string;
    links?: { label: string; url: string }[];
  };
  own: boolean;
  relation: {
    following: boolean;
    followRequested: boolean;
    blocked: boolean;
    muted: boolean;
    restricted: boolean;
  };
  canViewContent: boolean;
  canMessage: boolean;
  counts: {
    videos: number | null;
    followers: number | null;
    following: number | null;
  };
  pinned: ProfileItem[];
  items: ProfileItem[];
};
export type ProfileLibrary = {
  items: ProfileItem[];
  stats: {
    videos: number;
    reposts: number;
    favorites: number;
    followers: number;
    following: number;
  };
};
export type ProfileList = {
  items: { id?: string; username: string; displayName: string }[];
  total: number;
};

export function profileError(failure: unknown) {
  if (failure instanceof TypeError || failure instanceof SyntaxError)
    return "Connexion indisponible. Vérifiez votre réseau puis réessayez.";
  return failure instanceof Error
    ? failure.message
    : "Ce contenu est momentanément indisponible.";
}
