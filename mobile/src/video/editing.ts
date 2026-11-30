export type Framing = {
  ratio: '9:16' | '1:1' | '16:9';
  zoom: number;
  x: number;
  y: number;
};
export type TimedText = { text: string; start: number; end: number; animation?: import('./text-motion').TextAnimation; style?: import('./text-motion').TextStyleId };
export type Grading = { contrast: number; saturation: number; intensity: number };
export const transitionCatalog = [
  { id: 'cut', label: 'Coupe franche', detail: '0 s' },
  { id: 'fade', label: 'Fondu au noir', detail: 'Durée réglable' },
  {
    id: 'dissolve',
    label: 'Fondu enchaîné',
    detail: 'Durée réglable',
  },
  { id: 'slide', label: 'Balayage', detail: 'Durée réglable' },
  { id: 'wipe', label: 'Volet', detail: 'Durée réglable' },
  {
    id: 'circle',
    label: 'Ouverture circulaire',
    detail: 'Durée réglable',
  },
  { id: 'zoom', label: 'Zoom', detail: 'Durée réglable' },
  {
    id: 'pixel',
    label: 'Pixellisation',
    detail: 'Durée réglable',
  },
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
export type Transition = (typeof transitionCatalog)[number]['id'];
export const transitionSeconds = 0.25;
export function transitionLength(transition: Transition, duration?: number) {
  return transition === 'cut' ? 0 : duration ?? (transition === 'fade' ? 0.4 : transitionSeconds);
}
export function transitionLimit(transition: Transition, durations: number[]) {
  return Math.min(3, ...durations.map(duration => duration / (transition === 'fade' ? 1 : 2)));
}
export function transitionOverlap(transition: Transition, duration?: number) {
  return transition === 'cut' || transition === 'fade'
    ? 0
    : transitionLength(transition, duration);
}
export function transitionLabel(transition: Transition) {
  return (
    transitionCatalog.find(entry => entry.id === transition)?.label ||
    transition
  );
}
export const neutralGrading: Grading = { contrast: 1, saturation: 1, intensity: 1 };
export type ClipEdit = {
  vfx?: import('./vfx-catalog').VfxEdit;
  start: number;
  end: number;
  speed: 0.5 | 1 | 1.5 | 2;
  muted: boolean;
  framing?: Framing;
  timedTexts?: TimedText[];
  grading?: Grading;
};
export function clipDuration(edit: ClipEdit) {
  return (edit.end - edit.start) / edit.speed;
}
export function coverTime(edit: ClipEdit, sourcePosition: number) {
  return Math.max(
    0,
    Math.min(
      clipDuration(edit) - 0.05,
      (sourcePosition - edit.start) / edit.speed,
    ),
  );
}
export function clampTrim(duration: number, start: number, end: number) {
  const safeEnd = Math.min(duration, Math.max(0.25, end));
  return { start: Math.max(0, Math.min(start, safeEnd - 0.25)), end: safeEnd };
}
export function timeLabel(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}
