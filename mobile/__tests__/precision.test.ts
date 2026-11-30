import { precisionLabel, tickInterval, trimEdge } from '../src/video/precision';
test('temps source au millième sans dépassement ni extrait trop court', () => {
  expect(trimEdge(0, 8, 10, 'start', 1.234)).toEqual([1.234, 8]);
  expect(trimEdge(1.234, 8, 10, 'start', 1.235)).toEqual([1.235, 8]);
  expect(trimEdge(1, 8, 10, 'start', 9)).toEqual([7.75, 8]);
  expect(trimEdge(1, 8, 10, 'end', .2)).toEqual([1, 1.25]);
  expect(trimEdge(1, 8, 10, 'end', 12)).toEqual([1, 10]);
  expect(trimEdge(1, 8, 10, 'end', NaN)).toEqual([1, 8]);
  expect(precisionLabel(61.234)).toBe('1:01.234');
  expect(tickInterval(1000)).toBe(.05);
  expect(tickInterval(10)).toBe(5);
});
