import {
  locateTime,
  projectDuration,
  projectTimeline,
  sourceTime,
} from '../src/video/studio-project';
import type { ClipEdit } from '../src/video/editing';

const edit = (
  start: number,
  end: number,
  speed: ClipEdit['speed'] = 1,
): ClipEdit => ({ start, end, speed, muted: false });
test('le temps global inclut tous les clips, coupes et vitesses puis uniquement les vrais chevauchements', () => {
  const clips = [edit(2, 10, 2), edit(1, 5, 0.5), edit(0, 3, 1.5)];
  expect(projectDuration(clips, 'cut')).toBe(14);
  expect(projectDuration(clips, 'fade')).toBe(14);
  expect(projectDuration(clips, 'dissolve')).toBe(13.5);
  expect(projectTimeline(clips, 'dissolve').map(c => c.start)).toEqual([
    0, 3.75, 11.5,
  ]);
});
test('le scrubbing traverse les clips et convertit le temps avec la vitesse source', () => {
  const clips = [edit(2, 10, 2), edit(1, 5, 0.5)];
  expect(locateTime(clips, 'cut', 3)).toMatchObject({ index: 0, source: 8 });
  expect(locateTime(clips, 'cut', 5)).toMatchObject({ index: 1, source: 1.5 });
  expect(locateTime(clips, 'dissolve', 3.8)).toMatchObject({ index: 1 });
  expect(sourceTime(clips, 'dissolve', 1, 2)).toBe(5.75);
  expect(locateTime(clips, 'cut', -100).source).toBe(2);
  expect(locateTime(clips, 'cut', 100).source).toBeLessThan(5);
});
test('la régression des 8 secondes affichées pour un montage de 20 secondes est couverte', () => {
  const clips = [edit(0, 12), edit(0, 8)];
  expect(projectDuration(clips, 'cut')).toBe(20);
  expect(projectDuration(clips, 'dissolve')).toBe(19.75);
});
