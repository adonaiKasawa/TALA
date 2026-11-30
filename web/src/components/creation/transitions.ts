export const transitionCatalog = [
  { id: "cut", label: "Coupe franche", detail: "0 s" },
  { id: "fade", label: "Fondu au noir", detail: "Durée réglable" },
  { id: "dissolve", label: "Fondu enchaîné", detail: "Durée réglable" },
  { id: "slide", label: "Balayage", detail: "Durée réglable" },
  { id: "wipe", label: "Volet", detail: "Durée réglable" },
  { id: "circle", label: "Ouverture circulaire", detail: "Durée réglable" },
  { id: "zoom", label: "Zoom", detail: "Durée réglable" },
  { id: "pixel", label: "Pixellisation", detail: "Durée réglable" },
  { id: 'slideRight', label: 'Glissé droite', detail: 'Durée réglable' },
  { id: 'slideUp', label: 'Glissé haut', detail: 'Durée réglable' },
  { id: 'slideDown', label: 'Glissé bas', detail: 'Durée réglable' },
  { id: 'wipeRight', label: 'Volet droite', detail: 'Durée réglable' },
  { id: 'wipeUp', label: 'Volet haut', detail: 'Durée réglable' },
  { id: 'wipeDown', label: 'Volet bas', detail: 'Durée réglable' },
  { id: 'circleClose', label: 'Fermeture circulaire', detail: 'Durée réglable' },
  { id: 'radial', label: 'Radial', detail: 'Durée réglable' },
  { id: 'smoothLeft', label: 'Fluide gauche', detail: 'Durée réglable' },
  { id: 'smoothRight', label: 'Fluide droite', detail: 'Durée réglable' },
  { id: 'smoothUp', label: 'Fluide haut', detail: 'Durée réglable' },
  { id: 'smoothDown', label: 'Fluide bas', detail: 'Durée réglable' },
  { id: 'rectCrop', label: 'Cadre intérieur', detail: 'Durée réglable' },
  { id: 'distance', label: 'Distance', detail: 'Durée réglable' },
  { id: 'fadeWhite', label: 'Flash blanc', detail: 'Durée réglable' },
  { id: 'fadeGray', label: 'Brume', detail: 'Durée réglable' },
  { id: 'hBlur', label: 'Flou horizontal', detail: 'Durée réglable' },
  { id: 'diagonalTL', label: 'Diagonale nord-ouest', detail: 'Durée réglable' },
  { id: 'diagonalBR', label: 'Diagonale sud-est', detail: 'Durée réglable' },
  { id: 'squeezeH', label: 'Compression horizontale', detail: 'Durée réglable' },
  { id: 'squeezeV', label: 'Compression verticale', detail: 'Durée réglable' },
  { id: 'fadeFast', label: 'Fondu rapide', detail: 'Durée réglable' },
] as const;

export type Transition = (typeof transitionCatalog)[number]["id"];

export const transitionSeconds = 0.25;

export function transitionLength(transition: Transition, duration?: number) {
  return transition === 'cut' ? 0 : duration ?? (transition === 'fade' ? 0.4 : transitionSeconds);
}
export function transitionLimit(transition: Transition, durations: number[]) {
  return Math.min(3, ...durations.map(duration => duration / (transition === 'fade' ? 1 : 2)));
}
export function transitionOverlap(transition: Transition, duration?: number) {
  return transition === "cut" || transition === "fade" ? 0 : transitionLength(transition, duration);
}
