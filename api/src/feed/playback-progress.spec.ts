import { resumePosition } from './playback-progress';
test('la reprise ne relance pas une vidéo terminée ni ses dernières secondes', () => {
  expect(resumePosition(15000, 120000, false)).toBe(15000);
  expect(resumePosition(15000, 120000, true)).toBe(0);
  expect(resumePosition(119000, 120000, false)).toBe(0);
  expect(resumePosition(1000, 120000, false)).toBe(0);
});
