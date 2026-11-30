export const transitionNames = [
  'cut',
  'fade',
  'dissolve',
  'slide',
  'wipe',
  'circle',
  'zoom',
  'pixel',
  'slideRight',
  'slideUp',
  'slideDown',
  'wipeRight',
  'wipeUp',
  'wipeDown',
  'circleClose',
  'radial',
  'smoothLeft',
  'smoothRight',
  'smoothUp',
  'smoothDown',
  'rectCrop',
  'distance',
  'fadeWhite',
  'fadeGray',
  'hBlur',
  'diagonalTL',
  'diagonalBR',
  'squeezeH',
  'squeezeV',
  'fadeFast',
] as const;

export type TransitionName = (typeof transitionNames)[number];

export const transitionSeconds = 0.25;

export function transitionLength(transition: TransitionName, duration?: number) {
  return transition === 'cut' ? 0 : duration ?? (transition === 'fade' ? 0.4 : transitionSeconds);
}

export function transitionLimit(transition: TransitionName, durations: number[]) {
  return Math.min(3, ...durations.map(duration => duration / (transition === 'fade' ? 1 : 2)));
}

export function transitionOverlap(transition: TransitionName, duration?: number) {
  return transition === 'cut' || transition === 'fade' ? 0 : transitionLength(transition, duration);
}

const xfadeNames: Record<Exclude<TransitionName, 'cut' | 'fade'>, string> = {
  dissolve: 'dissolve',
  slide: 'slideleft',
  wipe: 'wipeleft',
  circle: 'circleopen',
  zoom: 'zoomin',
  pixel: 'pixelize',
  slideRight: 'slideright',
  slideUp: 'slideup',
  slideDown: 'slidedown',
  wipeRight: 'wiperight',
  wipeUp: 'wipeup',
  wipeDown: 'wipedown',
  circleClose: 'circleclose',
  radial: 'radial',
  smoothLeft: 'smoothleft',
  smoothRight: 'smoothright',
  smoothUp: 'smoothup',
  smoothDown: 'smoothdown',
  rectCrop: 'rectcrop',
  distance: 'distance',
  fadeWhite: 'fadewhite',
  fadeGray: 'fadegrays',
  hBlur: 'hblur',
  diagonalTL: 'diagtl',
  diagonalBR: 'diagbr',
  squeezeH: 'squeezeh',
  squeezeV: 'squeezev',
  fadeFast: 'fadefast',
};

export function xfadeName(transition: TransitionName) {
  return transition === 'cut' || transition === 'fade'
    ? 'fade'
    : xfadeNames[transition];
}
