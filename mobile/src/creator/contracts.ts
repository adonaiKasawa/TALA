export type Totals = {
  videos: number;
  lifetimeViews: number;
  views: number;
  watchSeconds: number;
};
export type Overview = {
  period: {
    days: number;
    start: string;
    end: string;
    trackingStartedAt: string;
    timeZone: 'UTC';
  };
  totals: Totals & { followers: number; followersGained: number };
  formats: { short: Totals; long: Totals };
  statuses: Record<string, number>;
  series: { day: string; views: number; watchSeconds: number }[];
  monetization: { available: boolean };
  moderation: { available: false };
};
export type CreatorVideo = {
  id: string;
  title: string;
  description: string;
  kind: string;
  status: string;
  visibility: 'public' | 'private' | 'unlisted';
  createdAt: string;
  publishedAt: string | null;
  duration: number | null;
  lifetimeViews: number;
  periodViews: number;
  watchSeconds: number;
  thumbnail: string | null;
  uploadedBytes: number;
  size: number;
};
export type VideoPage = {
  items: CreatorVideo[];
  total: number;
  nextCursor: string | null;
};
export const statusLabels: Record<string, string> = {
  draft: 'Brouillon',
  uploading: 'Envoi en cours',
  queued: 'En attente',
  analyzing: 'Vérification du fichier',
  optimizing: 'Préparation',
  transferring: 'Transfert',
  mux_processing: 'Encodage',
  ready: 'Prête à publier',
  published: 'Publiée',
  failed: 'Traitement interrompu',
  rejected: 'Fichier refusé',
};
export const filters = [
  ['all', 'Tout'],
  ['published', 'Publiées'],
  ['drafts', 'Brouillons'],
  ['processing', 'En traitement'],
  ['ready', 'Prêtes'],
  ['failed', 'À vérifier'],
] as const;
export const visibilityLabels = {
  public: 'Publique',
  private: 'Privée',
  unlisted: 'Non répertoriée',
};
export function number(value: number) {
  return value.toLocaleString('fr-FR');
}
export function watchTime(seconds: number) {
  return seconds < 60
    ? number(seconds) + ' s'
    : seconds < 3600
    ? number(Math.floor(seconds / 60)) + ' min'
    : number(Math.round(seconds / 360) / 10) + ' h';
}
export function date(value: string) {
  return new Date(value).toLocaleDateString('fr-FR', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
