import { timelineGraph } from './timeline-graph';
import { editRecipe } from './video.schema';
import { transitionOverlap, transitionLimit } from './transitions';
import type { TransitionName } from './transitions';

const clip = (duration = 2, muted = false) => ({
  videoFilters: 'null',
  audioFilters: 'anull',
  audio: [] as unknown[],
  muted,
  duration,
});

const render = (transition: TransitionName, overlap: number) =>
  timelineGraph(
    {
      width: 1080,
      height: 1920,
      overlap,
      transition,
      overlay: false,
      timedTexts: [],
      clips: [clip(), clip()],
    },
    true,
  );

describe('timelineGraph transitions', () => {
  test('durée bornée et compatibilité des recettes sans durée', () => {
    expect(transitionOverlap('slide')).toBe(.25);
    expect(editRecipe.safeParse({ transition: 'slide', transitionDuration: 1.5 }).success).toBe(true);
    for (const duration of [0, -.1, 3.01, Infinity, NaN]) expect(editRecipe.safeParse({ transitionDuration: duration }).success).toBe(false);
    expect(transitionLimit('slide', [2, 6])).toBe(1);
    expect(transitionLimit('fade', [2, 6])).toBe(2);
  });
  test('une seconde de chevauchement est appliquée à la vidéo et à son audio', () => {
    const graph = render('slide', transitionOverlap('slide', 1));
    expect(graph).toContain('xfade=transition=slideleft:duration=1:offset=1.000000');
    expect(graph).toContain('acrossfade=d=1');
  });
  test('le fondu au noir partage la durée choisie sans changer la longueur du montage', () => {
    const graph = timelineGraph({ width: 160, height: 284, transition: 'fade', transitionDuration: 1.6, overlap: 0, overlay: false, timedTexts: [], clips: [clip(), clip()] }, true);
    expect(graph).toContain('fade=t=out:st=1.2:d=0.8');
    expect(graph).toContain('fade=t=in:st=0:d=0.8');
    expect(graph).toContain('concat=n=2:v=1:a=1');
  });
  test.each([
    ['dissolve', 'dissolve'],
    ['slide', 'slideleft'],
    ['wipe', 'wipeleft'],
    ['circle', 'circleopen'],
    ['zoom', 'zoomin'],
    ['pixel', 'pixelize'],
  ] as const)('%s uses the %s xfade', (transition, filter) => {
    const graph = render(transition, 0.25);
    expect(graph).toContain(
      `xfade=transition=${filter}:duration=0.25:offset=1.750000`,
    );
    expect(graph).toContain('acrossfade=d=0.25');
  });

  test('cut concatenates without overlap', () => {
    const graph = render('cut', 0);
    expect(graph).toContain('concat=n=2:v=1:a=1');
    expect(graph).not.toContain('xfade=');
    expect(graph).not.toContain('acrossfade=');
  });

  test('fade to black fades each side instead of overlapping', () => {
    const graph = render('fade', 0);
    expect(graph).toContain('fade=t=out');
    expect(graph).toContain('fade=t=in');
    expect(graph).not.toContain('xfade=');
  });
});
